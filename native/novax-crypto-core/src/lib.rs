#![deny(unsafe_op_in_unsafe_fn)]

mod nxms_frame;
mod nxms_dictionary;
mod shamir;
mod key_derivation;
// This private pipeline is intentionally staged and not exposed through the C ABI yet.
// Keep its implementation private while native authorization wiring is incomplete.
#[allow(dead_code)]
mod transaction_pipeline;
mod evm_parser;
#[allow(dead_code)]
mod evm_signer;
#[allow(dead_code)]
mod evm_builder;
#[allow(dead_code)]
mod evm_abi;
#[allow(dead_code)]
mod evm_signed_envelope;

use core::ptr;
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use getrandom::fill as random_fill;

use nxms_frame::{NxmsV2ShareFrame, NXMS_V2_FRAME_BYTES};
use shamir::{create_share_set, restore_share_set, RootSecret, VaultShare};
use zeroize::Zeroize;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct NxTransactionReview {
    pub chain: u32,
    pub network_id: u64,
    pub account_index: u32,
    pub protocol_digest: [u8; 32],
    pub review_digest: [u8; 32],
    pub sender_address: [u8; 64],
    pub recipient: [u8; 20],
    pub amount_atomic: [u8; 80],
    pub fee_atomic: [u8; 80],
}

impl Default for NxTransactionReview {
    fn default() -> Self {
        Self {
            chain: 0,
            network_id: 0,
            account_index: 0,
            protocol_digest: [0; 32],
            review_digest: [0; 32],
            sender_address: [0; 64],
            recipient: [0; 20],
            amount_atomic: [0; 80],
            fee_atomic: [0; 80],
        }
    }
}

pub const ABI_VERSION: u32 = 5;

#[repr(i32)]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum NxStatus {
    Ok = 0,
    InvalidArgument = 1,
    SessionNotFound = 2,
    BufferTooSmall = 3,
    InternalError = 4,
    NotImplemented = 127,
}

#[repr(u32)]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum NxChain {
    Ethereum = 1,
    BnbSmartChain = 2,
    Tron = 3,
    Bitcoin = 4,
    Solana = 5,
}

impl TryFrom<u32> for NxChain {
    type Error = NxStatus;
    fn try_from(value: u32) -> Result<Self, Self::Error> {
        match value {
            1 => Ok(Self::Ethereum),
            2 => Ok(Self::BnbSmartChain),
            3 => Ok(Self::Tron),
            4 => Ok(Self::Bitcoin),
            5 => Ok(Self::Solana),
            _ => Err(NxStatus::InvalidArgument),
        }
    }
}

struct VaultSession {
    // Root and share bytes are held only in this native registry.
    _root: RootSecret,
    shares: Vec<VaultShare>,
    backup_confirmed: HashSet<u8>,
    last_activity: Instant,
}

const SESSION_IDLE_TTL: Duration = Duration::from_secs(15 * 60);
static SESSIONS: OnceLock<Mutex<HashMap<u64, VaultSession>>> = OnceLock::new();
// A single native reaper enforces idle expiry even when the app makes no further
// ABI calls. Mobile lifecycle callbacks still lock immediately on backgrounding.
static SESSION_REAPER: OnceLock<bool> = OnceLock::new();

fn sessions() -> &'static Mutex<HashMap<u64, VaultSession>> {
    let registry = SESSIONS.get_or_init(|| Mutex::new(HashMap::new()));
    SESSION_REAPER.get_or_init(|| {
        std::thread::Builder::new()
            .name("novax-vault-session-reaper".to_owned())
            .spawn(|| loop {
                std::thread::sleep(Duration::from_secs(1));
                let Some(registry) = SESSIONS.get() else { continue; };
                if let Ok(mut sessions) = registry.lock() {
                    purge_expired_sessions_at(&mut sessions, Instant::now());
                }
            })
            .is_ok()
    });
    registry
}

fn purge_expired_sessions(registry: &mut HashMap<u64, VaultSession>) {
    purge_expired_sessions_at(registry, Instant::now());
}

fn purge_expired_sessions_at(
    registry: &mut HashMap<u64, VaultSession>,
    now: Instant,
) {
    registry.retain(|_, session| now.duration_since(session.last_activity) < SESSION_IDLE_TTL);
}

fn insert_session(root: RootSecret, shares: Vec<VaultShare>) -> Result<u64, NxStatus> {
    insert_session_with_backup_state(root, shares, HashSet::new())
}

fn insert_restored_session(root: RootSecret, shares: Vec<VaultShare>) -> Result<u64, NxStatus> {
    // Shares supplied to recovery were already backed up by definition. Never
    // allow the restored session to re-export them.
    let confirmed = shares.iter().map(VaultShare::coordinate).collect();
    insert_session_with_backup_state(root, shares, confirmed)
}

