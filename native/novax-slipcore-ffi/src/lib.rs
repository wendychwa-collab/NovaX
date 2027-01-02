#![deny(unsafe_op_in_unsafe_fn)]

use std::collections::HashMap;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use getrandom::fill as random_fill;
use nova_vault_core::{DerivationChain, DerivationNetwork, VaultCoreError, VaultInstance, VaultSessionError};
use zeroize::Zeroizing;

const ABI_VERSION: u32 = 1;
const IDLE_TTL: Duration = Duration::from_secs(15 * 60);
const MAX_RESTORE_BYTES: usize = 8192;
const MAX_PHRASE_BUFFER: usize = 512;

#[repr(i32)]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum SlipcoreStatus {
    Ok = 0,
    InvalidArgument = 1,
    SessionNotFound = 2,
    BufferTooSmall = 3,
    InternalError = 4,
    Cancelled = 5,
    AppInactive = 6,
    NotImplemented = 127,
}

struct SessionEntry {
    vault: VaultInstance,
    last_activity: Instant,
}

static SESSIONS: OnceLock<Mutex<HashMap<u64, SessionEntry>>> = OnceLock::new();
static SESSION_REAPER: OnceLock<bool> = OnceLock::new();
static APP_ACTIVE: AtomicBool = AtomicBool::new(true);
static LIFECYCLE_EPOCH: AtomicU64 = AtomicU64::new(1);

fn sessions() -> Result<&'static Mutex<HashMap<u64, SessionEntry>>, SlipcoreStatus> {
    let registry = SESSIONS.get_or_init(|| Mutex::new(HashMap::new()));
    let reaper_started = SESSION_REAPER.get_or_init(|| {
        std::thread::Builder::new()
            .name("novax-slipcore-session-reaper".to_owned())
            .spawn(|| loop {
                std::thread::sleep(Duration::from_secs(1));
                let Some(registry) = SESSIONS.get() else { continue; };
                if let Ok(mut guard) = registry.lock() {
                    let now = Instant::now();
                    guard.retain(|_, entry| now.duration_since(entry.last_activity) < IDLE_TTL);
                }
            })
            .is_ok()
    });
    if !reaper_started {
        return Err(SlipcoreStatus::InternalError);
    }
    Ok(registry)
}

fn clear_all_sessions() -> SlipcoreStatus {
    let registry = SESSIONS.get_or_init(|| Mutex::new(HashMap::new()));
    match registry.lock() {
        Ok(mut guard) => {
            guard.clear();
            SlipcoreStatus::Ok
        }
        Err(poisoned) => {
            poisoned.into_inner().clear();
            SlipcoreStatus::InternalError
        }
    }
}

fn ffi_guard(operation: impl FnOnce() -> SlipcoreStatus) -> SlipcoreStatus {
    catch_unwind(AssertUnwindSafe(operation))
        .unwrap_or(SlipcoreStatus::InternalError)
}

fn purge_expired(registry: &mut HashMap<u64, SessionEntry>) {
    let now = Instant::now();
    registry.retain(|_, entry| now.duration_since(entry.last_activity) < IDLE_TTL);
}

/// Opaque handles cross the Android JNI and iOS Swift bridges as signed 64-bit
/// integers. Keep the high bit clear so Java/Kotlin Long and Swift Int64 never
/// reinterpret a valid Rust u64 handle as a negative value.
fn session_handle_from_random_bytes(bytes: [u8; 8]) -> u64 {
    u64::from_ne_bytes(bytes) & (i64::MAX as u64)
}

fn insert_session(vault: VaultInstance) -> Result<u64, SlipcoreStatus> {
    let registry = sessions()?;
    let mut guard = registry.lock().map_err(|_| SlipcoreStatus::InternalError)?;
    purge_expired(&mut guard);

    for _ in 0..16 {
        let mut bytes = Zeroizing::new([0u8; 8]);
        random_fill(bytes.as_mut()).map_err(|_| SlipcoreStatus::InternalError)?;
        let handle = session_handle_from_random_bytes(*bytes);
        if handle != 0 && !guard.contains_key(&handle) {
            guard.insert(handle, SessionEntry {
                vault,
                last_activity: Instant::now(),
            });
            return Ok(handle);
        }
    }
    Err(SlipcoreStatus::InternalError)
}

