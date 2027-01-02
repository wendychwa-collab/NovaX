//! SLIP-0039 GF(256) Shamir split and recovery primitives.
//!
//! The implementation follows the reference algorithm: polynomial field
//! arithmetic modulo 0x11b, digest share at x=254, and secret share at x=255.
//! Share bytes are deliberately not exposed through Debug or serialization.

use getrandom::fill as random_fill;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use subtle::ConstantTimeEq;
use zeroize::Zeroize;

type HmacSha256 = Hmac<Sha256>;

const SECRET_INDEX: u8 = 255;
const DIGEST_INDEX: u8 = 254;
const DIGEST_BYTES: usize = 4;
const MAX_SHARES: u8 = 16;
const SECRET_BYTES: usize = 32;

/// A single raw SLIP-0039 polynomial evaluation. Its value is secret material.
pub struct RawShare {
    index: u8,
    value: Vec<u8>,
}

impl RawShare {
    /// Construct a raw share from validated native share metadata.
    pub(crate) fn from_parts(index: u8, value: Vec<u8>) -> Self {
        Self { index, value }
    }

    /// Return the standard Shamir x-coordinate.
    pub fn index(&self) -> u8 {
        self.index
    }

    pub(crate) fn value(&self) -> &[u8] {
        &self.value
    }

    pub(crate) fn into_value(mut self) -> Vec<u8> {
        std::mem::take(&mut self.value)
    }
}

impl Drop for RawShare {
    fn drop(&mut self) {
        self.value.zeroize();
    }
}

/// Recovered secret bytes held only in a zeroize-on-drop native wrapper.
pub struct RecoveredSecret(Vec<u8>);

impl RecoveredSecret {
    /// Borrow recovered EMS only inside another Slipcore module.
    pub(crate) fn with_bytes<R>(&self, operation: impl FnOnce(&[u8]) -> R) -> R {
        operation(&self.0)
    }

    #[cfg(test)]
    pub(crate) fn as_bytes(&self) -> &[u8] {
        &self.0
    }

    pub(crate) fn into_raw_share(mut self, index: u8) -> RawShare {
        RawShare { index, value: std::mem::take(&mut self.0) }
    }

    /// Compare a recovered value with a known-answer test value without exporting it.
    #[cfg(test)]
    pub(crate) fn matches(&self, expected: &[u8]) -> bool {
        bool::from(self.0.as_slice().ct_eq(expected))
    }
}

impl Drop for RecoveredSecret {
    fn drop(&mut self) {
        self.0.zeroize();
    }
}


/// Errors from SLIP-0039's first-level GF(256) Shamir primitive.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ShamirError {
    /// Threshold/count is outside the SLIP-0039 bounds.
    InvalidThreshold,
    /// Secret or share data has an unsupported length.
    InvalidLength,
    /// No shares were supplied.
    EmptyShareSet,
    /// Fewer than the required number of shares were supplied.
    InsufficientShares,
    /// A share coordinate occurs more than once.
    DuplicateIndex,
    /// A coordinate is outside the standard member-share index range 0..16.
    InvalidIndex,
    /// Share values have inconsistent lengths.
    MixedShareLengths,
    /// A reconstructed secret failed the SLIP-0039 digest check.
    DigestMismatch,
    /// The operating system cryptographic random source failed.
    RandomnessFailure,
    /// A memory allocation could not be completed.
    AllocationFailure,
}

/// Split a 256-bit encrypted master secret into standard SLIP-0039 raw shares.
///
/// This is the single-level primitive only. Two-level group/member orchestration
/// is intentionally implemented in the next migration stage.
pub fn split_secret(threshold: u8, share_count: u8, secret: &[u8]) -> Result<Vec<RawShare>, ShamirError> {
    split_secret_with_rng(threshold, share_count, secret, &mut |out| {
        random_fill(out).map_err(|_| ShamirError::RandomnessFailure)
    })
}

