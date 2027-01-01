//! Strict parser for unsigned EIP-1559 transactions (Ethereum and BNB).
//! Unsupported legacy, access-list-only, blob and signed transaction forms fail closed.

use sha3::{Digest, Keccak256};
#[cfg(test)]
use k256::ecdsa::{RecoveryId, Signature, VerifyingKey};
#[cfg(test)]
use crate::evm_builder::{build_unsigned_eip1559, AccessListEntry, EvmUnsignedTransaction};
#[cfg(test)]
use crate::evm_signer::{verify_evm_digest, EvmSignature};
use crate::evm_abi::{decode_erc20_effect, Erc20Effect};
use crate::transaction_pipeline::{ParsedTransaction, ReviewError, TransactionChain, TransactionFacts};

#[derive(Debug, Clone, Copy, Eq, PartialEq)]
pub enum EvmParseError {
    UnsupportedType,
    MalformedRlp,
    NonCanonicalRlp,
    InvalidField,
    WrongChainId,
    FeeCapBelowPriorityFee,
    Overflow,
    Review(ReviewError),
}
impl From<ReviewError> for EvmParseError {
    fn from(value: ReviewError) -> Self { Self::Review(value) }
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum RlpValue {
    Bytes(Vec<u8>),
    List(Vec<RlpValue>),
}

fn read_len(data: &[u8], offset: usize, count: usize) -> Result<(usize, usize), EvmParseError> {
    if count == 0 || count > core::mem::size_of::<usize>() || offset.checked_add(count).filter(|e| *e <= data.len()).is_none() {
        return Err(EvmParseError::MalformedRlp);
    }
    if data[offset] == 0 { return Err(EvmParseError::NonCanonicalRlp); }
    let mut len = 0usize;
    for b in &data[offset..offset + count] {
        len = len.checked_mul(256).and_then(|v| v.checked_add(*b as usize)).ok_or(EvmParseError::Overflow)?;
    }
    Ok((len, offset + count))
}

fn parse_rlp(data: &[u8], offset: usize, depth: usize) -> Result<(RlpValue, usize), EvmParseError> {
    if depth > 8 || offset >= data.len() { return Err(EvmParseError::MalformedRlp); }
    let prefix = data[offset];
    if prefix <= 0x7f { return Ok((RlpValue::Bytes(vec![prefix]), offset + 1)); }
    if prefix <= 0xb7 {
        let len = (prefix - 0x80) as usize;
        let start = offset + 1;
        let end = start.checked_add(len).filter(|e| *e <= data.len()).ok_or(EvmParseError::MalformedRlp)?;
        if len == 1 && data[start] < 0x80 { return Err(EvmParseError::NonCanonicalRlp); }
        return Ok((RlpValue::Bytes(data[start..end].to_vec()), end));
    }
    if prefix <= 0xbf {
        let count = (prefix - 0xb7) as usize;
        let (len, start) = read_len(data, offset + 1, count)?;
        if len < 56 { return Err(EvmParseError::NonCanonicalRlp); }
        let end = start.checked_add(len).filter(|e| *e <= data.len()).ok_or(EvmParseError::MalformedRlp)?;
        return Ok((RlpValue::Bytes(data[start..end].to_vec()), end));
    }
    let (payload_start, payload_end) = if prefix <= 0xf7 {
        let start = offset + 1;
        let end = start.checked_add((prefix - 0xc0) as usize).filter(|e| *e <= data.len()).ok_or(EvmParseError::MalformedRlp)?;
        (start, end)
    } else {
        let count = (prefix - 0xf7) as usize;
        let (len, start) = read_len(data, offset + 1, count)?;
        if len < 56 { return Err(EvmParseError::NonCanonicalRlp); }
        let end = start.checked_add(len).filter(|e| *e <= data.len()).ok_or(EvmParseError::MalformedRlp)?;
        (start, end)
    };
    let mut items = Vec::new();
    let mut cursor = payload_start;
    while cursor < payload_end {
        let (item, next) = parse_rlp(data, cursor, depth + 1)?;
        if next <= cursor || next > payload_end { return Err(EvmParseError::MalformedRlp); }
        items.push(item);
        cursor = next;
    }
    if cursor != payload_end { return Err(EvmParseError::MalformedRlp); }
    Ok((RlpValue::List(items), payload_end))
}

fn bytes(value: &RlpValue) -> Result<&[u8], EvmParseError> {
    match value { RlpValue::Bytes(v) => Ok(v), _ => Err(EvmParseError::InvalidField) }
}
fn list(value: &RlpValue) -> Result<&[RlpValue], EvmParseError> {
    match value { RlpValue::List(v) => Ok(v), _ => Err(EvmParseError::InvalidField) }
}
fn integer(value: &RlpValue, max_len: usize) -> Result<&[u8], EvmParseError> {
    let v = bytes(value)?;
    if v.len() > max_len || v.first() == Some(&0) { return Err(EvmParseError::NonCanonicalRlp); }
    Ok(v)
}
fn as_u64(value: &[u8]) -> Result<u64, EvmParseError> {
    if value.len() > 8 { return Err(EvmParseError::Overflow); }
    Ok(value.iter().fold(0u64, |acc, b| (acc << 8) | *b as u64))
}
fn decimal_from_be(bytes: &[u8]) -> String {
    let mut digits = vec![0u8];
    for byte in bytes {
        let mut carry = *byte as u32;
        for digit in &mut digits {
            let v = (*digit as u32) * 256 + carry;
            *digit = (v % 10) as u8;
            carry = v / 10;
        }
        while carry > 0 { digits.push((carry % 10) as u8); carry /= 10; }
    }
    digits.iter().rev().map(|d| char::from(b'0' + *d)).collect()
}
fn decimal_mul(a: &str, b: &str) -> Result<String, EvmParseError> {
    if a.len() + b.len() > 158 { return Err(EvmParseError::Overflow); }
    let aa: Vec<u32> = a.bytes().rev().map(|x| (x - b'0') as u32).collect();
    let bb: Vec<u32> = b.bytes().rev().map(|x| (x - b'0') as u32).collect();
    let mut out = vec![0u32; aa.len() + bb.len() + 1];
    for (i, x) in aa.iter().enumerate() { for (j, y) in bb.iter().enumerate() { out[i+j] += x*y; } }
    for i in 0..out.len()-1 { let carry=out[i]/10; out[i]%=10; out[i+1]+=carry; }
    while out.len()>1 && out.last()==Some(&0) { out.pop(); }
    Ok(out.iter().rev().map(|d| char::from(b'0' + *d as u8)).collect())
}
fn hex_lower(bytes: &[u8]) -> String { bytes.iter().map(|b| format!("{b:02x}")).collect() }
fn validate_access_list(value: &RlpValue) -> Result<(), EvmParseError> {
    for entry in list(value)? {
        let pair = list(entry)?;
        if pair.len() != 2 || bytes(&pair[0])?.len() != 20 { return Err(EvmParseError::InvalidField); }
        for key in list(&pair[1])? { if bytes(key)?.len() != 32 { return Err(EvmParseError::InvalidField); } }
    }
    Ok(())
}
fn encode_length(prefix_short: u8, prefix_long: u8, len: usize, out: &mut Vec<u8>) {
    if len < 56 { out.push(prefix_short + len as u8); }
    else {
        let be = len.to_be_bytes();
        let first = be.iter().position(|b| *b != 0).unwrap_or(be.len()-1);
        let raw = &be[first..];
        out.push(prefix_long + raw.len() as u8);
        out.extend_from_slice(raw);
    }
}
fn encode_rlp_bytes(value: &[u8], out: &mut Vec<u8>) {
    if value.len()==1 && value[0]<0x80 { out.push(value[0]); }
    else { encode_length(0x80,0xb7,value.len(),out); out.extend_from_slice(value); }
}
/// Parse a canonical unsigned type-2 EIP-1559 transaction. `expected_chain_id`
/// is 11155111 for Sepolia or 97 for BNB testnet. Signed and unsupported
/// transaction envelopes are rejected rather than guessed.
pub fn parse_unsigned_eip1559(
    payload: &[u8],
    expected_chain_id: u64,
    account_index: u32,
) -> Result<ParsedTransaction, EvmParseError> {
    if payload.len() > 131_072 { return Err(EvmParseError::MalformedRlp); }
    if payload.first()!=Some(&0x02) { return Err(EvmParseError::UnsupportedType); }
    if !matches!(expected_chain_id, 11155111 | 97) { return Err(EvmParseError::WrongChainId); }
    let (root,end)=parse_rlp(&payload[1..],0,0)?;
    if end != payload.len()-1 { return Err(EvmParseError::MalformedRlp); }
    let fields=list(&root)?;
    if fields.len()!=9 { return Err(EvmParseError::InvalidField); }
    let chain=as_u64(integer(&fields[0],8)?)?;
    if chain!=expected_chain_id { return Err(EvmParseError::WrongChainId); }
    let nonce=integer(&fields[1],32)?;
    let priority=integer(&fields[2],32)?;
    let max_fee=integer(&fields[3],32)?;
    let gas=integer(&fields[4],32)?;
    let to=bytes(&fields[5])?;
    if to.len()!=20 { return Err(EvmParseError::InvalidField); }
    let value=integer(&fields[6],32)?;
    let data=bytes(&fields[7])?;
    let access_list=list(&fields[8])?;
    validate_access_list(&fields[8])?;
    if access_list.len() > 4096 || gas.is_empty() {
        return Err(EvmParseError::UnsupportedType);
    }
    let priority_dec=decimal_from_be(priority);
    let max_fee_dec=decimal_from_be(max_fee);
    if decimal_cmp(&max_fee_dec,&priority_dec)==core::cmp::Ordering::Less { return Err(EvmParseError::FeeCapBelowPriorityFee); }
    let mut amount_atomic=decimal_from_be(value);
    let mut review_recipient=to.to_vec();
    let mut review_effects=Vec::new();
    if !data.is_empty() {
        // Accept only strict standard ERC-20/BEP-20 methods and zero native value.
        if amount_atomic != "0" { return Err(EvmParseError::UnsupportedType); }
        let effect=decode_erc20_effect(to, data).map_err(|_| EvmParseError::InvalidField)?;
        match effect {
            Erc20Effect::Transfer { token, recipient, amount } => {
                review_recipient=recipient.to_vec(); amount_atomic=amount.clone();
                review_effects.push(format!("ERC20_TRANSFER|{}|{}|{}",hex_lower(&token),hex_lower(&recipient),amount));
            }
            Erc20Effect::Approve { token, spender, allowance, unlimited } => {
                review_recipient=spender.to_vec(); amount_atomic="0".into();
                review_effects.push(format!("ERC20_APPROVE|{}|{}|{}|{}",hex_lower(&token),hex_lower(&spender),allowance,if unlimited {"unlimited"} else {"bounded"}));
            }
            Erc20Effect::TransferFrom { token, owner, recipient, amount } => {
                review_recipient=recipient.to_vec(); amount_atomic=amount.clone();
                review_effects.push(format!("ERC20_TRANSFER_FROM|{}|{}|{}|{}",hex_lower(&token),hex_lower(&owner),hex_lower(&recipient),amount));
            }
        }
    }
    let gas_dec=decimal_from_be(gas);
    let fee_atomic=decimal_mul(&max_fee_dec,&gas_dec)?;
    // Re-encode the nine canonical fields to construct the exact EIP-1559 signing preimage.
    let mut encoded_fields=Vec::new();
    for field in fields { encoded_fields.push(encode_value(field)?); }
    let encoded_payload=encode_list_encoded(&encoded_fields);
    let mut signing_preimage=Vec::with_capacity(encoded_payload.len()+1);
    signing_preimage.push(0x02);
    signing_preimage.extend_from_slice(&encoded_payload);
    let digest:[u8;32]=Keccak256::digest(&signing_preimage).into();
    let mut replay_context=Vec::with_capacity(nonce.len()+8);
    replay_context.extend_from_slice(&chain.to_be_bytes());
    replay_context.extend_from_slice(nonce);
    let chain_kind=if chain==11155111 { TransactionChain::Ethereum } else { TransactionChain::BnbSmartChain };
    let facts=TransactionFacts {
        chain:chain_kind, network_id:chain, account_index, protocol_digest:digest,
        recipient:review_recipient, amount_atomic, fee_atomic, replay_context,
    };
    ParsedTransaction::from_validated_facts_with_effects(facts, review_effects).map_err(Into::into)
}
fn decimal_cmp(a:&str,b:&str)->core::cmp::Ordering {
    a.len().cmp(&b.len()).then_with(||a.as_bytes().cmp(b.as_bytes()))
}
fn encode_value(value:&RlpValue)->Result<Vec<u8>,EvmParseError>{
    match value {
        RlpValue::Bytes(b)=>{let mut o=Vec::new();encode_rlp_bytes(b,&mut o);Ok(o)}
        RlpValue::List(items)=>{
            let mut payload=Vec::new();
            for item in items { payload.extend_from_slice(&encode_value(item)?); }
            let mut out=Vec::new();encode_length(0xc0,0xf7,payload.len(),&mut out);out.extend_from_slice(&payload);Ok(out)
        }
    }
}
fn encode_list_encoded(items:&[Vec<u8>])->Vec<u8>{
    let payload:Vec<u8>=items.iter().flat_map(|x|x.iter().copied()).collect();
    let mut out=Vec::new();encode_length(0xc0,0xf7,payload.len(),&mut out);out.extend_from_slice(&payload);out
}


/// Fully parsed signed EIP-1559 envelope. All transaction fields are recovered
/// from the 12-field payload and independently re-encoded before acceptance.
#[cfg(test)]
#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct ParsedSignedEvmTransaction {
    pub transaction: EvmUnsignedTransaction,
    pub signature: EvmSignature,
    pub parsed: ParsedTransaction,
    pub sender: [u8; 20],
    pub transaction_hash: [u8; 32],
    pub raw: Vec<u8>,
}

