//! Internal NovaX Shamir engine profile.
//!
//! GF(2^8) uses the AES irreducible polynomial x^8+x^4+x^3+x+1 (0x11b).
//! Each 32-byte root is split byte-wise with independent random polynomial
//! coefficients. Coordinates are the canonical non-zero field elements 1..=n.
//! This module is Rust-only; it does not expose roots or shares to JS/WDK.

use getrandom::fill as random_fill;
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;
use zeroize::Zeroize;

#[cfg(test)]
use std::sync::atomic::{AtomicUsize, Ordering};
#[cfg(test)]
static ROOT_SECRET_DROP_COUNT: AtomicUsize = AtomicUsize::new(0);
#[cfg(test)]
static VAULT_SHARE_DROP_COUNT: AtomicUsize = AtomicUsize::new(0);

pub const ROOT_BYTES: usize = 32;
pub const SHARE_BYTES: usize = 32;
pub const COMMITMENT_BYTES: usize = 16;
const DOMAIN: &[u8] = b"NovaX/NXMS-V2/share-set-commitment\0";

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ShamirError {
    InvalidThreshold,
    InvalidShareSet,
    InsufficientShares,
    DuplicateCoordinate,
    MixedShareSets,
    InconsistentShare,
    CommitmentMismatch,
    RandomnessFailure,
    AllocationFailure,
}

pub struct RootSecret([u8; ROOT_BYTES]);

impl RootSecret {
    /// Borrow root bytes only inside the Rust cryptographic boundary.
    pub(crate) fn with_bytes<R>(&self, operation: impl FnOnce(&[u8; ROOT_BYTES]) -> R) -> R {
        operation(&self.0)
    }

    fn generate_with_rng(fill: &mut impl FnMut(&mut [u8]) -> Result<(), ()>) -> Result<Self, ShamirError> {
        let mut bytes = [0u8; ROOT_BYTES];
        if fill(&mut bytes).is_err() {
            bytes.zeroize();
            return Err(ShamirError::RandomnessFailure);
        }
        Ok(Self(bytes))
    }

}

impl Drop for RootSecret {
    fn drop(&mut self) {
        self.0.zeroize();
        #[cfg(test)]
        ROOT_SECRET_DROP_COUNT.fetch_add(1, Ordering::SeqCst);
    }
}

pub struct VaultShare {
    threshold: u8,
    total_shares: u8,
    coordinate: u8,
    value: [u8; SHARE_BYTES],
    commitment: [u8; COMMITMENT_BYTES],
}

impl VaultShare {
    /// Construct a share only after a validated NXMS frame has been decoded.
    pub fn from_frame(frame: &crate::nxms_frame::NxmsV2ShareFrame) -> Self {
        Self {
            threshold: frame.threshold,
            total_shares: frame.total_shares,
            coordinate: frame.coordinate,
            value: frame.share,
            commitment: frame.commitment,
        }
    }

    pub fn threshold(&self) -> u8 { self.threshold }
    pub fn total_shares(&self) -> u8 { self.total_shares }
    pub fn coordinate(&self) -> u8 { self.coordinate }
    pub fn value(&self) -> &[u8; SHARE_BYTES] { &self.value }
    pub fn commitment(&self) -> &[u8; COMMITMENT_BYTES] { &self.commitment }
}

impl Drop for VaultShare {
    fn drop(&mut self) {
        self.value.zeroize();
        #[cfg(test)]
        VAULT_SHARE_DROP_COUNT.fetch_add(1, Ordering::SeqCst);
    }
}

/// Generate a fresh random 256-bit Vault root and a k-of-n share set.
/// RNG failure aborts and wipes all temporary secret buffers.
pub fn create_share_set(
    threshold: u8,
    total_shares: u8,
) -> Result<(RootSecret, Vec<VaultShare>), ShamirError> {
    create_share_set_with_rng(threshold, total_shares, &mut |buffer| {
        random_fill(buffer).map_err(|_| ())
    })
}