pub(crate) fn split_secret_with_rng(
    threshold: u8,
    share_count: u8,
    secret: &[u8],
    fill: &mut impl FnMut(&mut [u8]) -> Result<(), ShamirError>,
) -> Result<Vec<RawShare>, ShamirError> {
    validate_parameters(threshold, share_count, secret)?;
    if threshold == 1 {
        let mut shares = Vec::new();
        shares.try_reserve_exact(share_count as usize).map_err(|_| ShamirError::AllocationFailure)?;
        for index in 0..share_count {
            let mut value = allocate_secret_buffer(secret.len())?;
            value.copy_from_slice(secret);
            shares.push(RawShare { index, value });
        }
        return Ok(shares);
    }

    let random_share_count = (threshold - 2) as usize;
    let mut base = Vec::new();
    base.try_reserve_exact(threshold as usize).map_err(|_| ShamirError::AllocationFailure)?;

    for index in 0..random_share_count {
        let mut value = allocate_secret_buffer(secret.len())?;
        if let Err(error) = fill(&mut value) {
            value.zeroize();
            return Err(error);
        }
        base.push(RawShare { index: index as u8, value });
    }

    let mut random_part = allocate_secret_buffer(secret.len() - DIGEST_BYTES)?;
    if let Err(error) = fill(&mut random_part) {
        random_part.zeroize();
        return Err(error);
    }
    let mut digest = match secret_digest(&random_part, secret) {
        Ok(value) => value,
        Err(error) => {
            random_part.zeroize();
            return Err(error);
        }
    };
    let mut digest_value = match allocate_secret_buffer(secret.len()) {
        Ok(value) => value,
        Err(error) => {
            digest.zeroize();
            return Err(error);
        }
    };
    digest_value[..DIGEST_BYTES].copy_from_slice(&digest);
    digest_value[DIGEST_BYTES..].copy_from_slice(&random_part);
    digest.zeroize();
    random_part.zeroize();
    base.push(RawShare { index: DIGEST_INDEX, value: digest_value });
    let mut secret_value = allocate_secret_buffer(secret.len())?;
    secret_value.copy_from_slice(secret);
    base.push(RawShare { index: SECRET_INDEX, value: secret_value });

    let mut shares = Vec::new();
    shares.try_reserve_exact(share_count as usize).map_err(|_| ShamirError::AllocationFailure)?;
    for index in 0..share_count {
        if (index as usize) < random_share_count {
            let mut value = allocate_secret_buffer(secret.len())?;
            value.copy_from_slice(&base[index as usize].value);
            shares.push(RawShare { index, value });
        } else {
            let value = interpolate(&base, index, secret.len())?;
            shares.push(RawShare { index, value });
        }
    }
    drop(base);
    Ok(shares)
}

/// Recover the secret from any threshold-sized subset of standard raw shares.
///
/// Extra supplied shares are rejected rather than silently ignored. Duplicate
/// coordinates and unequal value lengths always fail closed.
pub fn recover_secret(threshold: u8, shares: &[RawShare]) -> Result<RecoveredSecret, ShamirError> {
    if shares.is_empty() {
        return Err(ShamirError::EmptyShareSet);
    }
    if threshold == 0 || threshold > MAX_SHARES {
        return Err(ShamirError::InvalidThreshold);
    }
    if shares.len() < threshold as usize {
        return Err(ShamirError::InsufficientShares);
    }
    if shares.len() != threshold as usize {
        return Err(ShamirError::InvalidThreshold);
    }
    let length = shares[0].value.len();
    if length != SECRET_BYTES {
        return Err(ShamirError::InvalidLength);
    }
    let mut seen = [false; 256];
    for share in shares {
        if share.index >= MAX_SHARES {
            return Err(ShamirError::InvalidIndex);
        }
        if share.value.len() != length {
            return Err(ShamirError::MixedShareLengths);
        }
        if seen[share.index as usize] {
            return Err(ShamirError::DuplicateIndex);
        }
        seen[share.index as usize] = true;
    }

    if threshold == 1 {
        let mut secret = allocate_secret_buffer(length)?;
        secret.copy_from_slice(&shares[0].value);
        return Ok(RecoveredSecret(secret));
    }

    let mut secret = interpolate(shares, SECRET_INDEX, length)?;
    let mut digest_share = match interpolate(shares, DIGEST_INDEX, length) {
        Ok(value) => value,
        Err(error) => {
            secret.zeroize();
            return Err(error);
        }
    };
    let mut expected = match secret_digest(&digest_share[DIGEST_BYTES..], &secret) {
        Ok(value) => value,
        Err(error) => {
            secret.zeroize();
            digest_share.zeroize();
            return Err(error);
        }
    };
    let valid = bool::from(expected[..].ct_eq(&digest_share[..DIGEST_BYTES]));
    expected.zeroize();
    digest_share.zeroize();
    if !valid {
        secret.zeroize();
        return Err(ShamirError::DigestMismatch);
    }
    Ok(RecoveredSecret(secret))
}