fn map_session_error(error: VaultSessionError) -> SlipcoreStatus {
    match error {
        VaultSessionError::BufferTooSmall(_) => SlipcoreStatus::BufferTooSmall,
        VaultSessionError::InvalidShareIndex
        | VaultSessionError::ShareAlreadyAcknowledged
        | VaultSessionError::InvalidShareCount
        | VaultSessionError::UnsupportedProfile
        | VaultSessionError::InvalidIterationExponent
        | VaultSessionError::InvalidShare(_) => SlipcoreStatus::InvalidArgument,
        VaultSessionError::RandomnessFailure
        | VaultSessionError::RecoveryFailed(_)
        | VaultSessionError::InternalError => SlipcoreStatus::InternalError,
    }
}

fn map_vault_error(error: VaultCoreError) -> SlipcoreStatus {
    match error {
        VaultCoreError::UnsupportedProfile => SlipcoreStatus::InvalidArgument,
        VaultCoreError::Session(error) => map_session_error(error),
        VaultCoreError::Derivation(_) => SlipcoreStatus::InvalidArgument,
        VaultCoreError::AllocationFailure
        | VaultCoreError::DuplicateVault
        | VaultCoreError::IdentifierDerivationFailure => SlipcoreStatus::InternalError,
    }
}

/// Return the stable C ABI version.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_abi_version() -> u32 {
    ABI_VERSION
}

/// The complete Vault runtime deliberately remains unavailable until all release gates pass.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_core_is_available() -> u8 {
    0
}

/// Create a native Vault ceremony and return a random opaque session handle.
///
/// # Safety
/// `out_session` must point to a writable `u64`.
///
/// The Master Secret, EMS and shares remain in the Rust session registry.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_create_vault(
    threshold: u8,
    total_shares: u8,
    iteration_exponent: u8,
    out_session: *mut u64,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if out_session.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        // SAFETY: The C ABI requires out_session to be writable for one u64.
        unsafe { out_session.write(0) };
        let start_epoch = LIFECYCLE_EPOCH.load(Ordering::Acquire);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }

        let vault = match VaultInstance::create(threshold, total_shares, iteration_exponent) {
            Ok(value) => value,
            Err(error) => return map_vault_error(error),
        };
        let handle = match insert_session(vault) {
            Ok(value) => value,
            Err(error) => return error,
        };

        // The app may have backgrounded while PBKDF2 / share encoding ran.
        // Remove the just-created session if a lifecycle transition raced it.
        if !APP_ACTIVE.load(Ordering::Acquire)
            || LIFECYCLE_EPOCH.load(Ordering::Acquire) != start_epoch
        {
            remove_session(handle);
            return SlipcoreStatus::Cancelled;
        }

        // SAFETY: The C ABI requires out_session to be writable for one u64.
        unsafe { out_session.write(handle) };
        SlipcoreStatus::Ok
    })
}

/// Restore a native session from original 33-word SLIP-0039 phrases.
///
/// # Safety
/// `phrase_records` must be readable for `phrase_records_len` bytes and
/// `out_session` must point to a writable `u64`.
///
/// The input is UTF-8, newline-separated and bounded to 8192 bytes. The buffer
/// is borrowed only during this call and is never retained by the registry.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_restore_vault(
    phrase_records: *const u8,
    phrase_records_len: usize,
    out_session: *mut u64,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if phrase_records.is_null()
            || out_session.is_null()
            || phrase_records_len == 0
            || phrase_records_len > MAX_RESTORE_BYTES
        {
            return SlipcoreStatus::InvalidArgument;
        }
        // SAFETY: The C ABI requires out_session to be writable for one u64.
        unsafe { out_session.write(0) };
        let start_epoch = LIFECYCLE_EPOCH.load(Ordering::Acquire);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        // SAFETY: The C ABI requires a readable input buffer of phrase_records_len bytes.
        let input = unsafe { core::slice::from_raw_parts(phrase_records, phrase_records_len) };
        let text = match core::str::from_utf8(input) {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InvalidArgument,
        };
        let phrases: Vec<&str> = text.lines().collect();
        if phrases.is_empty() || phrases.iter().any(|phrase| phrase.is_empty()) {
            return SlipcoreStatus::InvalidArgument;
        }
        let vault = match VaultInstance::restore(&phrases) {
            Ok(value) => value,
            Err(error) => return map_vault_error(error),
        };
        let handle = match insert_session(vault) {
            Ok(value) => value,
            Err(error) => return error,
        };
        if !APP_ACTIVE.load(Ordering::Acquire)
            || LIFECYCLE_EPOCH.load(Ordering::Acquire) != start_epoch
        {
            remove_session(handle);
            return SlipcoreStatus::Cancelled;
        }
        // SAFETY: The C ABI requires out_session to be writable for one u64.
        unsafe { out_session.write(handle) };
        SlipcoreStatus::Ok
    })
}

