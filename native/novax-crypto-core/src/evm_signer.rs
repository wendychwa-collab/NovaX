//! Vault-bound EVM secp256k1 signing and independent public-key verification.
//! Secret keys are derived from RootSecret inside this crate and are zeroized
//! on every exit. No FFI, JS, WDK or RPC surface accepts or returns secret bytes.

use k256::ecdsa::{RecoveryId, Signature, SigningKey, VerifyingKey};
use k256::ecdsa::signature::hazmat::{PrehashSigner, PrehashVerifier};
use zeroize::Zeroize;

use crate::key_derivation::{derive_evm_child_secret, DerivationChain, DerivationError};
use crate::shamir::RootSecret;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum EvmSignError {
    Derivation,
    InvalidSecret,
    SigningFailed,
    InvalidSignature,
    RecoveryFailed,
    VerificationFailed,
}
impl From<DerivationError> for EvmSignError {
    fn from(_: DerivationError) -> Self { Self::Derivation }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EvmSignature {
    /// Canonical 32-byte r followed by 32-byte low-s.
    pub compact: [u8; 64],
    /// EIP-1559 yParity (0 or 1).
    pub y_parity: u8,
    /// Compressed SEC1 public key; public data only.
    pub public_key: [u8; 33],
}

/// Deterministic RFC6979 ECDSA over a parser-produced 32-byte EVM digest.
/// This function is crate-private and can only borrow the native Vault root.
pub(crate) fn sign_evm_digest(
    root: &RootSecret,
    chain: DerivationChain,
    account_index: u32,
    digest: &[u8; 32],
) -> Result<EvmSignature, EvmSignError> {
    root.with_bytes(|root_bytes| {
        let mut secret = derive_evm_child_secret(root_bytes, chain, account_index)
            .map_err(|_| EvmSignError::Derivation)?;
        let signing_key = SigningKey::from_slice(secret.as_ref())
            .map_err(|_| EvmSignError::InvalidSecret)?;
        secret.zeroize();

        let signature: Signature = signing_key.sign_prehash(digest)
            .map_err(|_| EvmSignError::SigningFailed)?;
        if signature.normalize_s().is_some() {
            return Err(EvmSignError::SigningFailed);
        }
        let verifying_key = signing_key.verifying_key();
        let public = verifying_key.to_encoded_point(true);
        let mut public_key = [0u8; 33];
        public_key.copy_from_slice(public.as_bytes());

        // Determine recovery parity against the derived public key. Try all
        // four SEC1 recovery IDs; only the matching public key is accepted.
        let mut y_parity = None;
        for x_reduced in [false, true] {
            for y_odd in [false, true] {
                let recovery_id = RecoveryId::new(y_odd, x_reduced);
                if let Ok(recovered) = VerifyingKey::recover_from_prehash(digest, &signature, recovery_id) {
                    if recovered == *verifying_key {
                        y_parity = Some(y_odd as u8);
                        break;
                    }
                }
            }
            if y_parity.is_some() { break; }
        }
        let y_parity = y_parity.ok_or(EvmSignError::RecoveryFailed)?;
        let mut compact = [0u8; 64];
        let signature_bytes = signature.to_bytes();
        compact.copy_from_slice(&signature_bytes);
        Ok(EvmSignature { compact, y_parity, public_key })
    })
}

/// Independent verifier: accepts only public key, digest and compact signature.
/// It does not derive keys, read Vault state, or trust the signer result.
pub fn verify_evm_digest(
    public_key: &[u8; 33],
    digest: &[u8; 32],
    compact: &[u8; 64],
) -> Result<(), EvmSignError> {
    let verifying_key = VerifyingKey::from_sec1_bytes(public_key)
        .map_err(|_| EvmSignError::InvalidSignature)?;
    let signature = Signature::from_slice(compact)
        .map_err(|_| EvmSignError::InvalidSignature)?;
    if signature.normalize_s().is_some() {
        return Err(EvmSignError::InvalidSignature);
    }
    verifying_key.verify_prehash(digest, &signature)
        .map_err(|_| EvmSignError::VerificationFailed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::shamir::create_share_set;
    use sha2::{Digest, Sha256};

    #[test]
    fn vault_derived_signature_is_deterministic_low_s_and_independently_verifiable() {
        let (root, _shares) = create_share_set(2, 3).unwrap();
        let digest = [0x42u8; 32];
        let first = sign_evm_digest(&root, DerivationChain::Ethereum, 0, &digest).unwrap();
        let second = sign_evm_digest(&root, DerivationChain::Ethereum, 0, &digest).unwrap();
        assert_eq!(first, second, "RFC6979 signing must be deterministic");
        assert!(first.y_parity <= 1);
        verify_evm_digest(&first.public_key, &digest, &first.compact).unwrap();
        let mut changed = digest;
        changed[0] ^= 1;
        assert_eq!(verify_evm_digest(&first.public_key, &changed, &first.compact),
            Err(EvmSignError::VerificationFailed));
    }

    /// Independent secp256k1 RFC6979 KAT. The key/message/signature tuple is
    /// the Haskoin reference vector published in the 2013 RFC6979 discussion
    /// (Bitcoin Forum post #46, confirmed by the original vector author in #47).
    /// It is not generated by NovaX or by k256 at test time.
    #[test]
    fn external_haskoin_rfc6979_secp256k1_sha256_kat() {
        let secret = [0u8; 31].into_iter().chain([1u8]).collect::<Vec<_>>();
        let key = SigningKey::from_slice(&secret).unwrap();
        let message = b"Everything should be made as simple as possible, but not simpler.";
        let digest: [u8; 32] = Sha256::digest(message).into();
        let signature: Signature = key.sign_prehash(&digest).unwrap();
        let expected = decode_hex_64(
            "33a69cd2065432a30f3d1ce4eb0d59b8ab58c74f27c41a7fdb5696ad4e6108c96f807982866f785d3f6418d24163ddae117b7db4d5fdf0071de069fa54342262"
        );
        let actual: [u8; 64] = signature.to_bytes().into();
        assert_eq!(actual, expected);
        let public = key.verifying_key().to_encoded_point(true);
        let mut public_key = [0u8; 33];
        public_key.copy_from_slice(public.as_bytes());
        let mut compact = [0u8; 64];
        compact.copy_from_slice(&signature.to_bytes());
        verify_evm_digest(&public_key, &digest, &compact).unwrap();
    }

    fn decode_hex_64(value: &str) -> [u8; 64] {
        let mut out = [0u8; 64];
        for i in 0..64 {
            out[i] = u8::from_str_radix(&value[i * 2..i * 2 + 2], 16).unwrap();
        }
        out
    }

    #[test]
    fn signer_rejects_non_evm_derivation_route() {
        let (root, _shares) = create_share_set(2, 3).unwrap();
        assert_eq!(sign_evm_digest(&root, DerivationChain::Tron, 0, &[1; 32]),
            Err(EvmSignError::Derivation));
    }
}