fn validate_parameters(threshold: u8, share_count: u8, secret: &[u8]) -> Result<(), ShamirError> {
    if threshold == 0 || threshold > share_count || share_count > MAX_SHARES {
        return Err(ShamirError::InvalidThreshold);
    }
    if secret.len() != SECRET_BYTES {
        return Err(ShamirError::InvalidLength);
    }
    Ok(())
}

fn allocate_secret_buffer(length: usize) -> Result<Vec<u8>, ShamirError> {
    let mut value = Vec::new();
    value.try_reserve_exact(length).map_err(|_| ShamirError::AllocationFailure)?;
    value.resize(length, 0);
    Ok(value)
}

fn secret_digest(random_part: &[u8], secret: &[u8]) -> Result<[u8; DIGEST_BYTES], ShamirError> {
    let mut mac = HmacSha256::new_from_slice(random_part).map_err(|_| ShamirError::InvalidLength)?;
    mac.update(secret);
    let mut output = mac.finalize().into_bytes();
    let mut digest = [0u8; DIGEST_BYTES];
    digest.copy_from_slice(&output[..DIGEST_BYTES]);
    output.zeroize();
    Ok(digest)
}

fn interpolate(shares: &[RawShare], x: u8, length: usize) -> Result<Vec<u8>, ShamirError> {
    if shares.is_empty() {
        return Err(ShamirError::EmptyShareSet);
    }
    let mut seen = [false; 256];
    for share in shares {
        if share.value.len() != length {
            return Err(ShamirError::MixedShareLengths);
        }
        if seen[share.index as usize] {
            return Err(ShamirError::DuplicateIndex);
        }
        seen[share.index as usize] = true;
    }
    if let Some(exact) = shares.iter().find(|share| share.index == x) {
        let mut output = allocate_secret_buffer(length)?;
        output.copy_from_slice(&exact.value);
        return Ok(output);
    }

    let mut output = allocate_secret_buffer(length)?;
    for (i, share_i) in shares.iter().enumerate() {
        let mut numerator = 1u8;
        let mut denominator = 1u8;
        for (j, share_j) in shares.iter().enumerate() {
            if i != j {
                numerator = gf_mul(numerator, x ^ share_j.index);
                denominator = gf_mul(denominator, share_i.index ^ share_j.index);
            }
        }
        if denominator == 0 {
            output.zeroize();
            return Err(ShamirError::DuplicateIndex);
        }
        let basis = gf_mul(numerator, gf_inv(denominator));
        for (slot, byte) in output.iter_mut().zip(&share_i.value) {
            *slot ^= gf_mul(*byte, basis);
        }
    }
    Ok(output)
}

/// Constant-time-shape multiplication in GF(2^8), reduced by polynomial 0x11b.
fn gf_mul(mut a: u8, mut b: u8) -> u8 {
    let mut product = 0u8;
    for _ in 0..8 {
        product ^= a & 0u8.wrapping_sub(b & 1);
        a = (a << 1) ^ (0x1b & 0u8.wrapping_sub(a >> 7));
        b >>= 1;
    }
    product
}

fn gf_pow(mut base: u8, mut exponent: u8) -> u8 {
    let mut result = 1u8;
    for _ in 0..8 {
        let multiplied = gf_mul(result, base);
        let mask = 0u8.wrapping_sub(exponent & 1);
        result = (result & !mask) | (multiplied & mask);
        base = gf_mul(base, base);
        exponent >>= 1;
    }
    result
}