/// Return the share count without exposing any share values.
///
/// # Safety
/// `out_count` must point to one writable byte.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_share_count(
    session: u64,
    out_count: *mut u8,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || out_count.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();
        // NovaX product profiles have no more than eight member shares.
        let count = u8::try_from(entry.vault.share_count())
            .unwrap_or(u8::MAX);
        // SAFETY: The C ABI requires out_count to be writable for one byte.
        unsafe { out_count.write(count) };
        SlipcoreStatus::Ok
    })
}

/// Copy one share phrase into trusted caller-owned native memory.
///
/// # Safety
/// `inout_phrase_len` must point to one readable/writable `usize`. When its
/// input capacity is nonzero, `out_phrase` must be writable for that capacity.
///
/// This API exports one phrase per invocation only. Set inout_phrase_len to
/// buffer capacity; on BUFFER_TOO_SMALL it is overwritten with the required size.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_copy_share_phrase(
    session: u64,
    share_index: u8,
    out_phrase: *mut u8,
    inout_phrase_len: *mut usize,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || inout_phrase_len.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        // SAFETY: The C ABI requires inout_phrase_len to be readable/writable for one usize.
        let capacity = unsafe { inout_phrase_len.read() };
        if capacity > MAX_PHRASE_BUFFER || (capacity > 0 && out_phrase.is_null()) {
            return SlipcoreStatus::InvalidArgument;
        }

        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();

        let mut phrase = Zeroizing::new([0u8; MAX_PHRASE_BUFFER]);
        let length = match entry.vault.write_share_phrase(share_index, phrase.as_mut()) {
            Ok(value) => value,
            Err(VaultCoreError::Session(VaultSessionError::BufferTooSmall(required))) => {
                // SAFETY: The C ABI requires inout_phrase_len to be writable for one usize.
                unsafe { inout_phrase_len.write(required) };
                return SlipcoreStatus::BufferTooSmall;
            }
            Err(error) => return map_vault_error(error),
        };
        if capacity < length {
            // SAFETY: The C ABI requires inout_phrase_len to be writable for one usize.
            unsafe { inout_phrase_len.write(length) };
            return SlipcoreStatus::BufferTooSmall;
        }
        // SAFETY: Caller supplied a writable buffer with capacity >= length.
        unsafe {
            core::ptr::copy_nonoverlapping(phrase.as_ptr(), out_phrase, length);
            inout_phrase_len.write(length);
        }
        SlipcoreStatus::Ok
    })
}

/// Return the stable public 16-byte Vault identifier (not a recovery credential).
///
/// # Safety
/// `out_vault_id` must be writable for the supplied capacity when capacity is
/// nonzero, and `inout_vault_id_len` must point to a readable/writable usize.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_vault_id(
    session: u64,
    out_vault_id: *mut u8,
    inout_vault_id_len: *mut usize,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || inout_vault_id_len.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        // SAFETY: The C ABI contract requires a readable/writable usize.
        let capacity = unsafe { inout_vault_id_len.read() };
        if capacity > 16 || (capacity > 0 && out_vault_id.is_null()) {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();
        let identifier = entry.vault.id();
        let bytes = identifier.as_bytes();
        if capacity < bytes.len() {
            // SAFETY: The C ABI contract requires a writable usize.
            unsafe { inout_vault_id_len.write(bytes.len()) };
            return SlipcoreStatus::BufferTooSmall;
        }
        // SAFETY: Caller provided a writable buffer with capacity >= 16.
        unsafe {
            core::ptr::copy_nonoverlapping(bytes.as_ptr(), out_vault_id, bytes.len());
            inout_vault_id_len.write(bytes.len());
        }
        SlipcoreStatus::Ok
    })
}