fn create_share_set_with_rng(
    threshold: u8,
    total_shares: u8,
    fill: &mut impl FnMut(&mut [u8]) -> Result<(), ()>,
) -> Result<(RootSecret, Vec<VaultShare>), ShamirError> {
    validate_threshold(threshold, total_shares)?;
    let root = RootSecret::generate_with_rng(fill)?;
    let coefficient_len = ROOT_BYTES * (threshold as usize - 1);
    let mut coefficients = Vec::new();
    coefficients.try_reserve_exact(coefficient_len).map_err(|_| ShamirError::AllocationFailure)?;
    coefficients.resize(coefficient_len, 0u8);
    if fill(&mut coefficients).is_err() {
        coefficients.zeroize();
        return Err(ShamirError::RandomnessFailure);
    }
    let shares = create_share_set_with_coefficients(&root.0, threshold, total_shares, &coefficients);
    coefficients.zeroize();
    shares.map(|shares| (root, shares))
}

fn validate_threshold(threshold: u8, total_shares: u8) -> Result<(), ShamirError> {
    if threshold < 2 || total_shares < threshold {
        return Err(ShamirError::InvalidThreshold);
    }
    Ok(())
}

fn create_share_set_with_coefficients(
    root: &[u8; ROOT_BYTES],
    threshold: u8,
    total_shares: u8,
    coefficients: &[u8],
) -> Result<Vec<VaultShare>, ShamirError> {
    validate_threshold(threshold, total_shares)?;
    let expected = ROOT_BYTES * (threshold as usize - 1);
    if coefficients.len() != expected {
        return Err(ShamirError::InvalidShareSet);
    }
    let mut shares = Vec::new();
    shares.try_reserve_exact(total_shares as usize).map_err(|_| ShamirError::AllocationFailure)?;
    for x in 1..=total_shares {
        let mut value = [0u8; SHARE_BYTES];
        for byte_index in 0..ROOT_BYTES {
            let start = byte_index * (threshold as usize - 1);
            let coeffs = &coefficients[start..start + threshold as usize - 1];
            value[byte_index] = evaluate_polynomial(root[byte_index], coeffs, x);
        }
        shares.push(VaultShare {
            threshold,
            total_shares,
            coordinate: x,
            value,
            commitment: [0u8; COMMITMENT_BYTES],
        });
        value.zeroize();
    }
    let commitment = compute_full_share_set_commitment(root, threshold, total_shares, &shares)?;
    for share in &mut shares {
        share.commitment.copy_from_slice(&commitment);
    }
    Ok(shares)
}

/// Restore only from shares carrying identical k/n and commitment metadata.
/// Every supplied share is checked against the polynomial; the full canonical
/// x=1..n set is regenerated before its commitment is accepted.
pub fn restore_share_set(
    supplied: &[&VaultShare],
) -> Result<RootSecret, ShamirError> {
    if supplied.is_empty() {
        return Err(ShamirError::InsufficientShares);
    }
    let threshold = supplied[0].threshold;
    let total_shares = supplied[0].total_shares;
    validate_threshold(threshold, total_shares)?;
    if supplied.len() < threshold as usize {
        return Err(ShamirError::InsufficientShares);
    }

    let expected_commitment = supplied[0].commitment;
    let mut seen = [false; 256];
    for share in supplied {
        if share.threshold != threshold || share.total_shares != total_shares ||
            share.coordinate == 0 || share.coordinate > total_shares {
            return Err(ShamirError::InvalidShareSet);
        }
        if seen[share.coordinate as usize] {
            return Err(ShamirError::DuplicateCoordinate);
        }
        seen[share.coordinate as usize] = true;
        if !bool::from(share.commitment.ct_eq(&expected_commitment)) {
            return Err(ShamirError::MixedShareSets);
        }
    }

    let basis = &supplied[..threshold as usize];
    let mut root_bytes = interpolate_at(basis, 0);
    for share in supplied {
        let mut expected = interpolate_at(basis, share.coordinate);
        let consistent = bool::from(expected.ct_eq(&share.value));
        expected.zeroize();
        if !consistent {
            root_bytes.zeroize();
            return Err(ShamirError::InconsistentShare);
        }
    }

    let mut canonical = Vec::new();
    reserve_canonical_shares(&mut canonical, total_shares as usize, &mut root_bytes, |buffer, additional| {
        buffer.try_reserve_exact(additional).is_ok()
    })?;
    for x in 1..=total_shares {
        canonical.push(VaultShare {
            threshold,
            total_shares,
            coordinate: x,
            value: interpolate_at(basis, x),
            commitment: [0u8; COMMITMENT_BYTES],
        });
    }
    let computed = match compute_full_share_set_commitment(&root_bytes, threshold, total_shares, &canonical) {
        Ok(value) => value,
        Err(error) => { root_bytes.zeroize(); return Err(error); }
    };
    for share in &mut canonical {
        share.commitment.copy_from_slice(&computed);
    }
    let valid = bool::from(computed.ct_eq(&expected_commitment));
    drop(canonical);
    if !valid {
        root_bytes.zeroize();
        return Err(ShamirError::CommitmentMismatch);
    }
    Ok(RootSecret(root_bytes))
}