fn insert_session_with_backup_state(
    root: RootSecret,
    shares: Vec<VaultShare>,
    backup_confirmed: HashSet<u8>,
) -> Result<u64, NxStatus> {
    let registry_mutex = sessions();
    // Do not create a Vault session unless the real idle-expiry worker started.
    // API-boundary lazy cleanup remains defense in depth, not the primary lock.
    if SESSION_REAPER.get() != Some(&true) {
        return Err(NxStatus::InternalError);
    }
    let mut registry = registry_mutex.lock().map_err(|_| NxStatus::InternalError)?;
    purge_expired_sessions(&mut registry);
    for _ in 0..8 {
        let mut random = [0u8; 8];
        if random_fill(&mut random).is_err() {
            random.zeroize();
            return Err(NxStatus::InternalError);
        }
        let id = u64::from_ne_bytes(random);
        random.zeroize();
        if id != 0 && !registry.contains_key(&id) {
            registry.insert(id, VaultSession { _root: root, shares, backup_confirmed, last_activity: Instant::now() });
            return Ok(id);
        }
    }
    Err(NxStatus::InternalError)
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_core_abi_version() -> u32 { ABI_VERSION }

/// The complete Vault runtime remains unavailable until dictionary, key derivation,
/// signing, and both mobile FFI integrations have passed their release gates.
#[unsafe(no_mangle)]
pub extern "C" fn nx_core_is_available() -> u8 { 0 }

/// Creates a native-only Shamir ceremony. The returned handle never contains key bytes.
#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_create_shamir_v2(
    threshold: u8,
    total_shares: u8,
    out_session: *mut u64,
) -> NxStatus {
    if threshold < 2 || total_shares < threshold || out_session.is_null() {
        return NxStatus::InvalidArgument;
    }
    let (root, shares) = match create_share_set(threshold, total_shares) {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    let id = match insert_session(root, shares) {
        Ok(value) => value,
        Err(error) => return error,
    };
    // SAFETY: caller must provide a valid, writable pointer to one u64 per the C ABI contract.
    unsafe { out_session.write(id) };
    NxStatus::Ok
}

/// Restores a native session from concatenated original 56-byte NXMS V2 frames.
/// Caller memory is read only for the duration of this call; it is never retained.
#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_restore_original_nxms_v2(
    share_records: *const u8,
    share_records_len: usize,
    out_session: *mut u64,
) -> NxStatus {
    if share_records.is_null() || out_session.is_null() || share_records_len == 0 ||
        share_records_len % NXMS_V2_FRAME_BYTES != 0 ||
        share_records_len / NXMS_V2_FRAME_BYTES > 255 {
        return NxStatus::InvalidArgument;
    }
    // SAFETY: caller must provide a readable buffer of share_records_len bytes per the C ABI contract.
    let bytes = unsafe { core::slice::from_raw_parts(share_records, share_records_len) };
    let mut shares = Vec::new();
    if shares.try_reserve_exact(bytes.len() / NXMS_V2_FRAME_BYTES).is_err() {
        return NxStatus::InternalError;
    }
    for chunk in bytes.chunks_exact(NXMS_V2_FRAME_BYTES) {
        let frame_bytes: &[u8; NXMS_V2_FRAME_BYTES] = match chunk.try_into() {
            Ok(value) => value,
            Err(_) => return NxStatus::InvalidArgument,
        };
        let frame = match NxmsV2ShareFrame::from_bytes(frame_bytes) {
            Ok(value) => value,
            Err(_) => return NxStatus::InvalidArgument,
        };
        shares.push(VaultShare::from_frame(&frame));
    }
    let mut refs: Vec<&VaultShare> = Vec::new();
    if refs.try_reserve_exact(shares.len()).is_err() {
        return NxStatus::InternalError;
    }
    refs.extend(shares.iter());
    let root = match restore_share_set(&refs) {
        Ok(value) => value,
        Err(_) => return NxStatus::InvalidArgument,
    };
    let id = match insert_restored_session(root, shares) {
        Ok(value) => value,
        Err(error) => return error,
    };
    // SAFETY: caller must provide a valid, writable pointer to one u64 per the C ABI contract.
    unsafe { out_session.write(id) };
    NxStatus::Ok
}

/// Copies one original share's canonical frame into caller-owned native memory.
/// The caller must keep this operation inside native UI code; never bridge it to JS.
#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_copy_share_frame(
    session: u64,
    coordinate: u8,
    out_frame: *mut u8,
    inout_len: *mut usize,
) -> NxStatus {
    if session == 0 || coordinate == 0 || out_frame.is_null() || inout_len.is_null() {
        return NxStatus::InvalidArgument;
    }
    // SAFETY: caller must provide a valid readable/writable pointer to one usize.
    let capacity = unsafe { inout_len.read() };
    if capacity < NXMS_V2_FRAME_BYTES {
        // SAFETY: same writable length pointer contract as above.
        unsafe { inout_len.write(NXMS_V2_FRAME_BYTES) };
        return NxStatus::BufferTooSmall;
    }
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    purge_expired_sessions(&mut registry);
    let Some(vault) = registry.get_mut(&session) else { return NxStatus::SessionNotFound; };
    vault.last_activity = Instant::now();
    if vault.backup_confirmed.contains(&coordinate) { return NxStatus::InvalidArgument; }
    let Some(share) = vault.shares.iter().find(|item| item.coordinate() == coordinate) else {
        return NxStatus::InvalidArgument;
    };
    let frame = NxmsV2ShareFrame {
        revision: 2,
        threshold: share.threshold(),
        total_shares: share.total_shares(),
        coordinate: share.coordinate(),
        share: *share.value(),
        commitment: *share.commitment(),
    };
    let mut bytes = match frame.to_bytes() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    // SAFETY: caller must provide a writable buffer of at least 56 bytes per the C ABI contract.
    unsafe {
        ptr::copy_nonoverlapping(bytes.as_ptr(), out_frame, NXMS_V2_FRAME_BYTES);
        inout_len.write(NXMS_V2_FRAME_BYTES);
    }
    bytes.zeroize();
    NxStatus::Ok
}