/// Return the standard SLIP-0039 Member threshold embedded in the active Vault.
 ///
 /// # Safety
 /// `out_member_threshold` must point to a writable byte.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_vault_member_threshold(
    session: u64,
    out_member_threshold: *mut u8,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || out_member_threshold.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();
        // SAFETY: Caller guarantees a writable byte.
        unsafe { out_member_threshold.write(entry.vault.recovery_threshold()) };
        SlipcoreStatus::Ok
    })
}

/// Return the creation-time total N when known; restored sessions return unknown.
///
/// # Safety
/// Both output pointers must be writable for one byte.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_vault_issued_total_shares(
    session: u64,
    out_total_shares: *mut u8,
    out_is_known: *mut u8,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || out_total_shares.is_null() || out_is_known.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();
        let issued = entry.vault.issued_total_shares();
        // SAFETY: The C ABI contract requires both output pointers writable.
        unsafe {
            out_total_shares.write(issued.unwrap_or(0));
            out_is_known.write(u8::from(issued.is_some()));
        }
        SlipcoreStatus::Ok
    })
}

/// Return the standard public 15-bit SLIP-0039 backup identifier.
///
/// # Safety
/// out_identifier must point to a writable u16.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_vault_backup_identifier(
    session: u64,
    out_identifier: *mut u16,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || out_identifier.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();
        let Some(identifier) = entry.vault.backup_identifier() else {
            return SlipcoreStatus::InternalError;
        };
        // SAFETY: Caller guarantees a writable u16.
        unsafe { out_identifier.write(identifier) };
        SlipcoreStatus::Ok
    })
}
/// Derive and return one public address from the in-session Master Secret.
///
/// The root and child private key remain inside Rust. Only the public address
/// is written to the caller's native buffer.
///
/// # Safety
/// `out_address` must be writable for the supplied capacity when capacity is
/// nonzero, and `inout_address_len` must point to a readable/writable usize.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn slipcore_ffi_derive_address(
    session: u64,
    chain: u32,
    network: u32,
    account_index: u32,
    out_address: *mut u8,
    inout_address_len: *mut usize,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 || inout_address_len.is_null() {
            return SlipcoreStatus::InvalidArgument;
        }
        // SAFETY: The C ABI contract requires a readable/writable usize.
        let capacity = unsafe { inout_address_len.read() };
        if capacity > 128 || (capacity > 0 && out_address.is_null()) {
            return SlipcoreStatus::InvalidArgument;
        }

        let chain = match chain {
            1 => DerivationChain::Ethereum,
            2 => DerivationChain::BnbSmartChain,
            3 => DerivationChain::Tron,
            4 => DerivationChain::Bitcoin,
            5 => DerivationChain::Solana,
            _ => return SlipcoreStatus::InvalidArgument,
        };
        let network = match network {
            1 => DerivationNetwork::EthereumSepolia,
            2 => DerivationNetwork::BnbTestnet,
            3 => DerivationNetwork::TronShasta,
            4 => DerivationNetwork::BitcoinTestnet,
            5 => DerivationNetwork::SolanaDevnet,
            _ => return SlipcoreStatus::InvalidArgument,
        };

        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();

        let address = match entry.vault.derive_public_address(chain, network, account_index) {
            Ok(value) => value,
            Err(error) => return map_vault_error(error),
        };
        let bytes = address.as_bytes();
        if capacity < bytes.len() {
            // SAFETY: The C ABI contract requires a writable usize.
            unsafe { inout_address_len.write(bytes.len()) };
            return SlipcoreStatus::BufferTooSmall;
        }
        // SAFETY: Caller provided a writable buffer with capacity >= bytes.len().
        unsafe {
            core::ptr::copy_nonoverlapping(bytes.as_ptr(), out_address, bytes.len());
            inout_address_len.write(bytes.len());
        }
        SlipcoreStatus::Ok
    })
}