#[cfg(test)]
fn as_u128(value: &[u8]) -> Result<u128, EvmParseError> {
    if value.len() > 16 { return Err(EvmParseError::Overflow); }
    Ok(value.iter().fold(0u128, |acc, b| (acc << 8) | *b as u128))
}

/// Parse, recover and independently verify a signed type-2 transaction.
/// Signed RLP must contain exactly 12 canonical fields. Unsupported chain IDs,
/// invalid recovery parity, high-S signatures and non-canonical encodings fail.
#[cfg(test)]
pub(crate) fn parse_signed_eip1559(
    payload: &[u8],
    expected_chain_id: u64,
    account_index: u32,
) -> Result<ParsedSignedEvmTransaction, EvmParseError> {
    if payload.len() > 131_072 { return Err(EvmParseError::MalformedRlp); }
    if payload.first() != Some(&0x02) { return Err(EvmParseError::UnsupportedType); }
    if !matches!(expected_chain_id, 11155111 | 97) { return Err(EvmParseError::WrongChainId); }
    let (root, end) = parse_rlp(&payload[1..], 0, 0)?;
    if end != payload.len() - 1 { return Err(EvmParseError::MalformedRlp); }
    let fields = list(&root)?;
    if fields.len() != 12 { return Err(EvmParseError::InvalidField); }

    let chain_id = as_u64(integer(&fields[0], 8)?)?;
    if chain_id != expected_chain_id { return Err(EvmParseError::WrongChainId); }
    let nonce = as_u64(integer(&fields[1], 8)?)?;
    let max_priority_fee_per_gas = as_u128(integer(&fields[2], 16)?)?;
    let max_fee_per_gas = as_u128(integer(&fields[3], 16)?)?;
    let gas_limit = as_u64(integer(&fields[4], 8)?)?;
    let to_bytes = bytes(&fields[5])?;
    if to_bytes.len() != 20 { return Err(EvmParseError::InvalidField); }
    let mut to = [0u8; 20];
    to.copy_from_slice(to_bytes);
    let value_bytes = integer(&fields[6], 32)?;
    let mut value = [0u8; 32];
    value[32 - value_bytes.len()..].copy_from_slice(value_bytes);
    let data = bytes(&fields[7])?.to_vec();

    let access_items = list(&fields[8])?;
    if access_items.len() > 4096 { return Err(EvmParseError::InvalidField); }
    let mut access_list = Vec::with_capacity(access_items.len());
    let mut storage_key_count = 0usize;
    for item in access_items {
        let pair = list(item)?;
        if pair.len() != 2 { return Err(EvmParseError::InvalidField); }
        let address_bytes = bytes(&pair[0])?;
        if address_bytes.len() != 20 { return Err(EvmParseError::InvalidField); }
        let mut address = [0u8; 20];
        address.copy_from_slice(address_bytes);
        let keys = list(&pair[1])?;
        storage_key_count = storage_key_count.checked_add(keys.len()).ok_or(EvmParseError::Overflow)?;
        if storage_key_count > 16384 { return Err(EvmParseError::InvalidField); }
        let mut storage_keys = Vec::with_capacity(keys.len());
        for key in keys {
            let key_bytes = bytes(key)?;
            if key_bytes.len() != 32 { return Err(EvmParseError::InvalidField); }
            let mut storage_key = [0u8; 32];
            storage_key.copy_from_slice(key_bytes);
            storage_keys.push(storage_key);
        }
        access_list.push(AccessListEntry { address, storage_keys });
    }

    let transaction = EvmUnsignedTransaction {
        chain_id,
        nonce,
        max_priority_fee_per_gas,
        max_fee_per_gas,
        gas_limit,
        to,
        value,
        data,
        access_list,
    };
    let unsigned = build_unsigned_eip1559(&transaction).map_err(|_| EvmParseError::InvalidField)?;
    let mut unsigned_payload = Vec::with_capacity(unsigned.len());
    unsigned_payload.extend_from_slice(&unsigned);
    let parsed = parse_unsigned_eip1559(&unsigned_payload, expected_chain_id, account_index)?;
    // The parser must derive the same digest from the exact first nine fields.
    let mut encoded_fields = Vec::new();
    for field in &fields[..9] { encoded_fields.extend_from_slice(&encode_value(field)?); }
    let mut unsigned_rlp = Vec::new();
    encode_length(0xc0, 0xf7, encoded_fields.len(), &mut unsigned_rlp);
    unsigned_rlp.extend_from_slice(&encoded_fields);
    let mut exact_unsigned = Vec::with_capacity(unsigned_rlp.len() + 1);
    exact_unsigned.push(0x02);
    exact_unsigned.extend_from_slice(&unsigned_rlp);
    if exact_unsigned != unsigned { return Err(EvmParseError::NonCanonicalRlp); }

    let parity = as_u64(integer(&fields[9], 1)?)?;
    if parity > 1 { return Err(EvmParseError::InvalidField); }
    let r = integer(&fields[10], 32)?;
    let s = integer(&fields[11], 32)?;
    if r.is_empty() || s.is_empty() || r.iter().all(|b| *b == 0) || s.iter().all(|b| *b == 0) {
        return Err(EvmParseError::InvalidField);
    }
    let mut compact = [0u8; 64];
    compact[32 - r.len()..32].copy_from_slice(r);
    compact[64 - s.len()..].copy_from_slice(s);
    let signature_value = Signature::from_slice(&compact).map_err(|_| EvmParseError::InvalidField)?;
    let digest = parsed.facts().protocol_digest;
    let recovery_id = RecoveryId::new(parity == 1, false);
    let recovered = VerifyingKey::recover_from_prehash(&digest, &signature_value, recovery_id)
        .map_err(|_| EvmParseError::InvalidField)?;
    let public = recovered.to_encoded_point(true);
    let mut public_key = [0u8; 33];
    public_key.copy_from_slice(public.as_bytes());
    let signature = EvmSignature { compact, y_parity: parity as u8, public_key };
    verify_evm_digest(&signature.public_key, &digest, &signature.compact)
        .map_err(|_| EvmParseError::InvalidField)?;

    let uncompressed = recovered.to_encoded_point(false);
    let public_hash = Keccak256::digest(&uncompressed.as_bytes()[1..]);
    let mut sender = [0u8; 20];
    sender.copy_from_slice(&public_hash[12..]);
    let serialized = crate::evm_signed_envelope::serialize_signed_eip1559(
        &transaction, &signature, &sender
    ).map_err(|_| EvmParseError::InvalidField)?;
    if serialized.raw != payload { return Err(EvmParseError::NonCanonicalRlp); }
    let transaction_hash: [u8; 32] = Keccak256::digest(payload).into();

    Ok(ParsedSignedEvmTransaction {
        transaction,
        signature,
        parsed,
        sender,
        transaction_hash,
        raw: payload.to_vec(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn decimal_conversion_and_multiplication_cover_large_values(){
        assert_eq!(decimal_from_be(&[0x01,0x00]),"256");
        assert_eq!(decimal_mul("21000000000","21000").unwrap(),"441000000000000");
        assert_eq!(decimal_mul("0","999").unwrap(),"0");
    }
    #[test]
    fn parses_canonical_unsigned_sepolia_eip1559_transaction() {
        let mut tx = vec![0x02, 0xea, 0x83, 0xaa, 0x36, 0xa7, 0x80,
            0x84, 0x3b, 0x9a, 0xca, 0x00, 0x84, 0x77, 0x35, 0x94, 0x00,
            0x82, 0x52, 0x08, 0x94];
        tx.extend_from_slice(&[0x11; 20]);
        tx.extend_from_slice(&[0x01, 0x80, 0xc0]);
        let parsed = parse_unsigned_eip1559(&tx, 11155111, 0).unwrap();
        assert_eq!(parsed.facts().chain, TransactionChain::Ethereum);
        assert_eq!(parsed.facts().network_id, 11155111);
        assert_eq!(parsed.facts().amount_atomic, "1");
        assert_eq!(parsed.facts().fee_atomic, "42000000000000");
        assert_eq!(parsed.facts().recipient, vec![0x11; 20]);
        assert_ne!(*parsed.review_digest(), [0; 32]);
    }

    #[test]
    fn rejects_wrong_network_and_non_type2_payload(){
        assert_eq!(parse_unsigned_eip1559(&[0x01],11155111,0).unwrap_err(),EvmParseError::UnsupportedType);
        assert_eq!(parse_unsigned_eip1559(&[0x02],1,0).unwrap_err(),EvmParseError::WrongChainId);
    }
    #[test]
    fn rejects_noncanonical_rlp_integer(){
        let encoded=[0x02,0xc9,0x89,0x00,0x80,0x80,0x80,0x94,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x11,0x80,0x80,0xc0];
        assert!(parse_unsigned_eip1559(&encoded,11155111,0).is_err());
    }
}


#[cfg(test)]
mod signed_roundtrip_tests {
    use super::*;
    use crate::evm_signed_envelope::serialize_signed_eip1559;
    use k256::ecdsa::{signature::hazmat::PrehashSigner, SigningKey};

    fn fixture() -> EvmUnsignedTransaction {
        EvmUnsignedTransaction {
            chain_id: 11155111,
            nonce: 5,
            max_priority_fee_per_gas: 1_000_000_000,
            max_fee_per_gas: 2_500_000_000,
            gas_limit: 45_000,
            to: [0x21; 20],
            value: { let mut v = [0u8; 32]; v[31] = 3; v },
            data: Vec::new(),
            access_list: vec![AccessListEntry {
                address: [0x32; 20],
                storage_keys: vec![[0x43; 32], [0x54; 32]],
            }],
        }
    }

    fn signed_fixture(tx: &EvmUnsignedTransaction) -> (EvmSignature, [u8; 20]) {
        let unsigned = build_unsigned_eip1559(tx).unwrap();
        let digest: [u8; 32] = Keccak256::digest(&unsigned).into();
        let mut secret = [0u8; 32];
        secret[31] = 1;
        let key = SigningKey::from_bytes((&secret).into()).unwrap();
        let sig: Signature = key.sign_prehash(&digest).unwrap();
        let verifying_key = key.verifying_key();
        let parity = [false, true].into_iter().find(|odd| {
            VerifyingKey::recover_from_prehash(
                &digest, &sig, RecoveryId::new(*odd, false)
            ).map(|candidate| candidate == *verifying_key).unwrap_or(false)
        }).unwrap();
        let public = verifying_key.to_encoded_point(true);
        let mut public_key = [0u8; 33];
        public_key.copy_from_slice(public.as_bytes());
        let mut compact = [0u8; 64];
        compact.copy_from_slice(&sig.to_bytes());
        let uncompressed = verifying_key.to_encoded_point(false);
        let hash = Keccak256::digest(&uncompressed.as_bytes()[1..]);
        let mut sender = [0u8; 20];
        sender.copy_from_slice(&hash[12..]);
        (EvmSignature { compact, y_parity: parity as u8, public_key }, sender)
    }

    #[test]
    fn signed_type2_parse_readback_roundtrips_all_fields_and_access_list() {
        let tx = fixture();
        let (signature, sender) = signed_fixture(&tx);
        let encoded = serialize_signed_eip1559(&tx, &signature, &sender).unwrap();
        let parsed = parse_signed_eip1559(&encoded.raw, 11155111, 0).unwrap();
        assert_eq!(parsed.transaction, tx);
        assert_eq!(parsed.signature, signature);
        assert_eq!(parsed.sender, sender);
        assert_eq!(parsed.raw, encoded.raw);
        assert_eq!(parsed.transaction_hash, encoded.transaction_hash);
        assert_eq!(parsed.transaction.access_list.len(), 1);
        assert_eq!(parsed.transaction.access_list[0].storage_keys.len(), 2);
    }

    #[test]
    fn signed_type2_parser_rejects_wrong_chain_and_sender_mutation() {
        let tx = fixture();
        let (signature, sender) = signed_fixture(&tx);
        let encoded = serialize_signed_eip1559(&tx, &signature, &sender).unwrap();
        assert_eq!(
            parse_signed_eip1559(&encoded.raw, 97, 0).unwrap_err(),
            EvmParseError::WrongChainId
        );
        let mut changed = encoded.raw.clone();
        let last = changed.len() - 1;
        changed[last] ^= 1;

        // ECDSA public-key recovery can produce a different valid signer for a
        // modified (r,s) pair. Parsing therefore recovers that signer; the
        // Vault boundary must reject it when bound to the original account.
        let changed_signed = parse_signed_eip1559(&changed, 11155111, 0).unwrap();
        assert_ne!(changed_signed.sender, sender);
        assert!(serialize_signed_eip1559(
            &changed_signed.transaction,
            &changed_signed.signature,
            &sender,
        ).is_err());
    }
}
