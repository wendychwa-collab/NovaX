//! NovaX-owned EIP-1559 type-2 signed-envelope serialization.
//! This module accepts only public transaction fields and a native signature;
//! Vault secrets never cross this boundary.

use sha3::{Digest, Keccak256};
use k256::ecdsa::{RecoveryId, VerifyingKey};

use crate::evm_builder::{build_unsigned_eip1559, AccessListEntry, EvmBuildError, EvmUnsignedTransaction};
use crate::evm_signer::{verify_evm_digest, EvmSignature};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum SignedEnvelopeError {
    InvalidBuild(EvmBuildError),
    InvalidParity,
    InvalidSignature,
    RecoveryMismatch,
}

impl From<EvmBuildError> for SignedEnvelopeError {
    fn from(value: EvmBuildError) -> Self { Self::InvalidBuild(value) }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct SignedEvmEnvelope {
    /// Exact EIP-2718 type-2 envelope ready for independent broadcast.
    pub raw: Vec<u8>,
    /// Keccak-256 of the complete signed envelope.
    pub transaction_hash: [u8; 32],
}

fn minimal_be(bytes: &[u8]) -> &[u8] {
    let first = bytes.iter().position(|b| *b != 0).unwrap_or(bytes.len());
    &bytes[first..]
}

fn encode_length(short_prefix: u8, long_prefix: u8, len: usize, out: &mut Vec<u8>) {
    if len < 56 {
        out.push(short_prefix + len as u8);
    } else {
        let be = len.to_be_bytes();
        let first = be.iter().position(|b| *b != 0).unwrap_or(be.len() - 1);
        let raw = &be[first..];
        out.push(long_prefix + raw.len() as u8);
        out.extend_from_slice(raw);
    }
}

fn encode_bytes(value: &[u8], out: &mut Vec<u8>) {
    if value.len() == 1 && value[0] < 0x80 {
        out.push(value[0]);
    } else {
        encode_length(0x80, 0xb7, value.len(), out);
        out.extend_from_slice(value);
    }
}

fn encode_list(payload: &[u8], out: &mut Vec<u8>) {
    encode_length(0xc0, 0xf7, payload.len(), out);
    out.extend_from_slice(payload);
}

fn encode_u64(value: u64, out: &mut Vec<u8>) {
    encode_bytes(minimal_be(&value.to_be_bytes()), out);
}

fn encode_u128(value: u128, out: &mut Vec<u8>) {
    encode_bytes(minimal_be(&value.to_be_bytes()), out);
}

fn encode_access_list(entries: &[AccessListEntry], out: &mut Vec<u8>) {
    let mut payload = Vec::new();
    for entry in entries {
        let mut item = Vec::new();
        encode_bytes(&entry.address, &mut item);
        let mut storage_payload = Vec::new();
        for key in &entry.storage_keys {
            encode_bytes(key, &mut storage_payload);
        }
        encode_list(&storage_payload, &mut item);
        encode_list(&item, &mut payload);
    }
    encode_list(&payload, out);
}

/// Verify the signature against the exact unsigned type-2 signing preimage,
/// then serialize all 12 signed fields in canonical EIP-1559 order.
pub(crate) fn serialize_signed_eip1559(
    tx: &EvmUnsignedTransaction,
    signature: &EvmSignature,
) -> Result<SignedEvmEnvelope, SignedEnvelopeError> {
    if signature.y_parity > 1 {
        return Err(SignedEnvelopeError::InvalidParity);
    }
    let unsigned = build_unsigned_eip1559(tx)?;
    let digest: [u8; 32] = Keccak256::digest(&unsigned).into();
    verify_evm_digest(&signature.public_key, &digest, &signature.compact)
        .map_err(|_| SignedEnvelopeError::InvalidSignature)?;

    // Ethereum's yParity carries only the low recovery bit. Reject signatures
    // whose recovery requires the additional x-reduced bit.
    let verifying_key = VerifyingKey::from_sec1_bytes(&signature.public_key)
        .map_err(|_| SignedEnvelopeError::InvalidSignature)?;
    let recovered = VerifyingKey::recover_from_prehash(
        &digest,
        &k256::ecdsa::Signature::from_slice(&signature.compact)
            .map_err(|_| SignedEnvelopeError::InvalidSignature)?,
        RecoveryId::new(signature.y_parity == 1, false),
    ).map_err(|_| SignedEnvelopeError::RecoveryMismatch)?;
    if recovered != verifying_key {
        return Err(SignedEnvelopeError::RecoveryMismatch);
    }

    let mut payload = Vec::new();
    encode_u64(tx.chain_id, &mut payload);
    encode_u64(tx.nonce, &mut payload);
    encode_u128(tx.max_priority_fee_per_gas, &mut payload);
    encode_u128(tx.max_fee_per_gas, &mut payload);
    encode_u64(tx.gas_limit, &mut payload);
    encode_bytes(&tx.to, &mut payload);
    encode_bytes(minimal_be(&tx.value), &mut payload);
    encode_bytes(&tx.data, &mut payload);
    encode_access_list(&tx.access_list, &mut payload);
    encode_u64(signature.y_parity as u64, &mut payload);
    encode_bytes(minimal_be(&signature.compact[..32]), &mut payload);
    encode_bytes(minimal_be(&signature.compact[32..]), &mut payload);

    let mut rlp = Vec::new();
    encode_list(&payload, &mut rlp);
    let mut raw = Vec::with_capacity(rlp.len() + 1);
    raw.push(0x02);
    raw.extend_from_slice(&rlp);
    let transaction_hash = Keccak256::digest(&raw).into();
    Ok(SignedEvmEnvelope { raw, transaction_hash })
}

#[cfg(test)]
mod tests {
    use super::*;
    use k256::ecdsa::{signature::hazmat::PrehashSigner, Signature, SigningKey};
    use k256::elliptic_curve::sec1::ToEncodedPoint;