/// Acknowledge one independent share backup and disable re-export in this session.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_acknowledge_share_backup(
    session: u64,
    share_index: u8,
) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        purge_expired(&mut guard);
        if !APP_ACTIVE.load(Ordering::Acquire) {
            return SlipcoreStatus::AppInactive;
        }
        let Some(entry) = guard.get_mut(&session) else {
            return SlipcoreStatus::SessionNotFound;
        };
        entry.last_activity = Instant::now();
        match entry.vault.acknowledge_share_backup(share_index) {
            Ok(()) => SlipcoreStatus::Ok,
            Err(error) => map_vault_error(error),
        }
    })
}

/// Lock and remove one in-memory Vault session. Original shares are required again.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_session_lock(session: u64) -> SlipcoreStatus {
    ffi_guard(|| {
        if session == 0 {
            return SlipcoreStatus::InvalidArgument;
        }
        let registry = match sessions() {
            Ok(value) => value,
            Err(error) => return error,
        };
        let mut guard = match registry.lock() {
            Ok(value) => value,
            Err(_) => return SlipcoreStatus::InternalError,
        };
        if guard.remove(&session).is_some() {
            SlipcoreStatus::Ok
        } else {
            SlipcoreStatus::SessionNotFound
        }
    })
}

/// Lock all active Vault sessions immediately.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_sessions_lock_all() -> SlipcoreStatus {
    ffi_guard(|| {
        LIFECYCLE_EPOCH.fetch_add(1, Ordering::AcqRel);
        clear_all_sessions()
    })
}

/// Notify the native core that the app is leaving the active state.
///
/// This invalidates in-flight create/restore operations and clears all active
/// sessions. A Vault operation completing after this transition is discarded.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_app_will_resign_active() -> SlipcoreStatus {
    ffi_guard(|| {
        APP_ACTIVE.store(false, Ordering::Release);
        LIFECYCLE_EPOCH.fetch_add(1, Ordering::AcqRel);
        clear_all_sessions()
    })
}

/// Notify the native core that the app has returned to the active state.
///
/// Previously locked sessions are not restored; original shares are required.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_app_did_become_active() -> SlipcoreStatus {
    ffi_guard(|| {
        LIFECYCLE_EPOCH.fetch_add(1, Ordering::AcqRel);
        APP_ACTIVE.store(true, Ordering::Release);
        SlipcoreStatus::Ok
    })
}

/// Remove a newly inserted session if a background transition raced its creation.
fn remove_session(session: u64) {
    if let Ok(registry) = sessions() {
        if let Ok(mut guard) = registry.lock() {
            guard.remove(&session);
        }
    }
}

/// Dispose one session. Repeating disposal returns SESSION_NOT_FOUND.
#[unsafe(no_mangle)]
pub extern "C" fn slipcore_ffi_session_dispose(session: u64) -> SlipcoreStatus {
    slipcore_ffi_session_lock(session)
}

#[cfg(test)]
mod tests {
    use super::*;
    use zeroize::Zeroize;

    // These tests share the process-wide session registry and lifecycle epoch.
    // Serialize test cases while retaining explicit concurrency inside the
    // dedicated concurrent-access test.
    static TEST_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

    fn read_vault_id(session: u64) -> [u8; 16] {
        let mut identifier = [0u8; 16];
        let mut length = identifier.len();
        assert_eq!(
            unsafe { slipcore_ffi_vault_id(session, identifier.as_mut_ptr(), &mut length) },
            SlipcoreStatus::Ok
        );
        assert_eq!(length, 16);
        identifier
    }

    fn read_member_threshold(session: u64) -> u8 {
        let mut threshold = 0u8;
        assert_eq!(
            unsafe { slipcore_ffi_vault_member_threshold(session, &mut threshold) },
            SlipcoreStatus::Ok
        );
        threshold
    }

    #[test]
    fn opaque_handles_fit_signed_mobile_integer_types() {
        assert_eq!(session_handle_from_random_bytes([0xff; 8]), i64::MAX as u64);
        assert_eq!(session_handle_from_random_bytes([0; 8]), 0);
        let handle = session_handle_from_random_bytes([0x80, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]);
        assert!(handle > 0 && handle <= i64::MAX as u64);
    }

