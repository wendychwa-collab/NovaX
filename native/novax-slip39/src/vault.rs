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

    /// Return the public SLIP-0039 backup identifier shared by this session's shares.
    pub fn backup_identifier(&self) -> Option<u16> {
        self.shares.first().map(|share| share.identifier)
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


#[cfg(test)]
mod performance_acceptance_tests {
    use super::*;
    use std::time::Instant;
    use zeroize::{Zeroize, Zeroizing};

    fn collect_phrase_buffers(
        vault: &mut VaultSession,
        count: u8,
    ) -> Vec<Zeroizing<Vec<u8>>> {
        let mut output = Zeroizing::new([0u8; 512]);
        let mut phrases = Vec::with_capacity(usize::from(count));
        for index in 0..count {
            let length = vault
                .write_share_phrase(index, output.as_mut_slice())
                .expect("share phrase export");
            let mut phrase = Zeroizing::new(Vec::with_capacity(length));
            phrase.extend_from_slice(&output[..length]);
            output[..length].zeroize();
            vault
                .acknowledge_share_backup(index)
                .expect("backup acknowledgement");
            phrases.push(phrase);
        }
        phrases
    }

    fn phrase_refs(phrases: &[Zeroizing<Vec<u8>>]) -> Vec<&str> {
        phrases
            .iter()
            .map(|phrase| core::str::from_utf8(phrase.as_slice()).expect("UTF-8 phrase"))
            .collect()
    }

    /// Manual host benchmark: low-exponent Vault creation and full share encoding.
    ///
    /// Run with:
    /// cargo test --manifest-path native/novax-slip39/Cargo.toml benchmark_low_exponent_vault_creation_profiles -- --ignored --nocapture
    #[test]
    #[ignore = "manual performance benchmark; also run on minimum-supported Android and iPhone devices"]
    fn benchmark_low_exponent_vault_creation_profiles() {
        for (threshold, total) in [(2u8, 3u8), (8u8, 8u8)] {
            let create_started = Instant::now();
            let mut vault = VaultSession::create(threshold, total, 1)
                .expect("low-exponent Vault creation");
            let create_elapsed = create_started.elapsed();

            let encode_started = Instant::now();
            let phrases = collect_phrase_buffers(&mut vault, total);
            let encode_elapsed = encode_started.elapsed();
            assert_eq!(phrases.len(), usize::from(total));

            println!(
                "slipcore_perf kind=create exponent=1 profile={threshold}/{total} create_ms={} phrase_encode_ms={}",
                create_elapsed.as_millis(),
                encode_elapsed.as_millis()
            );
        }
    }

    /// Manual high-exponent round trip: create original shares, restore and decrypt.
    ///
    /// Exponent 15 represents 327,680,000 total PBKDF2 iterations and can take
    /// a long time on mobile hardware. This test is intentionally ignored and
    /// must be run only with a deliberate device/thermal test window.
    ///
    /// Run with:
    /// cargo test --manifest-path native/novax-slip39/Cargo.toml stress_high_exponent_vault_recovery -- --ignored --nocapture
    #[test]
    #[ignore = "manual high-cost stress test; exponent 15 may run for an extended period"]
    fn stress_high_exponent_vault_recovery() {
        for exponent in [10u8, 15u8] {
            let create_started = Instant::now();
            let mut original = VaultSession::create(2, 3, exponent)
                .expect("high-exponent source Vault creation");
            let create_elapsed = create_started.elapsed();

            let phrases = collect_phrase_buffers(&mut original, 2);
            let refs = phrase_refs(&phrases);

            let restore_started = Instant::now();
            let restored = VaultSession::restore(&refs)
                .expect("restore original high-exponent shares");
            let restore_elapsed = restore_started.elapsed();

            let same_root = original
                .with_master_secret(|original_root| {
                    restored.with_master_secret(|restored_root| original_root == restored_root)
                })
                .expect("read source root")
                .expect("read restored root");
            assert!(same_root, "restored root must match the original root");

            println!(
                "slipcore_perf kind=restore exponent={exponent} profile=2/3 create_ms={} restore_ms={} root_match=true",
                create_elapsed.as_millis(),
                restore_elapsed.as_millis()
            );
        }
    }
}