    fn tx() -> EvmUnsignedTransaction {
        EvmUnsignedTransaction {
            chain_id: 11155111,
            nonce: 3,
            max_priority_fee_per_gas: 1_500_000_000,
            max_fee_per_gas: 3_000_000_000,
            gas_limit: 21_000,
            to: [0x22; 20],
            value: { let mut value = [0u8; 32]; value[31] = 7; value },
            data: Vec::new(),
            access_list: Vec::new(),
        }
    }

    fn signature_for(tx: &EvmUnsignedTransaction) -> EvmSignature {
        let unsigned = build_unsigned_eip1559(tx).unwrap();
        let digest: [u8; 32] = Keccak256::digest(&unsigned).into();
        let key = SigningKey::from_bytes((&[1u8; 32]).into()).unwrap();
        let signature: Signature = key.sign_prehash(&digest).unwrap();
        let public_key = key.verifying_key().to_encoded_point(true);
        let mut public = [0u8; 33];
        public.copy_from_slice(public_key.as_bytes());
        let mut compact = [0u8; 64];
        compact.copy_from_slice(&signature.to_bytes());
        let verifying_key = key.verifying_key();
        let y_parity = [false, true].into_iter().find(|odd| {
            VerifyingKey::recover_from_prehash(
                &digest, &signature, RecoveryId::new(*odd, false)
            ).map(|candidate| candidate == *verifying_key).unwrap_or(false)
        }).expect("Ethereum-compatible recovery parity");
        EvmSignature { compact, y_parity: y_parity as u8, public_key: public }
    }

    #[test]
    fn serializes_complete_signed_type2_envelope_and_hashes_exact_bytes() {
        let tx = tx();
        let signature = signature_for(&tx);
        let signed = serialize_signed_eip1559(&tx, &signature).unwrap();
        assert_eq!(signed.raw[0], 0x02);
        assert!(signed.raw.len() > 100);
        assert_eq!(signed.transaction_hash, Keccak256::digest(&signed.raw).into());
    }

    #[test]
    fn rejects_signature_mutation_and_invalid_parity() {
        let tx = tx();
        let mut signature = signature_for(&tx);
        signature.compact[10] ^= 1;
        assert_eq!(serialize_signed_eip1559(&tx, &signature), Err(SignedEnvelopeError::InvalidSignature));
        let mut signature = signature_for(&tx);
        signature.y_parity = 2;
        assert_eq!(serialize_signed_eip1559(&tx, &signature), Err(SignedEnvelopeError::InvalidParity));
    }
}