    #[test]
    fn abi_stays_fail_closed() {
        let _serial = TEST_LOCK.lock().unwrap();
        assert_eq!(slipcore_ffi_abi_version(), ABI_VERSION);
        assert_eq!(slipcore_ffi_core_is_available(), 0);
    }

    #[test]
    fn opaque_session_create_export_ack_restore_and_dispose() {
        let _serial = TEST_LOCK.lock().unwrap();
        let mut session = 0u64;
        assert_eq!(
            unsafe { slipcore_ffi_create_vault(2, 3, 1, &mut session) },
            SlipcoreStatus::Ok
        );
        assert!(session > 0 && session <= i64::MAX as u64);
        let original_vault_id = read_vault_id(session);
        assert_eq!(read_member_threshold(session), 2);
        let mut independent = 0u64;
        assert_eq!(
            unsafe { slipcore_ffi_create_vault(2, 3, 1, &mut independent) },
            SlipcoreStatus::Ok
        );
        assert_ne!(read_vault_id(independent), original_vault_id);
        assert_eq!(slipcore_ffi_session_dispose(independent), SlipcoreStatus::Ok);

        let mut count = 0u8;
        assert_eq!(unsafe { slipcore_ffi_share_count(session, &mut count) }, SlipcoreStatus::Ok);
        assert_eq!(count, 3);

        let mut phrase_buffers: Vec<Zeroizing<[u8; MAX_PHRASE_BUFFER]>> =
            (0..2).map(|_| Zeroizing::new([0u8; MAX_PHRASE_BUFFER])).collect();
        let mut phrase_lengths = [MAX_PHRASE_BUFFER; 2];
        for index in 0..2u8 {
            assert_eq!(
                unsafe { slipcore_ffi_copy_share_phrase(
                    session,
                    index,
                    phrase_buffers[usize::from(index)].as_mut_ptr(),
                    &mut phrase_lengths[usize::from(index)],
                ) },
                SlipcoreStatus::Ok
            );
            let phrase_text = core::str::from_utf8(
                &phrase_buffers[usize::from(index)][..phrase_lengths[usize::from(index)]]
            ).unwrap();
            assert_eq!(phrase_text.split_whitespace().count(), 33);
            assert_eq!(
                slipcore_ffi_acknowledge_share_backup(session, index),
                SlipcoreStatus::Ok
            );
            let mut required = MAX_PHRASE_BUFFER;
            assert_eq!(
                unsafe { slipcore_ffi_copy_share_phrase(
                    session,
                    index,
                    phrase_buffers[usize::from(index)].as_mut_ptr(),
                    &mut required,
                ) },
                SlipcoreStatus::InvalidArgument
            );
        }

        let first = core::str::from_utf8(
            &phrase_buffers[0][..phrase_lengths[0]]
        ).unwrap();
        let second = core::str::from_utf8(
            &phrase_buffers[1][..phrase_lengths[1]]
        ).unwrap();
        let mut records = Zeroizing::new(format!("{first}\n{second}"));
        let mut restored = 0u64;
        assert_eq!(
            unsafe { slipcore_ffi_restore_vault(records.as_ptr(), records.len(), &mut restored) },
            SlipcoreStatus::Ok
        );
        assert!(restored > 0 && restored <= i64::MAX as u64);
        assert_eq!(read_vault_id(restored), original_vault_id);
        assert_eq!(read_member_threshold(restored), 2);
        assert_eq!(slipcore_ffi_session_dispose(session), SlipcoreStatus::Ok);
        assert_eq!(slipcore_ffi_session_dispose(session), SlipcoreStatus::SessionNotFound);
        assert_eq!(slipcore_ffi_session_dispose(restored), SlipcoreStatus::Ok);
        records.zeroize();
    }

 
    #[test]
    fn public_addresses_are_derived_inside_the_opaque_session_for_all_five_chains() {
        let _serial = TEST_LOCK.lock().unwrap();
        let mut session = 0u64;
        assert_eq!(
            unsafe { slipcore_ffi_create_vault(2, 3, 1, &mut session) },
            SlipcoreStatus::Ok
        );
        let cases = [(1u32, 1u32), (2, 2), (3, 3), (4, 4), (5, 5)];
        for (chain, network) in cases {
            let mut output = [0u8; 128];
            let mut length = output.len();
            assert_eq!(
                unsafe {
                    slipcore_ffi_derive_address(
                        session, chain, network, 0,
                        output.as_mut_ptr(), &mut length
                    )
                },
                SlipcoreStatus::Ok
            );
            assert!(length > 20 && length < output.len());
            assert!(core::str::from_utf8(&output[..length]).is_ok());
            output.zeroize();
        }

        // A chain/network mismatch must not leak a different address.
        let mut output = [0u8; 128];
        let mut length = output.len();
        assert_eq!(
            unsafe {
                slipcore_ffi_derive_address(
                    session, 1, 2, 0, output.as_mut_ptr(), &mut length
                )
            },
            SlipcoreStatus::InvalidArgument
        );
        output.zeroize();
        assert_eq!(slipcore_ffi_session_dispose(session), SlipcoreStatus::Ok);
    }