fn gf_inv(value: u8) -> u8 {
    gf_pow(value, 254)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture_secret() -> [u8; SECRET_BYTES] {
        let mut secret = [0u8; SECRET_BYTES];
        for (i, byte) in secret.iter_mut().enumerate() {
            *byte = (i as u8).wrapping_mul(17).wrapping_add(9);
        }
        secret
    }

    fn deterministic_rng(counter: &mut u8) -> impl FnMut(&mut [u8]) -> Result<(), ShamirError> + '_ {
        move |out| {
            for byte in out {
                *byte = *counter;
                *counter = counter.wrapping_add(1);
            }
            Ok(())
        }
    }

    fn choose_subsets(n: usize, k: usize, start: usize, current: &mut Vec<usize>, output: &mut Vec<Vec<usize>>) {
        if current.len() == k {
            output.push(current.clone());
            return;
        }
        for i in start..n {
            current.push(i);
            choose_subsets(n, k, i + 1, current, output);
            current.pop();
        }
    }

    fn gf_mul_reference(mut a: u16, mut b: u16) -> u8 {
        let mut product = 0u16;
        while b != 0 {
            if b & 1 != 0 {
                product ^= a;
            }
            a <<= 1;
            if a & 0x100 != 0 {
                a ^= 0x11b;
            }
            b >>= 1;
        }
        product as u8
    }

    #[test]
    fn gf256_known_field_identities() {
        assert_eq!(gf_mul(0x57, 0x83), 0xc1);
        for value in 1..=u8::MAX {
            assert_eq!(gf_mul(value, gf_inv(value)), 1);
        }
    }

    #[test]
    fn gf256_all_byte_pairs_match_independent_polynomial_reference() {
        for a in 0u16..=255 {
            for b in 0u16..=255 {
                let actual = gf_mul(a as u8, b as u8);
                assert_eq!(actual, gf_mul_reference(a, b), "GF(256) mismatch for {a:#04x} * {b:#04x}");
                assert_eq!(actual, gf_mul(b as u8, a as u8), "GF(256) multiplication must be commutative");
                if a == 0 || b == 0 {
                    assert_eq!(actual, 0);
                }
                if a == 1 {
                    assert_eq!(actual, b as u8);
                }
                if b == 1 {
                    assert_eq!(actual, a as u8);
                }
            }
        }
    }

    #[test]
    fn threshold_one_repeats_secret_and_recovers_from_one_share() {
        let secret = fixture_secret();
        let mut counter = 1u8;
        let shares = split_secret_with_rng(1, 5, &secret, &mut deterministic_rng(&mut counter)).unwrap();
        assert_eq!(shares.len(), 5);
        for share in &shares {
            assert_eq!(share.value.as_slice(), secret.as_slice());
        }
        let recovered = recover_secret(1, &shares[..1]).unwrap();
        assert!(recovered.matches(&secret));
    }

    #[test]
    fn maximum_sixteen_member_threshold_requires_all_sixteen_shares() {
        let secret = fixture_secret();
        let mut counter = 1u8;
        let shares = split_secret_with_rng(
            16,
            16,
            &secret,
            &mut deterministic_rng(&mut counter),
        )
        .unwrap();
        assert_eq!(shares.len(), 16);
        let recovered = recover_secret(16, &shares).unwrap();
        assert!(recovered.matches(&secret));
        assert_eq!(
            recover_secret(16, &shares[..15]).err(),
            Some(ShamirError::InsufficientShares)
        );
    }


    #[test]
    fn every_threshold_subset_recovers_the_original_256_bit_secret() {
        for (threshold, count) in [(1, 1), (2, 2), (2, 3), (3, 3), (3, 5), (5, 5), (5, 8), (8, 8)] {
            let secret = fixture_secret();
            let mut counter = 1u8;
            let shares = split_secret_with_rng(threshold, count, &secret, &mut deterministic_rng(&mut counter)).unwrap();
            let mut subsets = Vec::new();
            choose_subsets(count as usize, threshold as usize, 0, &mut Vec::new(), &mut subsets);
            for subset in subsets {
                let selected: Vec<RawShare> = subset.iter().map(|&i| RawShare {
                    index: shares[i].index,
                    value: shares[i].value.clone(),
                }).collect();
                let recovered = recover_secret(threshold, &selected).unwrap();
                assert_eq!(recovered.0.as_slice(), secret.as_slice());
            }
        }
    }

    fn decode_hex_fixture(value: &str) -> Vec<u8> {
        let (pairs, remainder) = value.as_bytes().as_chunks::<2>();
        assert!(remainder.is_empty(), "hex fixture must contain complete byte pairs");
        pairs
            .iter()
            .map(|pair| {
                let pair = std::str::from_utf8(pair).unwrap();
                u8::from_str_radix(pair, 16).unwrap()
            })
            .collect()
    }

    #[test]
    fn deterministic_three_of_five_split_matches_reference_algorithm_fixture() {
        let secret = fixture_secret();
        let mut counter = 1u8;
        let shares = split_secret_with_rng(
            3,
            5,
            &secret,
            &mut deterministic_rng(&mut counter),
        ).unwrap();

        // Fixed outputs independently calculated from the pinned Trezor
        // reference algorithm (GF(256), polynomial 0x11b, digest at 254,
        // secret at 255) with deterministic random bytes 0x01..0x3c.
        const EXPECTED: [&str; 5] = [
            "0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20",
            "80624241697a4bacbd8e9fe0f1c2d33425160768794a5bbc8d9eeff0c1d22304",
            "efa547f5529dd3ec216da061ace02d31fcb07d8f420ec3fcb27d2e713ff099e4",
            "6ec506b03ee19f4895e9348d502cf115c8b469f32e528f5826f9da9de33ca5c0",
            "37d0be0aa1bc9f312e0f1058476679edf2d3ccaeb1908f21021f44486b76ddb5",
        ];
        assert_eq!(shares.len(), EXPECTED.len());
        for (share, expected) in shares.iter().zip(EXPECTED) {
            assert_eq!(share.value, decode_hex_fixture(expected));
        }
    }

    #[test]
    fn duplicate_indices_and_mixed_lengths_are_rejected() {
        let secret = fixture_secret();
        let mut counter = 1u8;
        let shares = split_secret_with_rng(2, 3, &secret, &mut deterministic_rng(&mut counter)).unwrap();
        let duplicate = vec![
            RawShare { index: shares[0].index, value: shares[0].value.clone() },
            RawShare { index: shares[0].index, value: shares[1].value.clone() },
        ];
        assert_eq!(recover_secret(2, &duplicate).err().unwrap(), ShamirError::DuplicateIndex);
        let mixed = vec![
            RawShare { index: 0, value: vec![0; 32] },
            RawShare { index: 1, value: vec![0; 31] },
        ];
        assert_eq!(recover_secret(2, &mixed).err().unwrap(), ShamirError::MixedShareLengths);
    }

    #[test]
    fn shares_from_different_backups_fail_digest_validation() {
        let secret_a = fixture_secret();
        let mut secret_b = fixture_secret();
        secret_b[0] ^= 0x55;
        let mut counter_a = 1u8;
        let mut counter_b = 91u8;
        let set_a = split_secret_with_rng(2, 3, &secret_a, &mut deterministic_rng(&mut counter_a)).unwrap();
        let set_b = split_secret_with_rng(2, 3, &secret_b, &mut deterministic_rng(&mut counter_b)).unwrap();
        let mixed = vec![
            RawShare { index: set_a[0].index, value: set_a[0].value.clone() },
            RawShare { index: set_b[1].index, value: set_b[1].value.clone() },
        ];
        assert_eq!(recover_secret(2, &mixed).err().unwrap(), ShamirError::DigestMismatch);
    }

    #[test]
    fn reserved_digest_and_secret_coordinates_are_not_member_indices() {
        let invalid = vec![
            RawShare { index: DIGEST_INDEX, value: vec![0; SECRET_BYTES] },
            RawShare { index: 1, value: vec![0; SECRET_BYTES] },
        ];
        assert_eq!(recover_secret(2, &invalid).err().unwrap(), ShamirError::InvalidIndex);
    }

    #[test]
    fn insufficient_shares_and_invalid_parameters_fail_closed() {
        let secret = fixture_secret();
        let mut counter = 1u8;
        let shares = split_secret_with_rng(3, 5, &secret, &mut deterministic_rng(&mut counter)).unwrap();
        assert_eq!(recover_secret(3, &shares[..2]).err().unwrap(), ShamirError::InsufficientShares);
        assert_eq!(split_secret_with_rng(4, 3, &secret, &mut deterministic_rng(&mut counter)).err().unwrap(), ShamirError::InvalidThreshold);
        assert_eq!(split_secret_with_rng(2, 3, &[0; 31], &mut deterministic_rng(&mut counter)).err().unwrap(), ShamirError::InvalidLength);
    }

    #[test]
    fn corrupted_share_is_rejected_by_digest() {
        let secret = fixture_secret();
        let mut counter = 1u8;
        let shares = split_secret_with_rng(3, 5, &secret, &mut deterministic_rng(&mut counter)).unwrap();
        let mut corrupted = vec![
            RawShare { index: shares[0].index, value: shares[0].value.clone() },
            RawShare { index: shares[1].index, value: shares[1].value.clone() },
            RawShare { index: shares[2].index, value: shares[2].value.clone() },
        ];
        corrupted[0].value[0] ^= 0x80;
        assert_eq!(recover_secret(3, &corrupted).err().unwrap(), ShamirError::DigestMismatch);
    }
}