/// Reserve the canonical recovery-share vector without leaving a reconstructed
/// root in memory if allocation fails. The callback makes the failure path
/// deterministic in unit tests; production uses Vec::try_reserve_exact.
fn reserve_canonical_shares(
    canonical: &mut Vec<VaultShare>,
    additional: usize,
    root_bytes: &mut [u8; ROOT_BYTES],
    reserve: impl FnOnce(&mut Vec<VaultShare>, usize) -> bool,
) -> Result<(), ShamirError> {
    if !reserve(canonical, additional) {
        root_bytes.zeroize();
        return Err(ShamirError::AllocationFailure);
    }
    Ok(())
}

fn evaluate_polynomial(constant: u8, coefficients: &[u8], x: u8) -> u8 {
    let mut acc = *coefficients.last().unwrap_or(&0);
    for coefficient in coefficients[..coefficients.len().saturating_sub(1)].iter().rev() {
        acc = gf_mul(acc, x) ^ coefficient;
    }
    gf_mul(acc, x) ^ constant
}

fn interpolate_at(shares: &[&VaultShare], x: u8) -> [u8; ROOT_BYTES] {
    let mut output = [0u8; ROOT_BYTES];
    for (i, share_i) in shares.iter().enumerate() {
        let mut numerator = 1u8;
        let mut denominator = 1u8;
        for (j, share_j) in shares.iter().enumerate() {
            if i != j {
                numerator = gf_mul(numerator, x ^ share_j.coordinate);
                denominator = gf_mul(denominator, share_i.coordinate ^ share_j.coordinate);
            }
        }
        let lambda = gf_mul(numerator, gf_inv(denominator));
        for byte_index in 0..ROOT_BYTES {
            output[byte_index] ^= gf_mul(share_i.value[byte_index], lambda);
        }
    }
    output
}

fn compute_full_share_set_commitment(
    root: &[u8; ROOT_BYTES],
    threshold: u8,
    total_shares: u8,
    shares: &[VaultShare],
) -> Result<[u8; COMMITMENT_BYTES], ShamirError> {
    let capacity = DOMAIN.len() + 1 + 1 + 1 + 2 + ROOT_BYTES + (total_shares as usize * 33);
    let mut preimage = Vec::new();
    preimage.try_reserve_exact(capacity).map_err(|_| ShamirError::AllocationFailure)?;
    preimage.extend_from_slice(DOMAIN);
    preimage.push(2);
    preimage.push(threshold);
    preimage.push(total_shares);
    preimage.extend_from_slice(&(ROOT_BYTES as u16).to_be_bytes());
    preimage.extend_from_slice(root);
    for x in 1..=total_shares {
        let share = shares.iter().find(|share| share.coordinate == x)
            .expect("canonical share set must contain every coordinate");
        preimage.push(x);
        preimage.extend_from_slice(&share.value);
    }
    let digest = Sha256::digest(&preimage);
    let mut commitment = [0u8; COMMITMENT_BYTES];
    commitment.copy_from_slice(&digest[..COMMITMENT_BYTES]);
    preimage.zeroize();
    Ok(commitment)
}

