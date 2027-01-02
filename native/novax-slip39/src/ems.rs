//! Normative SLIP-0039 Encrypted Master Secret (EMS) cipher.
//!
//! Implements the four-round Feistel construction from SLIP-0039 using
//! PBKDF2-HMAC-SHA256. The product entry points always use the standard empty
//! passphrase; the passphrase-parameterized primitive remains private and is
//! used only by in-module conformance tests.
use pbkdf2::pbkdf2_hmac;
use sha2::Sha256;
use zeroize::{Zeroize, Zeroizing};

use crate::share::ShareMetadata;

const ROUND_COUNT: u8 = 4;
const BASE_ITERATION_COUNT: u32 = 10_000;
const MIN_SECRET_BYTES: usize = 16;

/// EMS cipher input or metadata is outside the supported SLIP-0039 range.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum EmsError {
    /// Master Secret must be at least 128 bits and have an even byte length.
    InvalidSecretLength,
    /// Encrypted Master Secret must have an even byte length.
    InvalidEmsLength,
    /// Identifier is not a standard 15-bit value.
    InvalidIdentifier,
    /// Iteration exponent is not a standard four-bit value.
    InvalidIterationExponent,
    /// Passphrase contains bytes outside printable ASCII (32..=126).
    InvalidPassphrase,
}

/// Encrypted Master Secret; bytes are erased when this value is dropped.
pub struct EncryptedMasterSecret(Vec<u8>);

impl EncryptedMasterSecret {
    /// Borrow encrypted bytes only inside the native Slipcore crate.
    pub(crate) fn as_bytes_internal(&self) -> &[u8] {
        &self.0
    }

    /// Borrow ciphertext for native SLIP-0039 share splitting in tests.
    #[cfg(test)]
    pub(crate) fn as_bytes(&self) -> &[u8] {
        &self.0
    }

    /// Compare against a known-answer test value without exposing Debug output.
    #[cfg(test)]
    fn matches(&self, expected: &[u8]) -> bool {
        use subtle::ConstantTimeEq;
        bool::from(self.0.as_slice().ct_eq(expected))
    }
}

impl Drop for EncryptedMasterSecret {
    fn drop(&mut self) {
        self.0.zeroize();
    }
}

/// Decrypted Master Secret; bytes are erased when this value is dropped.
pub struct MasterSecret(Vec<u8>);

impl MasterSecret {
    /// Construct a native-only secret owner from fresh random bytes.
    pub(crate) fn from_bytes(bytes: Vec<u8>) -> Self {
        Self(bytes)
    }

    /// Borrow root bytes only inside another Slipcore module.
    pub(crate) fn with_bytes<R>(&self, operation: impl FnOnce(&[u8]) -> R) -> R {
        operation(&self.0)
    }

    /// Compare against a known-answer test value without exposing Debug output.
    #[cfg(test)]
    fn matches(&self, expected: &[u8]) -> bool {
        use subtle::ConstantTimeEq;
        bool::from(self.0.as_slice().ct_eq(expected))
    }
}

impl Drop for MasterSecret {
    fn drop(&mut self) {
        self.0.zeroize();
    }
}

/// Encrypt a 256-bit Master Secret using NovaX's fixed empty-Passphrase profile.
///
/// This still executes the complete normative SLIP-0039 EMS cipher.
pub fn encrypt_product_master_secret(
    master_secret: &[u8],
    metadata: ShareMetadata,
) -> Result<EncryptedMasterSecret, EmsError> {
    encrypt_with_passphrase(master_secret, b"", metadata)
}

/// Decrypt a 256-bit EMS using NovaX's fixed empty-Passphrase profile.
pub fn decrypt_product_master_secret(
    encrypted_master_secret: &[u8],
    metadata: ShareMetadata,
) -> Result<MasterSecret, EmsError> {
    decrypt_with_passphrase(encrypted_master_secret, b"", metadata)
}

