//! Native-only SLIP-0039 Vault session orchestration.
//!
//! The Master Secret is generated, encrypted, shared, recovered and retained
//! entirely inside Slipcore. This module exposes only an opaque Rust session
//! and one-share-at-a-time phrase output; it never exposes Master Secret bytes.

use getrandom::fill as random_fill;
use zeroize::Zeroizing;

use crate::ems::{
    decrypt_product_master_secret, encrypt_product_master_secret, EmsError,
    EncryptedMasterSecret, MasterSecret,
};
use crate::group::{
    recover_ems, split_ems, GroupConfig, GroupError, ShareMetadata,
};
use crate::share::{Share, ShareError};
use crate::{ShareProfile, ProfileError, MASTER_SECRET_BYTES};

const MAX_RECOVERY_SHARES: usize = 16;

/// Errors returned by the native-only Vault ceremony.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum VaultSessionError {
    /// The requested product share profile is not on NovaX's allowlist.
    UnsupportedProfile,
    /// The selected SLIP-0039 iteration exponent is outside 0..=15.
    InvalidIterationExponent,
    /// The operating system cryptographic random source failed.
    RandomnessFailure,
    /// Recovery was given no shares or more than one standard group can accept.
    InvalidShareCount,
    /// A supplied mnemonic is malformed or has an invalid checksum.
    InvalidShare(ShareError),
    /// The share set does not satisfy its standard Group / Member threshold.
    RecoveryFailed(GroupError),
    /// The requested share index does not exist in this session.
    InvalidShareIndex,
    /// The selected share phrase has already been acknowledged as backed up.
    ShareAlreadyAcknowledged,
    /// The caller's output buffer is too small; the required size is returned.
    BufferTooSmall(usize),
    /// An internal allocation or invariant failed.
    InternalError,
}

impl From<ProfileError> for VaultSessionError {
    fn from(_: ProfileError) -> Self {
        Self::UnsupportedProfile
    }
}

impl From<EmsError> for VaultSessionError {
    fn from(_: EmsError) -> Self {
        Self::InternalError
    }
}

impl From<GroupError> for VaultSessionError {
    fn from(value: GroupError) -> Self {
        Self::RecoveryFailed(value)
    }
}

impl From<ShareError> for VaultSessionError {
    fn from(value: ShareError) -> Self {
        Self::InvalidShare(value)
    }
}

/// A Vault ceremony whose root secret and share values never leave Slipcore.
pub struct VaultSession {
    // Intentionally retained for in-core child-key derivation in a later,
    // reviewed integration. No raw-byte getter is public.
    _master_secret: MasterSecret,
    shares: Vec<Share>,
    acknowledged: Vec<bool>,
}

impl VaultSession {
    /// Generate a fresh 256-bit Master Secret and standard SLIP-0039 shares.
    ///
    /// The iteration exponent is stored in each generated share. NovaX's
    /// initial low-cost creation profile is expected to use exponent 1; all
    /// valid exponents remain supported for recovery.
    pub fn create(
        threshold: u8,
        total_shares: u8,
        iteration_exponent: u8,
    ) -> Result<Self, VaultSessionError> {
        let _profile = ShareProfile::new(threshold, total_shares)
            .ok_or(VaultSessionError::UnsupportedProfile)?;
        if iteration_exponent >= 16 {
            return Err(VaultSessionError::InvalidIterationExponent);
        }

        let mut secret_bytes = Zeroizing::new([0u8; MASTER_SECRET_BYTES]);
        random_fill(secret_bytes.as_mut())
            .map_err(|_| VaultSessionError::RandomnessFailure)?;
        let master_secret = MasterSecret::from_bytes(secret_bytes.to_vec());

        let mut identifier_bytes = Zeroizing::new([0u8; 2]);
        random_fill(identifier_bytes.as_mut())
            .map_err(|_| VaultSessionError::RandomnessFailure)?;
        let identifier = u16::from_be_bytes(*identifier_bytes) & 0x7fff;
        let metadata = ShareMetadata {
            identifier,
            extendable: false,
            iteration_exponent,
        };

        let encrypted: EncryptedMasterSecret = master_secret
            .with_bytes(|bytes| encrypt_product_master_secret(bytes, metadata))?;
        let groups = split_ems(
            1,
            &[GroupConfig {
                member_threshold: threshold,
                member_count: total_shares,
            }],
            metadata,
            encrypted.as_bytes_internal(),
        )?;
        let shares = groups
            .into_iter()
            .next()
            .ok_or(VaultSessionError::InternalError)?;
        if shares.len() != usize::from(total_shares) {
            return Err(VaultSessionError::InternalError);
        }

        Ok(Self {
            _master_secret: master_secret,
            acknowledged: vec![false; shares.len()],
            shares,
        })
    }