/// Copies one 41-word NXMS V3 share phrase to native caller-owned memory.
/// Format is 41 lowercase words separated by single ASCII spaces (327 bytes).
/// This API is for private native UI only and must never cross the JS bridge.
#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_copy_share_phrase(
    session: u64,
    coordinate: u8,
    out_phrase: *mut u8,
    inout_len: *mut usize,
) -> NxStatus {
    if session == 0 || coordinate == 0 || out_phrase.is_null() || inout_len.is_null() {
        return NxStatus::InvalidArgument;
    }
    // SAFETY: caller provides a readable/writable pointer to one usize.
    let capacity = unsafe { inout_len.read() };
    const REQUIRED: usize = 41 * 7 + 40;
    if capacity < REQUIRED {
        // SAFETY: same writable length pointer contract as above.
        unsafe { inout_len.write(REQUIRED) };
        return NxStatus::BufferTooSmall;
    }
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    purge_expired_sessions(&mut registry);
    let Some(vault) = registry.get_mut(&session) else { return NxStatus::SessionNotFound; };
    vault.last_activity = Instant::now();
    if vault.backup_confirmed.contains(&coordinate) { return NxStatus::InvalidArgument; }
    let Some(share) = vault.shares.iter().find(|item| item.coordinate() == coordinate) else {
        return NxStatus::InvalidArgument;
    };
    let frame = NxmsV2ShareFrame {
        revision: 2,
        threshold: share.threshold(),
        total_shares: share.total_shares(),
        coordinate: share.coordinate(),
        share: *share.value(),
        commitment: *share.commitment(),
    };
    let mut bytes = match frame.to_bytes() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    let mut words = match nxms_dictionary::encode_phrase(&bytes) {
        Ok(value) => value,
        Err(_) => { bytes.zeroize(); return NxStatus::InternalError; },
    };
    bytes.zeroize();
    let mut phrase = [0u8; REQUIRED];
    let mut offset = 0usize;
    for (index, word) in words.iter().enumerate() {
        if index != 0 {
            phrase[offset] = b' ';
            offset += 1;
        }
        let bytes = word.as_bytes();
        phrase[offset..offset + bytes.len()].copy_from_slice(bytes);
        offset += bytes.len();
    }
    // Clear the temporary dictionary-reference sequence: its pointer pattern
    // encodes the share even though the dictionary strings themselves are public.
    words.fill("");
    if offset != REQUIRED { phrase.zeroize(); return NxStatus::InternalError; }
    // SAFETY: caller provides a writable buffer of at least REQUIRED bytes.
    unsafe {
        ptr::copy_nonoverlapping(phrase.as_ptr(), out_phrase, REQUIRED);
        inout_len.write(REQUIRED);
    }
    phrase.zeroize();
    NxStatus::Ok
}

/// Marks one share as independently backed up. After acknowledgement, neither
/// the phrase nor raw frame for that coordinate can be exported again in this session.
#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_acknowledge_share_backup(session: u64, coordinate: u8) -> NxStatus {
    if session == 0 || coordinate == 0 { return NxStatus::InvalidArgument; }
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    purge_expired_sessions(&mut registry);
    let Some(vault) = registry.get_mut(&session) else { return NxStatus::SessionNotFound; };
    if !vault.shares.iter().any(|share| share.coordinate() == coordinate) {
        return NxStatus::InvalidArgument;
    }
    vault.backup_confirmed.insert(coordinate);
    vault.last_activity = Instant::now();
    NxStatus::Ok
}

