#![deny(unsafe_op_in_unsafe_fn)]

pub mod nxms_frame;
pub mod shamir;

// Exported C ABI symbols require Rust's explicitly unsafe symbol-name attribute.
// This crate currently contains no unsafe blocks and never dereferences FFI pointers.

// NovaX shared native cryptographic core.
// The Rust Shamir and NXMS frame modules are available to Rust consumers;
// mobile C ABI operations remain fail-closed until opaque sessions and safe
// JNI/Swift integration have been implemented and verified.

pub const ABI_VERSION: u32 = 2;

#[repr(i32)]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum NxStatus {
    Ok = 0,
    InvalidArgument = 1,
    SessionNotFound = 2,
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

#[unsafe(no_mangle)]
pub extern "C" fn nx_core_abi_version() -> u32 {
    ABI_VERSION
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_core_is_available() -> u8 {
    0
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_create_shamir_v2(
    _threshold: u8,
    _total_shares: u8,
    _out_session: *mut u64,
) -> NxStatus {
    if _threshold < 2 || _total_shares < _threshold || _out_session.is_null() {
        return NxStatus::InvalidArgument;
    }
    NxStatus::NotImplemented
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_vault_restore_original_nxms_v2(
    _share_records: *const u8,
    _share_records_len: usize,
    _out_session: *mut u64,
) -> NxStatus {
    if _share_records.is_null() || _share_records_len == 0 || _out_session.is_null() {
        return NxStatus::InvalidArgument;
    }
    NxStatus::NotImplemented
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_derive_address(
    _session: u64,
    chain: u32,
    _network_id: u32,
    _account_index: u32,
    _out_address: *mut u8,
    _inout_address_len: *mut usize,
) -> NxStatus {
    if NxChain::try_from(chain).is_err() || _session == 0 || _network_id == 0 ||
        _out_address.is_null() || _inout_address_len.is_null() {
        return NxStatus::InvalidArgument;
    }
    NxStatus::NotImplemented
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_sign_authorized_transaction(
    _session: u64,
    chain: u32,
    _network_id: u32,
    _unsigned_payload: *const u8,
    _unsigned_payload_len: usize,
    _shield_receipt: *const u8,
    _shield_receipt_len: usize,
    _out_signed_payload: *mut u8,
    _inout_signed_payload_len: *mut usize,
) -> NxStatus {
    if NxChain::try_from(chain).is_err() || _session == 0 || _network_id == 0 ||
        _unsigned_payload.is_null() || _unsigned_payload_len == 0 ||
        _shield_receipt.is_null() || _shield_receipt_len == 0 ||
        _out_signed_payload.is_null() || _inout_signed_payload_len.is_null() {
        return NxStatus::InvalidArgument;
    }
    NxStatus::NotImplemented
}

#[unsafe(no_mangle)]
pub extern "C" fn nx_session_dispose(_session: u64) -> NxStatus {
    if _session == 0 { return NxStatus::InvalidArgument; }
    NxStatus::NotImplemented
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn abi_version_is_stable_and_core_is_fail_closed() {
        assert_eq!(nx_core_abi_version(), 2);
        assert_eq!(nx_core_is_available(), 0);
    }

    #[test]
    fn all_five_chain_ids_are_valid_and_unknown_ids_are_rejected() {
        for chain in 1..=5 {
            assert!(NxChain::try_from(chain).is_ok());
        }
        for chain in [0, 6, u32::MAX] {
            assert_eq!(NxChain::try_from(chain), Err(NxStatus::InvalidArgument));
            assert_eq!(nx_derive_address(1, chain, 1, 0, core::ptr::null_mut(), core::ptr::null_mut()), NxStatus::InvalidArgument);
            assert_eq!(nx_sign_authorized_transaction(1, chain, 1, core::ptr::null(), 0, core::ptr::null(), 0, core::ptr::null_mut(), core::ptr::null_mut()), NxStatus::InvalidArgument);
        }
    }

    #[test]
    fn abi_rejects_invalid_vault_thresholds_and_null_outputs() {
        assert_eq!(nx_vault_create_shamir_v2(1, 3, core::ptr::NonNull::<u64>::dangling().as_ptr()), NxStatus::InvalidArgument);
        assert_eq!(nx_vault_create_shamir_v2(3, 2, core::ptr::NonNull::<u64>::dangling().as_ptr()), NxStatus::InvalidArgument);
        assert_eq!(nx_vault_create_shamir_v2(2, 3, core::ptr::null_mut()), NxStatus::InvalidArgument);
    }

    #[test]
    fn abi_rejects_empty_restore_payloads_and_zero_sessions() {
        assert_eq!(nx_vault_restore_original_nxms_v2(core::ptr::null(), 0, core::ptr::NonNull::<u64>::dangling().as_ptr()), NxStatus::InvalidArgument);
        assert_eq!(nx_vault_restore_original_nxms_v2(core::ptr::NonNull::<u8>::dangling().as_ptr(), 1, core::ptr::null_mut()), NxStatus::InvalidArgument);
        assert_eq!(nx_session_dispose(0), NxStatus::InvalidArgument);
    }

    #[test]
    fn valid_shaped_secret_and_signing_operations_still_fail_closed_until_implemented() {
        let input = core::ptr::NonNull::<u8>::dangling().as_ptr();
        let output = core::ptr::NonNull::<u8>::dangling().as_ptr();
        let session = core::ptr::NonNull::<u64>::dangling().as_ptr();
        let length = core::ptr::NonNull::<usize>::dangling().as_ptr();
        assert_eq!(nx_vault_create_shamir_v2(2, 3, session), NxStatus::NotImplemented);
        assert_eq!(nx_vault_restore_original_nxms_v2(input, 1, session), NxStatus::NotImplemented);
        assert_eq!(nx_derive_address(1, 1, 1, 0, output, length), NxStatus::NotImplemented);
        assert_eq!(nx_sign_authorized_transaction(1, 1, 1, input, 1, input, 1, output, length), NxStatus::NotImplemented);
        assert_eq!(nx_session_dispose(1), NxStatus::NotImplemented);
    }
}