fn validate(
    length: usize,
    identifier: u16,
    iteration_exponent: u8,
    passphrase: &[u8],
) -> Result<(), EmsError> {
    if length < MIN_SECRET_BYTES || length % 2 != 0 {
        return Err(EmsError::InvalidSecretLength);
    }
    if identifier >= (1 << 15) {
        return Err(EmsError::InvalidIdentifier);
    }
    if iteration_exponent >= 16 {
        return Err(EmsError::InvalidIterationExponent);
    }
    if !passphrase.iter().all(|byte| (32..=126).contains(byte)) {
        return Err(EmsError::InvalidPassphrase);
    }
    Ok(())
}

fn salt_prefix(metadata: ShareMetadata) -> Result<Vec<u8>, EmsError> {
    if metadata.identifier >= (1 << 15) {
        return Err(EmsError::InvalidIdentifier);
    }
    if metadata.iteration_exponent >= 16 {
        return Err(EmsError::InvalidIterationExponent);
    }
    if metadata.extendable {
        Ok(Vec::new())
    } else {
        let mut salt = Vec::with_capacity(8);
        salt.extend_from_slice(b"shamir");
        salt.extend_from_slice(&metadata.identifier.to_be_bytes());
        Ok(salt)
    }
}

fn round_function(
    round: u8,
    passphrase: &[u8],
    iteration_exponent: u8,
    salt_prefix: &[u8],
    right: &[u8],
) -> Result<Zeroizing<Vec<u8>>, EmsError> {
    // Wrap secret-bearing intermediates immediately so early returns and
    // unwinding also erase their allocations.
    let mut password = Zeroizing::new(Vec::with_capacity(1 + passphrase.len()));
    password.push(round);
    password.extend_from_slice(passphrase);

    let mut salt = Zeroizing::new(Vec::with_capacity(salt_prefix.len() + right.len()));
    salt.extend_from_slice(salt_prefix);
    salt.extend_from_slice(right);

    let iterations = BASE_ITERATION_COUNT
        .checked_shl(u32::from(iteration_exponent))
        .ok_or(EmsError::InvalidIterationExponent)?
        / u32::from(ROUND_COUNT);

    let mut output = Zeroizing::new(vec![0u8; right.len()]);
    pbkdf2_hmac::<Sha256>(&password, &salt, iterations, output.as_mut_slice());

    Ok(output)
}

fn xor_into(left: &mut [u8], right: &[u8]) {
    for (a, b) in left.iter_mut().zip(right) {
        *a ^= *b;
    }
}

fn encrypt_with_passphrase(
    master_secret: &[u8],
    passphrase: &[u8],
    metadata: ShareMetadata,
) -> Result<EncryptedMasterSecret, EmsError> {
    validate(master_secret.len(), metadata.identifier, metadata.iteration_exponent, passphrase)?;
    let prefix = salt_prefix(metadata)?;
    let half = master_secret.len() / 2;
    let mut left = Zeroizing::new(master_secret[..half].to_vec());
    let mut right = Zeroizing::new(master_secret[half..].to_vec());

    for round in 0..ROUND_COUNT {
        let mut f = round_function(round, passphrase, metadata.iteration_exponent, &prefix, &right)?;
        xor_into(&mut left, &f);
        f.zeroize();
        core::mem::swap(&mut left, &mut right);
    }

    let mut ciphertext = Zeroizing::new(Vec::with_capacity(master_secret.len()));
    ciphertext.extend_from_slice(&right);
    ciphertext.extend_from_slice(&left);
    left.zeroize();
    right.zeroize();
    Ok(EncryptedMasterSecret(core::mem::take(&mut *ciphertext)))
}