/// Restores from one or more original 41-word V3 phrases. Each phrase is a line;
/// words inside a phrase are separated by single spaces. Input is not retained.
#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_restore_original_nxms_v2_phrases(
    dictionary_descriptor: *const u8,
    dictionary_descriptor_len: usize,
    phrase_records: *const u8,
    phrase_records_len: usize,
    out_session: *mut u64,
) -> NxStatus {
    let expected_descriptor = nxms_dictionary::NXMS_V3_DICTIONARY_DESCRIPTOR.as_bytes();
    if dictionary_descriptor.is_null() || dictionary_descriptor_len != expected_descriptor.len() ||
        phrase_records.is_null() || out_session.is_null() || phrase_records_len == 0 ||
        phrase_records_len > 255 * (41 * 8) {
        return NxStatus::InvalidArgument;
    }
    // The 41-word phrase is not self-describing. Require the exact, explicitly
    // selected descriptor; never guess or silently decode with the current list.
    // SAFETY: caller provides a readable descriptor buffer of the supplied length.
    let descriptor = unsafe { core::slice::from_raw_parts(dictionary_descriptor, dictionary_descriptor_len) };
    if descriptor != expected_descriptor { return NxStatus::InvalidArgument; }
    // SAFETY: caller provides a readable buffer of phrase_records_len bytes.
    let input = unsafe { core::slice::from_raw_parts(phrase_records, phrase_records_len) };
    let text = match core::str::from_utf8(input) {
        Ok(value) => value,
        Err(_) => return NxStatus::InvalidArgument,
    };
    let lines: Vec<&str> = text.lines().collect();
    if lines.is_empty() || lines.len() > 255 { return NxStatus::InvalidArgument; }
    let mut shares = Vec::with_capacity(lines.len());
    for line in lines {
        let words: Vec<&str> = line.split(' ').collect();
        if words.len() != 41 || words.iter().any(|word| word.is_empty()) {
            return NxStatus::InvalidArgument;
        }
        let mut frame_bytes = match nxms_dictionary::decode_phrase(&words) {
            Ok(value) => value,
            Err(_) => return NxStatus::InvalidArgument,
        };
        let frame = match NxmsV2ShareFrame::from_bytes(&frame_bytes) {
            Ok(value) => value,
            Err(_) => { frame_bytes.zeroize(); return NxStatus::InvalidArgument; },
        };
        shares.push(VaultShare::from_frame(&frame));
        frame_bytes.zeroize();
    }
    let refs: Vec<&VaultShare> = shares.iter().collect();
    let root = match restore_share_set(&refs) {
        Ok(value) => value,
        Err(_) => return NxStatus::InvalidArgument,
    };
    let id = match insert_restored_session(root, shares) {
        Ok(value) => value,
        Err(error) => return error,
    };
    // SAFETY: caller provides a valid writable pointer to one u64.
    unsafe { out_session.write(id) };
    NxStatus::Ok
}

/// Stable network selectors for the native ABI (not chain IDs).
/// 1=Ethereum Sepolia, 2=BNB testnet, 3=TRON Shasta,
/// 4=Bitcoin testnet, 5=Solana Devnet.
pub const NX_NETWORK_ETHEREUM_SEPOLIA: u32 = 1;
pub const NX_NETWORK_BNB_TESTNET: u32 = 2;
pub const NX_NETWORK_TRON_SHASTA: u32 = 3;
pub const NX_NETWORK_BITCOIN_TESTNET: u32 = 4;
pub const NX_NETWORK_SOLANA_DEVNET: u32 = 5;