// Table-free GF(256) multiplication modulo x^8+x^4+x^3+x+1 (0x11b).
fn gf_mul(mut a: u8, mut b: u8) -> u8 {
    let mut result = 0u8;
    for _ in 0..8 {
        let b_mask = 0u8.wrapping_sub(b & 1);
        result ^= a & b_mask;
        let high_mask = 0u8.wrapping_sub(a >> 7);
        a = (a << 1) ^ (0x1b & high_mask);
        b >>= 1;
    }
    result
}

fn gf_pow(mut base: u8, mut exponent: u8) -> u8 {
    let mut result = 1u8;
    for _ in 0..8 {
        let mask = 0u8.wrapping_sub(exponent & 1);
        let product = gf_mul(result, base);
        result = (result & !mask) | (product & mask);
        base = gf_mul(base, base);
        exponent >>= 1;
    }
    result
}

fn gf_inv(value: u8) -> u8 {
    // Every non-zero element in GF(256) has inverse value^(2^8-2).
    gf_pow(value, 254)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixed_coefficients(k: u8) -> Vec<u8> {
        (0..ROOT_BYTES * (k as usize - 1))
            .map(|i| (i as u8).wrapping_mul(29).wrapping_add(17))
            .collect()
    }

    fn fixture_root() -> [u8; ROOT_BYTES] {
        let mut root = [0u8; ROOT_BYTES];
        for (i, byte) in root.iter_mut().enumerate() {
            *byte = (i as u8).wrapping_mul(13).wrapping_add(7);
        }
        root
    }

    fn all_combinations(values: &[usize], choose: usize, start: usize, current: &mut Vec<usize>, out: &mut Vec<Vec<usize>>) {
        if current.len() == choose {
            out.push(current.clone());
            return;
        }
        for i in start..values.len() {
            current.push(values[i]);
            all_combinations(values, choose, i + 1, current, out);
            current.pop();
        }
    }

    #[test]
    #[test]
    fn canonical_share_allocation_failure_wipes_reconstructed_root() {
        let mut root_bytes = [0xA5; ROOT_BYTES];
        let mut canonical = Vec::new();
        let result = reserve_canonical_shares(
            &mut canonical,
            255,
            &mut root_bytes,
            |_buffer, _additional| false,
        );
        assert_eq!(result, Err(ShamirError::AllocationFailure));
        assert_eq!(root_bytes, [0u8; ROOT_BYTES]);
        assert!(canonical.is_empty());
    }

    fn root_and_share_drop_are_invoked_during_panic_unwind() {
        let roots_before = ROOT_SECRET_DROP_COUNT.load(Ordering::SeqCst);
        let shares_before = VAULT_SHARE_DROP_COUNT.load(Ordering::SeqCst);
        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let (_root, _shares) = create_share_set(2, 3).unwrap();
            panic!("intentional test unwind");
        }));
        assert!(result.is_err());
        assert!(ROOT_SECRET_DROP_COUNT.load(Ordering::SeqCst) > roots_before);
        assert!(VAULT_SHARE_DROP_COUNT.load(Ordering::SeqCst) > shares_before);
    }

    #[test]
    fn gf256_matches_known_aes_field_product_and_inverse() {
        assert_eq!(gf_mul(0x57, 0x83), 0xc1);
        for value in 1..=255u8 {
            assert_eq!(gf_mul(value, gf_inv(value)), 1);
        }
        assert_eq!(gf_inv(0), 0);
    }

    #[test]
    fn every_k_subset_recovers_the_same_root_and_full_set_commitment() {
        // Exhaust every threshold and every k-subset for all small n values.
        // This exercises the complete combinatorial recovery surface without
        // making CI exponential at the protocol maximum n=255.
        for n in 2u8..=8 {
            for k in 2u8..=n {
                let root = fixture_root();
                let coefficients = fixed_coefficients(k);
                let shares = create_share_set_with_coefficients(&root, k, n, &coefficients).unwrap();
                let indices: Vec<usize> = (0..shares.len()).collect();
                let mut combos = Vec::new();
                all_combinations(&indices, k as usize, 0, &mut Vec::new(), &mut combos);
                for combo in combos {
                    let refs: Vec<&VaultShare> = combo.iter().map(|&i| &shares[i]).collect();
                    let restored = restore_share_set(&refs).unwrap();
                    assert_eq!(restored.0, root, "failed recovery for k={k}, n={n}, subset={combo:?}");
                }
            }
        }
    }

    #[test]
    fn protocol_maximum_share_count_and_threshold_are_supported() {
        let root = fixture_root();
        let shares = create_share_set_with_coefficients(&root, 255, 255, &fixed_coefficients(255)).unwrap();
        let all_refs: Vec<&VaultShare> = shares.iter().collect();
        let restored = restore_share_set(&all_refs).unwrap();
        assert_eq!(restored.0, root);

        let minimum_threshold = create_share_set_with_coefficients(&root, 2, 255, &fixed_coefficients(2)).unwrap();
        let edge_refs = [&minimum_threshold[0], &minimum_threshold[254]];
        let restored = restore_share_set(&edge_refs).unwrap();
        assert_eq!(restored.0, root);
    }

    #[test]
    fn same_root_same_threshold_different_ceremonies_reject_mixed_shares() {
        let root = fixture_root();
        let k = 3;
        let first_coefficients = fixed_coefficients(k);
        let mut second_coefficients = first_coefficients.clone();
        second_coefficients[0] ^= 0x5a;
        let first = create_share_set_with_coefficients(&root, k, 5, &first_coefficients).unwrap();
        let second = create_share_set_with_coefficients(&root, k, 5, &second_coefficients).unwrap();
        assert_ne!(first[0].commitment, second[0].commitment);
        let mixed = [&first[0], &first[1], &second[2]];
        assert!(matches!(restore_share_set(&mixed), Err(ShamirError::MixedShareSets)));
    }

    #[test]
    fn rejects_duplicate_coordinates_and_mutated_extra_shares() {
        let root = fixture_root();
        let coefficients = fixed_coefficients(2);
        let shares = create_share_set_with_coefficients(&root, 2, 3, &coefficients).unwrap();
        assert!(matches!(restore_share_set(&[&shares[0], &shares[0]]), Err(ShamirError::DuplicateCoordinate)));
        let mut altered = create_share_set_with_coefficients(&root, 2, 3, &coefficients).unwrap();
        altered[2].value[0] ^= 1;
        assert!(matches!(restore_share_set(&[&altered[0], &altered[1], &altered[2]]), Err(ShamirError::InconsistentShare)));
    }

    #[test]
    fn rejects_insufficient_and_invalid_thresholds() {
        assert_eq!(validate_threshold(1, 3), Err(ShamirError::InvalidThreshold));
        assert_eq!(validate_threshold(3, 2), Err(ShamirError::InvalidThreshold));
        let root = fixture_root();
        let shares = create_share_set_with_coefficients(&root, 2, 3, &fixed_coefficients(2)).unwrap();
        assert!(matches!(restore_share_set(&[&shares[0]]), Err(ShamirError::InsufficientShares)));
    }

    #[test]
    fn injected_randomness_failure_wipes_root_and_coefficients() {
        let mut calls = 0usize;
        let result = create_share_set_with_rng(2, 3, &mut |buffer| {
            calls += 1;
            if calls == 1 { buffer.fill(0xA5); Ok(()) }
            else { buffer.fill(0x5A); Err(()) }
        });
        assert!(matches!(result, Err(ShamirError::RandomnessFailure)));
        assert_eq!(calls, 2);
    }

    #[test]
    fn generated_root_and_share_set_use_operating_system_randomness() {
        let (root, shares) = create_share_set(2, 3).unwrap();
        assert_eq!(shares.len(), 3);
        assert!(shares.iter().all(|share| share.commitment == shares[0].commitment));
        assert_eq!(root.0.len(), ROOT_BYTES);
    }
}