fn decrypt_with_passphrase(
    encrypted_master_secret: &[u8],
    passphrase: &[u8],
    metadata: ShareMetadata,
) -> Result<MasterSecret, EmsError> {
    if encrypted_master_secret.len() < MIN_SECRET_BYTES || encrypted_master_secret.len() % 2 != 0 {
        return Err(EmsError::InvalidEmsLength);
    }
    validate(encrypted_master_secret.len(), metadata.identifier, metadata.iteration_exponent, passphrase)?;
    let prefix = salt_prefix(metadata)?;
    let half = encrypted_master_secret.len() / 2;
    let mut left = Zeroizing::new(encrypted_master_secret[..half].to_vec());
    let mut right = Zeroizing::new(encrypted_master_secret[half..].to_vec());

    for round in (0..ROUND_COUNT).rev() {
        let mut f = round_function(round, passphrase, metadata.iteration_exponent, &prefix, &right)?;
        xor_into(&mut left, &f);
        f.zeroize();
        core::mem::swap(&mut left, &mut right);
    }

    let mut plaintext = Zeroizing::new(Vec::with_capacity(encrypted_master_secret.len()));
    plaintext.extend_from_slice(&right);
    plaintext.extend_from_slice(&left);
    left.zeroize();
    right.zeroize();
    Ok(MasterSecret(core::mem::take(&mut *plaintext)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::share::Share;

    const VECTOR_20_MNEMONIC: &str = "theory painting academic academic armed sweater year military elder discuss acne wildlife boring employer fused large satoshi bundle carbon diagnose anatomy hamster leaves tracks paces beyond phantom capital marvel lips brave detect luck";
    const VECTOR_20_MASTER_SECRET: [u8; 32] = [
        0x98, 0x9b, 0xaf, 0x9d, 0xca, 0xad, 0x5b, 0x10,
        0xca, 0x33, 0xdf, 0xd8, 0xcc, 0x75, 0xe4, 0x24,
        0x77, 0x02, 0x5d, 0xce, 0x88, 0xae, 0x83, 0xe7,
        0x5a, 0x23, 0x00, 0x86, 0xa0, 0xe0, 0x0e, 0x92,
    ];

    #[test]
    fn official_trezor_vector_20_decrypts_with_test_passphrase() {
        let share = Share::from_mnemonic(VECTOR_20_MNEMONIC).unwrap();
        let metadata = ShareMetadata {
            identifier: share.identifier,
            extendable: share.extendable,
            iteration_exponent: share.iteration_exponent,
        };
        let decrypted = decrypt_with_passphrase(share.value(), b"TREZOR", metadata).unwrap();
        assert!(decrypted.matches(&VECTOR_20_MASTER_SECRET));
    }

    #[test]
    fn official_trezor_vector_20_encrypts_to_exact_share_ciphertext() {
        let share = Share::from_mnemonic(VECTOR_20_MNEMONIC).unwrap();
        let metadata = ShareMetadata {
            identifier: share.identifier,
            extendable: share.extendable,
            iteration_exponent: share.iteration_exponent,
        };
        let encrypted = encrypt_with_passphrase(&VECTOR_20_MASTER_SECRET, b"TREZOR", metadata).unwrap();
        assert!(encrypted.matches(share.value()));
    }

    #[test]
    fn product_empty_passphrase_still_runs_full_cipher() {
        let metadata = ShareMetadata { identifier: 0x1234, extendable: false, iteration_exponent: 0 };
        let encrypted = encrypt_product_master_secret(&VECTOR_20_MASTER_SECRET, metadata).unwrap();
        let decrypted = decrypt_product_master_secret(encrypted.as_bytes(), metadata).unwrap();
        assert!(decrypted.matches(&VECTOR_20_MASTER_SECRET));
    }

    #[test]
    fn extendable_profile_uses_empty_salt_prefix() {
        let metadata = ShareMetadata { identifier: 0x1234, extendable: true, iteration_exponent: 0 };
        let encrypted = encrypt_with_passphrase(&VECTOR_20_MASTER_SECRET, b"TREZOR", metadata).unwrap();
        let decrypted = decrypt_with_passphrase(encrypted.as_bytes(), b"TREZOR", metadata).unwrap();
        assert!(decrypted.matches(&VECTOR_20_MASTER_SECRET));
    }

    #[test]
    fn invalid_passphrase_and_metadata_are_rejected() {
        let invalid = ShareMetadata { identifier: 0x8000, extendable: false, iteration_exponent: 0 };
        assert_eq!(encrypt_with_passphrase(&VECTOR_20_MASTER_SECRET, b"TREZOR", invalid).err(), Some(EmsError::InvalidIdentifier));
        let metadata = ShareMetadata { identifier: 0x1234, extendable: false, iteration_exponent: 0 };
        assert_eq!(encrypt_with_passphrase(&VECTOR_20_MASTER_SECRET, b"bad\nphrase", metadata).err(), Some(EmsError::InvalidPassphrase));
    }
    fn decode_hex(input: &str) -> Vec<u8> {
        let (pairs, remainder) = input.as_bytes().as_chunks::<2>();
        assert!(remainder.is_empty(), "odd-length hex in pinned official vector");
        pairs.iter().map(|pair| {
            let digit = |byte: u8| match byte {
                b'0'..=b'9' => byte - b'0',
                b'a'..=b'f' => byte - b'a' + 10,
                b'A'..=b'F' => byte - b'A' + 10,
                _ => panic!("invalid hex in pinned official vector"),
            };
            (digit(pair[0]) << 4) | digit(pair[1])
        }).collect()
    }

    #[test]
    fn all_pinned_official_256_bit_vectors_pass_or_reject_as_expected() {
        let vectors: serde_json::Value =
            serde_json::from_str(include_str!("../testdata/trezor-vectors.json")).unwrap();
        let cases = vectors.as_array().unwrap();
        let mut applicable = 0usize;
        let mut valid = 0usize;
        let mut invalid = 0usize;

        for case in cases {
            let name = case[0].as_str().unwrap();
            let mnemonics: Vec<&str> = case[1].as_array().unwrap()
                .iter().map(|value| value.as_str().unwrap()).collect();
            if mnemonics.first().map(|phrase| phrase.split_whitespace().count()) != Some(33) {
                continue;
            }
            applicable += 1;
            let expected_hex = case[2].as_str().unwrap();
            if expected_hex.is_empty() {
                let result = crate::group::recover_ems_from_mnemonics(&mnemonics);
                assert!(result.is_err(), "official invalid vector unexpectedly accepted: {name}");
                invalid += 1;
            } else {
                let recovered_ems = crate::group::recover_ems_from_mnemonics(&mnemonics)
                    .unwrap_or_else(|error| panic!("official valid vector rejected ({name}): {error:?}"));
                let first = Share::from_mnemonic(mnemonics[0]).unwrap();
                let metadata = ShareMetadata {
                    identifier: first.identifier,
                    extendable: first.extendable,
                    iteration_exponent: first.iteration_exponent,
                };
                let decrypted = decrypt_with_passphrase(recovered_ems.as_bytes(), b"TREZOR", metadata)
                    .unwrap_or_else(|error| panic!("official EMS decrypt failed ({name}): {error:?}"));
                let expected = decode_hex(expected_hex);
                assert!(decrypted.matches(&expected), "official master-secret mismatch: {name}");
                let reencrypted = encrypt_with_passphrase(&expected, b"TREZOR", metadata)
                    .unwrap_or_else(|error| panic!("official EMS encrypt failed ({name}): {error:?}"));
                assert!(
                    reencrypted.matches(recovered_ems.as_bytes()),
                    "official EMS ciphertext mismatch: {name}"
                );
                valid += 1;
            }
        }

        assert_eq!(applicable, 13, "unexpected pinned 256-bit vector count");
        assert_eq!(valid, 7, "unexpected valid 256-bit vector count");
        assert_eq!(invalid, 6, "unexpected invalid 256-bit vector count");
    }

    #[test]
    fn product_empty_passphrase_matches_independent_reference_known_answer() {
        // Independent expected ciphertext calculated with Python hashlib.pbkdf2_hmac
        // using the normative SLIP-0039 round function and this official vector's
        // Master Secret / metadata. This prevents a self-generated round-trip
        // from being the only evidence for NovaX's fixed-empty-passphrase mode.
        let metadata = ShareMetadata {
            identifier: 29172,
            extendable: false,
            iteration_exponent: 0,
        };
        const EXPECTED_CIPHERTEXT: [u8; 32] = [
            0x8e, 0xf2, 0x84, 0xe6, 0x40, 0xa4, 0x2c, 0xca,
            0x81, 0x56, 0xe1, 0x7c, 0x3f, 0x6f, 0xc5, 0x35,
            0xcb, 0x2f, 0x73, 0x0f, 0x07, 0xd8, 0x5a, 0xd6,
            0xe7, 0x74, 0x83, 0xcf, 0x70, 0x1b, 0xa7, 0x83,
        ];
        let encrypted = encrypt_product_master_secret(&VECTOR_20_MASTER_SECRET, metadata).unwrap();
        assert!(encrypted.matches(&EXPECTED_CIPHERTEXT));
        let decrypted = decrypt_product_master_secret(encrypted.as_bytes(), metadata).unwrap();
        assert!(decrypted.matches(&VECTOR_20_MASTER_SECRET));
    }

    #[test]
    #[ignore = "manual performance gate; run on host and target phones with the same test vectors"]
    fn benchmark_low_exponent_vault_creation_profiles() {
        use crate::group::{split_ems, GroupConfig};
        use std::time::Instant;

        let secret = VECTOR_20_MASTER_SECRET;
        for (threshold, count) in [(2u8, 3u8), (8u8, 8u8)] {
            let metadata = ShareMetadata {
                identifier: 0x1234,
                extendable: false,
                iteration_exponent: 1,
            };
            let started = Instant::now();
            let encrypted = encrypt_product_master_secret(&secret, metadata).unwrap();
            let groups = split_ems(
                1,
                &[GroupConfig { member_threshold: threshold, member_count: count }],
                metadata,
                encrypted.as_bytes(),
            ).unwrap();
            let phrases: Vec<String> = groups.into_iter().flatten()
                .map(|share| share.to_mnemonic().unwrap())
                .collect();
            assert_eq!(phrases.len(), usize::from(count));
            println!(
                "SLIP39 create profile {threshold}/{count}, exponent=1: {:?}",
                started.elapsed()
            );
        }
    }

    #[test]
    #[ignore = "manual high-exponent stress gate; can take substantial time on phones"]
    fn stress_high_exponent_vault_recovery() {
        use crate::group::{recover_ems_from_mnemonics, split_ems, GroupConfig};
        use std::time::Instant;

        let secret = VECTOR_20_MASTER_SECRET;
        for exponent in [10u8, 15u8] {
            let metadata = ShareMetadata {
                identifier: 0x2345,
                extendable: false,
                iteration_exponent: exponent,
            };
            let started = Instant::now();
            let encrypted = encrypt_product_master_secret(&secret, metadata).unwrap();
            let groups = split_ems(
                1,
                &[GroupConfig { member_threshold: 2, member_count: 3 }],
                metadata,
                encrypted.as_bytes(),
            ).unwrap();
            let phrases: Vec<String> = groups.into_iter().flatten()
                .map(|share| share.to_mnemonic().unwrap())
                .collect();
            let selected: Vec<&str> = phrases.iter().take(2).map(String::as_str).collect();
            let recovered_ems = recover_ems_from_mnemonics(&selected).unwrap();
            let recovered = decrypt_product_master_secret(recovered_ems.as_bytes(), metadata).unwrap();
            assert!(recovered.matches(&secret));
            println!(
                "SLIP39 restore threshold 2/3, exponent={exponent}: {:?}",
                started.elapsed()
            );
        }
    }

}