fn derivation_network(chain: NxChain, network_id: u32)
    -> Result<(key_derivation::DerivationChain, key_derivation::DerivationNetwork), NxStatus>
{
    use key_derivation::{DerivationChain as C, DerivationNetwork as N};
    match (chain, network_id) {
        (NxChain::Ethereum, NX_NETWORK_ETHEREUM_SEPOLIA) => Ok((C::Ethereum, N::EthereumSepolia)),
        (NxChain::BnbSmartChain, NX_NETWORK_BNB_TESTNET) => Ok((C::BnbSmartChain, N::BnbTestnet)),
        (NxChain::Tron, NX_NETWORK_TRON_SHASTA) => Ok((C::Tron, N::TronShasta)),
        (NxChain::Bitcoin, NX_NETWORK_BITCOIN_TESTNET) => Ok((C::Bitcoin, N::BitcoinTestnet)),
        (NxChain::Solana, NX_NETWORK_SOLANA_DEVNET) => Ok((C::Solana, N::SolanaDevnet)),
        _ => Err(NxStatus::InvalidArgument),
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_derive_address(
    session: u64,
    chain: u32,
    network_id: u32,
    account_index: u32,
    out_address: *mut u8,
    inout_address_len: *mut usize,
) -> NxStatus {
    if session == 0 || out_address.is_null() || inout_address_len.is_null() {
        return NxStatus::InvalidArgument;
    }
    let chain = match NxChain::try_from(chain) {
        Ok(value) => value,
        Err(error) => return error,
    };
    let (derivation_chain, network) = match derivation_network(chain, network_id) {
        Ok(value) => value,
        Err(error) => return error,
    };
    // SAFETY: caller provides a readable/writable pointer to one usize.
    let capacity = unsafe { inout_address_len.read() };
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    purge_expired_sessions(&mut registry);
    let Some(vault) = registry.get_mut(&session) else { return NxStatus::SessionNotFound; };
    vault.last_activity = Instant::now();
    let address = match vault._root.with_bytes(|root| {
        key_derivation::derive_public_address(root, derivation_chain, network, account_index)
    }) {
        Ok(value) => value,
        Err(key_derivation::DerivationError::WrongNetwork |
            key_derivation::DerivationError::InvalidAccountIndex) => return NxStatus::InvalidArgument,
        Err(_) => return NxStatus::InternalError,
    };
    let required = address.len();
    if capacity < required {
        // SAFETY: same writable length pointer contract as above.
        unsafe { inout_address_len.write(required) };
        return NxStatus::BufferTooSmall;
    }
    // SAFETY: caller provides a writable buffer of at least the supplied capacity.
    unsafe {
        ptr::copy_nonoverlapping(address.as_ptr(), out_address, required);
        inout_address_len.write(required);
    }
    NxStatus::Ok
}

/// Parses an unsigned EIP-1559 transaction and returns immutable native-review facts.
/// `network_id` is the protocol chain ID (Sepolia=11155111, BNB testnet=97),
/// not the compact address-derivation network selector. No signing occurs here.
#[unsafe(no_mangle)]
pub extern "C" fn nx_review_evm_eip1559(
    session: u64,
    chain: u32,
    network_id: u64,
    account_index: u32,
    payload: *const u8,
    payload_len: usize,
    out_review: *mut NxTransactionReview,
) -> NxStatus {
    if session == 0 || payload.is_null() || payload_len == 0 || payload_len > 131_072 || out_review.is_null() {
        return NxStatus::InvalidArgument;
    }
    let chain_kind = match NxChain::try_from(chain) {
        Ok(NxChain::Ethereum) if network_id == 11_155_111 => NxChain::Ethereum,
        Ok(NxChain::BnbSmartChain) if network_id == 97 => NxChain::BnbSmartChain,
        _ => return NxStatus::InvalidArgument,
    };
    // SAFETY: caller provides a readable payload buffer for payload_len bytes.
    let payload_bytes = unsafe { core::slice::from_raw_parts(payload, payload_len) };
    let parsed = match evm_parser::parse_unsigned_eip1559(payload_bytes, network_id, account_index) {
        Ok(value) => value,
        Err(_) => return NxStatus::InvalidArgument,
    };
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    purge_expired_sessions(&mut registry);
    let Some(vault) = registry.get_mut(&session) else { return NxStatus::SessionNotFound; };
    vault.last_activity = Instant::now();
    let derivation_network = match chain_kind {
        NxChain::Ethereum => key_derivation::DerivationNetwork::EthereumSepolia,
        NxChain::BnbSmartChain => key_derivation::DerivationNetwork::BnbTestnet,
        _ => return NxStatus::InvalidArgument,
    };
    let derivation_chain = if chain_kind == NxChain::Ethereum {
        key_derivation::DerivationChain::Ethereum
    } else {
        key_derivation::DerivationChain::BnbSmartChain
    };
    let sender = match vault._root.with_bytes(|root| {
        key_derivation::derive_public_address(root, derivation_chain, derivation_network, account_index)
    }) {
        Ok(value) => value,
        Err(_) => return NxStatus::InvalidArgument,
    };
    let facts = parsed.facts();
    let amount = facts.amount_atomic.as_bytes();
    let fee = facts.fee_atomic.as_bytes();
    if sender.len() >= 64 || amount.len() >= 80 || fee.len() >= 80 || facts.recipient.len() != 20 {
        return NxStatus::InternalError;
    }
    let mut review = NxTransactionReview::default();
    review.chain = chain;
    review.network_id = network_id;
    review.account_index = account_index;
    review.protocol_digest = facts.protocol_digest;
    review.review_digest = *parsed.review_digest();
    review.sender_address[..sender.len()].copy_from_slice(sender.as_bytes());
    review.recipient.copy_from_slice(&facts.recipient);
    review.amount_atomic[..amount.len()].copy_from_slice(amount);
    review.fee_atomic[..fee.len()].copy_from_slice(fee);
    // SAFETY: caller provides a writable pointer to one NxTransactionReview.
    unsafe { out_review.write(review); }
    NxStatus::Ok
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_sign_authorized_transaction(
    _session: u64,
    chain: u32,
    _network_id: u32,
    _unsigned_payload: *const u8,
    _unsigned_payload_len: usize,
    _out_signed_payload: *mut u8,
    _inout_signed_payload_len: *mut usize,
) -> NxStatus {
    if NxChain::try_from(chain).is_err() || _session == 0 || _network_id == 0 ||
        _unsigned_payload.is_null() || _unsigned_payload_len == 0 ||
        _out_signed_payload.is_null() || _inout_signed_payload_len.is_null() {
        return NxStatus::InvalidArgument;
    }
    // Signing remains disabled until native transaction parsing and one-time
    // authorization are integrated. Shield data is not a signer prerequisite.
    NxStatus::NotImplemented
}

/// Immediate lock: removes the session from the native registry. Root and
/// shares are zeroized by their Drop implementations. Unlock requires original shares.
#[unsafe(no_mangle)]
pub extern "C" fn nx_session_lock(session: u64) -> NxStatus {
    if session == 0 { return NxStatus::InvalidArgument; }
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    if registry.remove(&session).is_some() { NxStatus::Ok } else { NxStatus::SessionNotFound }
}

/// App lifecycle hook: lock every active Vault session on background or app lock.
#[unsafe(no_mangle)]
pub extern "C" fn nx_sessions_lock_all() -> NxStatus {
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    registry.clear();
    NxStatus::Ok
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_session_dispose(session: u64) -> NxStatus {
    if session == 0 { return NxStatus::InvalidArgument; }
    let mut registry = match sessions().lock() {
        Ok(value) => value,
        Err(_) => return NxStatus::InternalError,
    };
    purge_expired_sessions(&mut registry);
    if registry.remove(&session).is_some() { NxStatus::Ok } else { NxStatus::SessionNotFound }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Barrier};
    use std::thread;

    #[test]
    fn abi_version_is_stable_and_complete_runtime_remains_fail_closed() {
        assert_eq!(nx_core_abi_version(), 5);
        assert_eq!(nx_core_is_available(), 0);
    }

    #[test]
    fn native_shamir_session_create_export_restore_and_dispose() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 3, &mut session), NxStatus::Ok);
        assert_ne!(session, 0);
        let mut frames = vec![0u8; NXMS_V2_FRAME_BYTES * 3];
        for coordinate in 1..=3u8 {
            let mut length = NXMS_V2_FRAME_BYTES;
            assert_eq!(
                nx_vault_copy_share_frame(session, coordinate,
                    frames[(coordinate as usize - 1) * NXMS_V2_FRAME_BYTES..].as_mut_ptr(),
                    &mut length),
                NxStatus::Ok
            );
            assert_eq!(length, NXMS_V2_FRAME_BYTES);
        }
        let mut restored = 0u64;
        assert_eq!(nx_vault_restore_original_nxms_v2(frames.as_ptr(), frames.len(), &mut restored), NxStatus::Ok);
        assert_ne!(restored, 0);
        assert_eq!(nx_session_dispose(session), NxStatus::Ok);
        assert_eq!(nx_session_dispose(restored), NxStatus::Ok);
        assert_eq!(nx_session_dispose(restored), NxStatus::SessionNotFound);
    }

    #[test]
    fn native_v3_phrase_export_and_restore_round_trip() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 3, &mut session), NxStatus::Ok);
        let mut phrases = Vec::new();
        for coordinate in 1..=2u8 {
            let mut phrase = vec![0u8; 327];
            let mut length = phrase.len();
            assert_eq!(nx_vault_copy_share_phrase(session, coordinate, phrase.as_mut_ptr(), &mut length), NxStatus::Ok);
            phrase.truncate(length);
            assert_eq!(length, 327);
            phrases.push(String::from_utf8(phrase).unwrap());
        }
        let joined = phrases.join("\n");
        let mut restored = 0u64;
        let descriptor = b"NXMS2/novax-nxms2-en-2048-v3";
        assert_eq!(nx_vault_restore_original_nxms_v2_phrases(core::ptr::null(), 0, joined.as_ptr(), joined.len(), &mut restored), NxStatus::InvalidArgument);
        assert_eq!(nx_vault_restore_original_nxms_v2_phrases(b"NXMS2/novax-nxms2-en-2048-v4".as_ptr(), b"NXMS2/novax-nxms2-en-2048-v4".len(), joined.as_ptr(), joined.len(), &mut restored), NxStatus::InvalidArgument);
        assert_eq!(nx_vault_restore_original_nxms_v2_phrases(descriptor.as_ptr(), descriptor.len(), joined.as_ptr(), joined.len(), &mut restored), NxStatus::Ok);
        assert_ne!(restored, 0);
        let mut reexport = [0u8; 327];
        let mut reexport_len = reexport.len();
        assert_eq!(nx_vault_copy_share_phrase(restored, 1, reexport.as_mut_ptr(), &mut reexport_len), NxStatus::InvalidArgument);
        reexport.zeroize();
        assert_eq!(nx_session_dispose(session), NxStatus::Ok);
        assert_eq!(nx_session_dispose(restored), NxStatus::Ok);
    }

    #[test]
    fn backup_acknowledgement_permanently_locks_export_for_that_share() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 3, &mut session), NxStatus::Ok);
        let mut phrase = [0u8; 327];
        let mut length = phrase.len();
        assert_eq!(nx_vault_copy_share_phrase(session, 1, phrase.as_mut_ptr(), &mut length), NxStatus::Ok);
        phrase.zeroize();
        assert_eq!(nx_vault_acknowledge_share_backup(session, 1), NxStatus::Ok);
        length = phrase.len();
        assert_eq!(nx_vault_copy_share_phrase(session, 1, phrase.as_mut_ptr(), &mut length), NxStatus::InvalidArgument);
        let mut frame = [0u8; NXMS_V2_FRAME_BYTES];
        length = frame.len();
        assert_eq!(nx_vault_copy_share_frame(session, 1, frame.as_mut_ptr(), &mut length), NxStatus::InvalidArgument);
        length = phrase.len();
        assert_eq!(nx_vault_copy_share_phrase(session, 2, phrase.as_mut_ptr(), &mut length), NxStatus::Ok);
        phrase.zeroize();
        frame.zeroize();
        assert_eq!(nx_session_lock(session), NxStatus::Ok);
        assert_eq!(nx_vault_copy_share_phrase(session, 2, phrase.as_mut_ptr(), &mut length), NxStatus::SessionNotFound);
    }

    #[test]
    fn idle_session_expiry_removes_and_zeroizes_root_and_shares() {
        let (root, shares) = create_share_set(2, 3).unwrap();
        let session = insert_session(root, shares).unwrap();
        {
            let mut registry = sessions().lock().unwrap();
            let entry = registry.get_mut(&session).unwrap();
            entry.last_activity = Instant::now() - SESSION_IDLE_TTL - Duration::from_secs(1);
            purge_expired_sessions_at(&mut registry, Instant::now());
            assert!(!registry.contains_key(&session));
        }
        let mut phrase = [0u8; 327];
        let mut length = phrase.len();
        assert_eq!(
            nx_vault_copy_share_phrase(session, 1, phrase.as_mut_ptr(), &mut length),
            NxStatus::SessionNotFound
        );
        phrase.zeroize();
        assert_eq!(nx_session_dispose(session), NxStatus::SessionNotFound);
    }

    #[test]
    fn native_session_reaper_is_started_once_for_idle_expiry_without_abi_calls() {
        let session = {
            let (root, shares) = create_share_set(2, 2).unwrap();
            insert_session(root, shares).unwrap()
        };
        {
            let mut registry = sessions().lock().unwrap();
            registry.get_mut(&session).unwrap().last_activity =
                Instant::now() - SESSION_IDLE_TTL - Duration::from_secs(1);
        }
        assert_eq!(SESSION_REAPER.get(), Some(&true), "native idle reaper thread must start");
        let deadline = Instant::now() + Duration::from_secs(3);
        loop {
            let present = sessions().lock().unwrap().contains_key(&session);
            if !present { break; }
            assert!(Instant::now() < deadline, "idle session was not reaped without another ABI call");
            thread::sleep(Duration::from_millis(50));
        }
    }

    #[test]
    fn concurrent_phrase_reads_and_dispose_are_serialized() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 3, &mut session), NxStatus::Ok);
        let barrier = Arc::new(Barrier::new(5));
        let mut readers = Vec::new();
        for _ in 0..4 {
            let barrier = Arc::clone(&barrier);
            readers.push(thread::spawn(move || {
                barrier.wait();
                for _ in 0..64 {
                    let mut phrase = [0u8; 327];
                    let mut length = phrase.len();
                    let status = nx_vault_copy_share_phrase(session, 1, phrase.as_mut_ptr(), &mut length);
                    phrase.zeroize();
                    if status == NxStatus::SessionNotFound { break; }
                    assert_eq!(status, NxStatus::Ok);
                    assert_eq!(length, 327);
                }
            }));
        }
        let dispose_barrier = Arc::clone(&barrier);
        let disposer = thread::spawn(move || {
            dispose_barrier.wait();
            nx_session_dispose(session)
        });
        for reader in readers { reader.join().unwrap(); }
        assert!(matches!(disposer.join().unwrap(), NxStatus::Ok | NxStatus::SessionNotFound));
        assert_eq!(nx_session_dispose(session), NxStatus::SessionNotFound);
    }

    #[test]
    fn failed_phrase_recovery_does_not_create_a_session() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 3, &mut session), NxStatus::Ok);
        let mut phrase = [0u8; 327];
        let mut length = phrase.len();
        assert_eq!(nx_vault_copy_share_phrase(session, 1, phrase.as_mut_ptr(), &mut length), NxStatus::Ok);
        let phrase_text = core::str::from_utf8(&phrase).unwrap();
        let mut words: Vec<&str> = phrase_text.split(' ').collect();
        let zero = nxms_dictionary::index_to_word(0).unwrap();
        words[0] = if words[0] == zero { nxms_dictionary::index_to_word(1).unwrap() } else { zero };
        let tampered = words.join(" ");
        let mut restored = 0xfeed_u64;
        assert_eq!(
            nx_vault_restore_original_nxms_v2_phrases(b"NXMS2/novax-nxms2-en-2048-v3".as_ptr(), b"NXMS2/novax-nxms2-en-2048-v3".len(), tampered.as_ptr(), tampered.len(), &mut restored),
            NxStatus::InvalidArgument
        );
        assert_eq!(restored, 0xfeed_u64);
        phrase.zeroize();
        assert_eq!(nx_session_dispose(session), NxStatus::Ok);
    }

    #[test]
    fn native_restore_rejects_malformed_or_insufficient_frames() {
        let mut session = 0u64;
        assert_eq!(nx_vault_restore_original_nxms_v2(core::ptr::null(), 0, &mut session), NxStatus::InvalidArgument);
        let bytes = [0u8; NXMS_V2_FRAME_BYTES];
        assert_eq!(nx_vault_restore_original_nxms_v2(bytes.as_ptr(), bytes.len(), &mut session), NxStatus::InvalidArgument);
    }

    #[test]
    fn share_frame_export_reports_capacity_without_writing_secret() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 2, &mut session), NxStatus::Ok);
        let mut output = [0u8; NXMS_V2_FRAME_BYTES];
        let mut length = 1usize;
        assert_eq!(nx_vault_copy_share_frame(session, 1, output.as_mut_ptr(), &mut length), NxStatus::BufferTooSmall);
        assert_eq!(length, NXMS_V2_FRAME_BYTES);
        assert_eq!(nx_session_dispose(session), NxStatus::Ok);
    }

    #[test]
    fn native_evm_review_abi_returns_rust_parsed_facts_and_vault_sender() {
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 2, &mut session), NxStatus::Ok);
        let mut tx = vec![0x02, 0xea, 0x83, 0xaa, 0x36, 0xa7, 0x80,
            0x84, 0x3b, 0x9a, 0xca, 0x00, 0x84, 0x77, 0x35, 0x94, 0x00,
            0x82, 0x52, 0x08, 0x94];
        tx.extend_from_slice(&[0x11; 20]);
        tx.extend_from_slice(&[0x01, 0x80, 0xc0]);
        let mut review = NxTransactionReview::default();
        assert_eq!(nx_review_evm_eip1559(session, NxChain::Ethereum as u32,
            11_155_111, 0, tx.as_ptr(), tx.len(), &mut review), NxStatus::Ok);
        assert_eq!(review.chain, NxChain::Ethereum as u32);
        assert_eq!(review.network_id, 11_155_111);
        assert_eq!(review.amount_atomic[0], b'1');
        assert_eq!(review.fee_atomic[..14], *b"42000000000000");
        assert_eq!(review.recipient, [0x11; 20]);
        assert!(review.sender_address[0] == b'0');
        assert_ne!(review.review_digest, [0; 32]);
        assert_eq!(nx_review_evm_eip1559(session, NxChain::BnbSmartChain as u32,
            11_155_111, 0, tx.as_ptr(), tx.len(), &mut review), NxStatus::InvalidArgument);
        tx.zeroize();
        assert_eq!(nx_session_dispose(session), NxStatus::Ok);
    }

    #[test]
    fn unknown_chain_ids_are_rejected_and_derivation_signing_stay_closed() {
        for chain in [0, 6, u32::MAX] {
            assert_eq!(NxChain::try_from(chain), Err(NxStatus::InvalidArgument));
            assert_eq!(nx_derive_address(1, chain, 1, 0, core::ptr::null_mut(), core::ptr::null_mut()), NxStatus::InvalidArgument);
            assert_eq!(nx_sign_authorized_transaction(1, chain, 1, core::ptr::null(), 0, core::ptr::null_mut(), core::ptr::null_mut()), NxStatus::InvalidArgument);
        }

        // Exercise the implemented address ABI with valid caller-owned buffers.
        // Never use dangling pointers for a function that may now dereference them.
        let mut session = 0u64;
        assert_eq!(nx_vault_create_shamir_v2(2, 2, &mut session), NxStatus::Ok);
        let mut address = [0u8; 128];
        let mut address_len = address.len();
        assert_eq!(
            nx_derive_address(session, NxChain::Ethereum as u32,
                NX_NETWORK_ETHEREUM_SEPOLIA, 0, address.as_mut_ptr(), &mut address_len),
            NxStatus::Ok
        );
        assert!(address_len > 0 && address_len < address.len());
        address.zeroize();

        // The transaction signer must remain fail-closed until parsing,
        // authorization, signing and verification are implemented end-to-end.
        let payload = [1u8];
        let mut signed = [0u8; 256];
        let mut signed_len = signed.len();
        assert_eq!(
            nx_sign_authorized_transaction(session, NxChain::Ethereum as u32,
                NX_NETWORK_ETHEREUM_SEPOLIA, payload.as_ptr(), payload.len(),
                signed.as_mut_ptr(), &mut signed_len),
            NxStatus::NotImplemented
        );
        signed.zeroize();
        assert_eq!(nx_session_dispose(session), NxStatus::Ok);
    }
}