    /// Restore a Vault from its original standards-compliant 33-word shares.
    ///
    /// Recovery honors the iteration exponent embedded in the supplied
    /// metadata. No subscription or creation entitlement is consulted.
    pub fn restore(phrases: &[&str]) -> Result<Self, VaultSessionError> {
        if phrases.is_empty() || phrases.len() > MAX_RECOVERY_SHARES {
            return Err(VaultSessionError::InvalidShareCount);
        }
        let mut shares = Vec::new();
        shares
            .try_reserve_exact(phrases.len())
            .map_err(|_| VaultSessionError::InternalError)?;
        for phrase in phrases {
            shares.push(Share::from_mnemonic(phrase)?);
        }

        let encrypted = recover_ems(&shares)?;
        let first = shares.first().ok_or(VaultSessionError::InvalidShareCount)?;
        let metadata = ShareMetadata {
            identifier: first.identifier,
            extendable: first.extendable,
            iteration_exponent: first.iteration_exponent,
        };
        let master_secret = encrypted.with_bytes(|bytes| {
            decrypt_product_master_secret(bytes, metadata)
        })?;

        Ok(Self {
            _master_secret: master_secret,
            acknowledged: vec![true; shares.len()],
            shares,
        })
    }

    /// Number of original shares held by this session.
    pub fn share_count(&self) -> usize {
        self.shares.len()
    }

    /// Write one unacknowledged share phrase into caller-owned native memory.
    ///
    /// The phrase is zeroized before this method returns. A single share is
    /// processed per call; callers must not concatenate multiple share phrases.
    pub fn write_share_phrase(
        &mut self,
        share_index: u8,
        output: &mut [u8],
    ) -> Result<usize, VaultSessionError> {
        let index = usize::from(share_index);
        let acknowledged = self
            .acknowledged
            .get(index)
            .ok_or(VaultSessionError::InvalidShareIndex)?;
        if *acknowledged {
            return Err(VaultSessionError::ShareAlreadyAcknowledged);
        }

        let phrase = Zeroizing::new(self.shares[index].to_mnemonic()?);
        let required = phrase.len();
        if output.len() < required {
            return Err(VaultSessionError::BufferTooSmall(required));
        }
        output[..required].copy_from_slice(phrase.as_bytes());
        Ok(required)
    }

    /// Borrow the 256-bit root only for a synchronous native Rust operation.
    ///
    /// The callback must not retain the reference, copy the secret, or return
    /// secret bytes across JNI/Swift/JavaScript. This method is intended only
    /// for the trusted Rust Vault runtime, such as public-address derivation.
    pub fn with_master_secret<R>(
        &self,
        operation: impl FnOnce(&[u8; MASTER_SECRET_BYTES]) -> R,
    ) -> Result<R, VaultSessionError> {
        self._master_secret.with_bytes(|bytes| {
            let fixed: &[u8; MASTER_SECRET_BYTES] = bytes
                .try_into()
                .map_err(|_| VaultSessionError::InternalError)?;
            Ok(operation(fixed))
        })
    }

    /// Permanently disables phrase re-export for this share in the current session.
    pub fn acknowledge_share_backup(
        &mut self,
        share_index: u8,
    ) -> Result<(), VaultSessionError> {
        let acknowledged = self
            .acknowledged
            .get_mut(usize::from(share_index))
            .ok_or(VaultSessionError::InvalidShareIndex)?;
        *acknowledged = true;
        Ok(())
    }
}