    #[test]
    fn concurrent_share_access_and_session_disposal_are_serialized() {
        let _serial = TEST_LOCK.lock().unwrap();
        use std::sync::{Arc, Barrier};
        use std::thread;

        let mut session = 0u64;
        assert_eq!(
            unsafe { slipcore_ffi_create_vault(2, 3, 1, &mut session) },
            SlipcoreStatus::Ok
        );
        let barrier = Arc::new(Barrier::new(5));
        let mut readers = Vec::new();

        for _ in 0..4 {
            let barrier = Arc::clone(&barrier);
            readers.push(thread::spawn(move || {
                barrier.wait();
                for _ in 0..32 {
                    let mut phrase = Zeroizing::new([0u8; MAX_PHRASE_BUFFER]);
                    let mut length = phrase.len();
                    let status = unsafe {
                        slipcore_ffi_copy_share_phrase(
                            session, 1, phrase.as_mut_ptr(), &mut length
                        )
                    };
                    match status {
                        SlipcoreStatus::Ok => {
                            let decoded = core::str::from_utf8(&phrase[..length]).unwrap();
                            assert_eq!(decoded.split_whitespace().count(), 33);
                        }
                        SlipcoreStatus::SessionNotFound => break,
                        other => panic!("unexpected concurrent FFI status: {other:?}"),
                    }
                }
            }));
        }

        let dispose_barrier = Arc::clone(&barrier);
        let disposer = thread::spawn(move || {
            dispose_barrier.wait();
            slipcore_ffi_session_dispose(session)
        });
        for reader in readers {
            reader.join().unwrap();
        }
        assert!(matches!(
            disposer.join().unwrap(),
            SlipcoreStatus::Ok | SlipcoreStatus::SessionNotFound
        ));
        assert_eq!(slipcore_ffi_session_dispose(session), SlipcoreStatus::SessionNotFound);
    }

    #[test]
    fn lock_all_invalidates_every_active_opaque_handle() {
        let _serial = TEST_LOCK.lock().unwrap();
        let mut first = 0u64;
        let mut second = 0u64;
        assert_eq!(
            unsafe { slipcore_ffi_create_vault(2, 3, 1, &mut first) },
            SlipcoreStatus::Ok
        );
        assert_eq!(
            unsafe { slipcore_ffi_create_vault(2, 2, 1, &mut second) },
            SlipcoreStatus::Ok
        );
        assert_eq!(slipcore_ffi_sessions_lock_all(), SlipcoreStatus::Ok);
        assert_eq!(slipcore_ffi_session_dispose(first), SlipcoreStatus::SessionNotFound);
        assert_eq!(slipcore_ffi_session_dispose(second), SlipcoreStatus::SessionNotFound);
    }

    #[test]
    fn invalid_and_stale_handles_fail_closed() {
        let _serial = TEST_LOCK.lock().unwrap();
        let mut length = 0usize;
        assert_eq!(
            unsafe { slipcore_ffi_copy_share_phrase(0, 0, core::ptr::null_mut(), &mut length) },
            SlipcoreStatus::InvalidArgument
        );
        assert_eq!(slipcore_ffi_session_lock(u64::MAX), SlipcoreStatus::SessionNotFound);
    }
}