/// Fuzz-only, side-effect-free NXMS V2 frame parser entry point.
/// This is compiled only by the dedicated cargo-fuzz package.
#[cfg(feature = "fuzzing")]
pub fn fuzz_nxms_v2_frame(input: &[u8]) {
    if input.len() != NXMS_V2_FRAME_BYTES { return; }
    let Ok(bytes) = <&[u8; NXMS_V2_FRAME_BYTES]>::try_from(input) else { return; };
    let _ = NxmsV2ShareFrame::from_bytes(bytes);
}

/// Fuzz-only share-set validator. It creates no Vault session and returns no
/// secret material; any reconstructed root is immediately dropped/zeroized.
#[cfg(feature = "fuzzing")]
pub fn fuzz_nxms_v2_share_records(input: &[u8]) {
    if input.is_empty() || input.len() % NXMS_V2_FRAME_BYTES != 0 ||
        input.len() / NXMS_V2_FRAME_BYTES > 255 { return; }
    let mut shares = Vec::new();
    if shares.try_reserve_exact(input.len() / NXMS_V2_FRAME_BYTES).is_err() { return; }
    for chunk in input.chunks_exact(NXMS_V2_FRAME_BYTES) {
        let Ok(bytes) = <&[u8; NXMS_V2_FRAME_BYTES]>::try_from(chunk) else { return; };
        let Ok(frame) = NxmsV2ShareFrame::from_bytes(bytes) else { return; };
        shares.push(VaultShare::from_frame(&frame));
    }
    let mut refs = Vec::new();
    if refs.try_reserve_exact(shares.len()).is_err() { return; }
    refs.extend(shares.iter());
    let _ = restore_share_set(&refs);
}


/// Fuzz-only 41-index decoder. Input is exactly 82 bytes of big-endian u16
/// word indices; successful decoding is followed by fixed-frame validation.
#[cfg(feature = "fuzzing")]
pub fn fuzz_nxms_v2_words(input: &[u8]) {
    if input.len() != nxms_frame::NXMS_V2_WORD_COUNT * 2 { return; }
    let mut words = [0u16; nxms_frame::NXMS_V2_WORD_COUNT];
    for (index, chunk) in input.chunks_exact(2).enumerate() {
        words[index] = u16::from_be_bytes([chunk[0], chunk[1]]);
    }
    if let Ok(frame) = nxms_frame::decode_41_words(&words) {
        let _ = NxmsV2ShareFrame::from_bytes(&frame);
    }
}
