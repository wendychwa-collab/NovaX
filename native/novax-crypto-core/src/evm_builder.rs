//! NovaX-owned canonical EIP-1559 (type-2) unsigned transaction encoder.
//! No private key, signature or RPC access is accepted by this module.

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AccessListEntry {
    pub address: [u8; 20],
    pub storage_keys: Vec<[u8; 32]>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EvmUnsignedTransaction {
    pub chain_id: u64,
    pub nonce: u64,
    pub max_priority_fee_per_gas: u128,
    pub max_fee_per_gas: u128,
    pub gas_limit: u64,
    pub to: [u8; 20],
    pub value: [u8; 32],
    pub data: Vec<u8>,
    pub access_list: Vec<AccessListEntry>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum EvmBuildError {
    UnsupportedChain,
    FeeCapBelowPriority,
    ZeroGasLimit,
    PayloadTooLarge,
}

fn minimal_be(bytes: &[u8]) -> &[u8] {
    let first = bytes.iter().position(|b| *b != 0).unwrap_or(bytes.len());
    &bytes[first..]
}

fn encode_length(short_prefix: u8, long_prefix: u8, len: usize, out: &mut Vec<u8>) {
    if len < 56 {
        out.push(short_prefix + len as u8);
    } else {
        let encoded = len.to_be_bytes();
        let first = encoded.iter().position(|b| *b != 0).unwrap_or(encoded.len() - 1);
        let raw = &encoded[first..];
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

fn encode_integer_u64(value: u64, out: &mut Vec<u8>) {
    encode_bytes(minimal_be(&value.to_be_bytes()), out);
}

fn encode_integer_u128(value: u128, out: &mut Vec<u8>) {
    encode_bytes(minimal_be(&value.to_be_bytes()), out);
}

fn encode_access_list(entries: &[AccessListEntry]) -> Vec<u8> {
    let mut list_payload = Vec::new();
    for entry in entries {
        let mut storage_payload = Vec::new();
        for key in &entry.storage_keys {
            encode_bytes(key, &mut storage_payload);
        }
        let mut storage_list = Vec::new();
        encode_list(&storage_payload, &mut storage_list);

        let mut entry_payload = Vec::new();
        encode_bytes(&entry.address, &mut entry_payload);
        entry_payload.extend_from_slice(&storage_list);
        encode_list(&entry_payload, &mut list_payload);
    }
    let mut encoded = Vec::new();
    encode_list(&list_payload, &mut encoded);
    encoded
}

/// Builds canonical unsigned EIP-1559 bytes: 0x02 || RLP([chain_id, nonce,
/// max_priority_fee, max_fee, gas_limit, to, value, data, access_list]).
/// The result is a signing preimage, not a signed or broadcast transaction.
pub fn build_unsigned_eip1559(
    tx: &EvmUnsignedTransaction,
) -> Result<Vec<u8>, EvmBuildError> {
    if !matches!(tx.chain_id, 11155111 | 97) {
        return Err(EvmBuildError::UnsupportedChain);
    }
    if tx.max_fee_per_gas < tx.max_priority_fee_per_gas {
        return Err(EvmBuildError::FeeCapBelowPriority);
    }
    if tx.gas_limit == 0 {
        return Err(EvmBuildError::ZeroGasLimit);
    }
    if tx.data.len() > 131_072 || tx.access_list.len() > 4096 {
        return Err(EvmBuildError::PayloadTooLarge);
    }

    let mut payload = Vec::new();
    encode_integer_u64(tx.chain_id, &mut payload);
    encode_integer_u64(tx.nonce, &mut payload);
    encode_integer_u128(tx.max_priority_fee_per_gas, &mut payload);
    encode_integer_u128(tx.max_fee_per_gas, &mut payload);
    encode_integer_u64(tx.gas_limit, &mut payload);
    encode_bytes(&tx.to, &mut payload);
    encode_bytes(minimal_be(&tx.value), &mut payload);
    encode_bytes(&tx.data, &mut payload);
    payload.extend_from_slice(&encode_access_list(&tx.access_list));

    let mut rlp = Vec::new();
    encode_list(&payload, &mut rlp);
    if rlp.len() > 131_072 {
        return Err(EvmBuildError::PayloadTooLarge);
    }
    let mut envelope = Vec::with_capacity(rlp.len() + 1);
    envelope.push(0x02);
    envelope.extend_from_slice(&rlp);
    Ok(envelope)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::evm_parser::parse_unsigned_eip1559;

    fn fixture(chain_id: u64) -> EvmUnsignedTransaction {
        EvmUnsignedTransaction {
            chain_id,
            nonce: 0,
            max_priority_fee_per_gas: 1_000_000_000,
            max_fee_per_gas: 2_000_000_000,
            gas_limit: 21_000,
            to: [0x11; 20],
            value: {
                let mut v = [0u8; 32];
                v[31] = 1;
                v
            },
            data: Vec::new(),
            access_list: Vec::new(),
        }
    }

    #[test]
    fn builds_sepolia_and_bnb_testnet_type2_transactions_parseable_by_native_parser() {
        for chain_id in [11155111, 97] {
            let tx = build_unsigned_eip1559(&fixture(chain_id)).unwrap();
            let parsed = parse_unsigned_eip1559(&tx, chain_id, 0).unwrap();
            assert_eq!(parsed.facts().network_id, chain_id);
            assert_eq!(parsed.facts().recipient, vec![0x11; 20]);
            assert_eq!(parsed.facts().amount_atomic, "1");
            assert_eq!(parsed.facts().fee_atomic, "42000000000000");
        }
    }

    #[test]
    fn rejects_wrong_chain_fee_inversion_and_zero_gas() {
        let mut tx = fixture(1);
        assert_eq!(build_unsigned_eip1559(&tx), Err(EvmBuildError::UnsupportedChain));
        tx = fixture(11155111);
        tx.max_priority_fee_per_gas = 3;
        tx.max_fee_per_gas = 2;
        assert_eq!(build_unsigned_eip1559(&tx), Err(EvmBuildError::FeeCapBelowPriority));
        tx = fixture(97);
        tx.gas_limit = 0;
        assert_eq!(build_unsigned_eip1559(&tx), Err(EvmBuildError::ZeroGasLimit));
    }

    #[test]
    fn fixed_native_transfer_encoding_is_stable() {
        let encoded = build_unsigned_eip1559(&fixture(11155111)).unwrap();
        assert_eq!(encoded[0], 0x02);
        let parsed = parse_unsigned_eip1559(&encoded, 11155111, 0).unwrap();
        assert_eq!(parsed.facts().amount_atomic, "1");
    }
}
