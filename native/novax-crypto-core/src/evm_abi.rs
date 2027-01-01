//! Strict ERC-20/BEP-20 calldata effect decoder for NovaX EVM review.
//!
//! This module decodes only well-known, single-effect selectors. It does not
//! infer token identity from a symbol or logo. The caller must bind `token`
//! to a chain-verified contract address and separately verify bytecode/metadata.
//! Unknown selectors, malformed ABI words and trailing bytes are rejected.

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Erc20Effect {
    Transfer { token: [u8; 20], recipient: [u8; 20], amount: String },
    Approve { token: [u8; 20], spender: [u8; 20], allowance: String, unlimited: bool },
    TransferFrom { token: [u8; 20], owner: [u8; 20], recipient: [u8; 20], amount: String },
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Erc20DecodeError {
    InvalidTokenAddress,
    UnsupportedSelector,
    InvalidCalldataLength,
    NonCanonicalAddress,
}

const TRANSFER: [u8; 4] = [0xa9, 0x05, 0x9c, 0xbb];
const APPROVE: [u8; 4] = [0x09, 0x5e, 0xa7, 0xb3];
const TRANSFER_FROM: [u8; 4] = [0x23, 0xb8, 0x72, 0xdd];

fn address_word(word: &[u8]) -> Result<[u8; 20], Erc20DecodeError> {
    if word.len() != 32 || word[..12].iter().any(|b| *b != 0) {
        return Err(Erc20DecodeError::NonCanonicalAddress);
    }
    let mut address = [0u8; 20];
    address.copy_from_slice(&word[12..]);
    Ok(address)
}

fn uint256_decimal(bytes: &[u8]) -> String {
    let mut digits = vec![0u8];
    for byte in bytes {
        let mut carry = *byte as u32;
        for digit in &mut digits {
            let value = (*digit as u32) * 256 + carry;
            *digit = (value % 10) as u8;
            carry = value / 10;
        }
        while carry > 0 {
            digits.push((carry % 10) as u8);
            carry /= 10;
        }
    }
    digits.iter().rev().map(|d| char::from(b'0' + *d)).collect()
}

/// Decode one standard ERC-20/BEP-20 call. Only transfer, approve and
/// transferFrom are currently supported; permit, multicall, proxy-specific
/// methods and arbitrary contract calls remain rejected until separately
/// specified and fully represented by the native review model.
pub fn decode_erc20_effect(
    token: &[u8],
    calldata: &[u8],
) -> Result<Erc20Effect, Erc20DecodeError> {
    if token.len() != 20 {
        return Err(Erc20DecodeError::InvalidTokenAddress);
    }
    if calldata.len() < 4 {
        return Err(Erc20DecodeError::InvalidCalldataLength);
    }
    let mut token_address = [0u8; 20];
    token_address.copy_from_slice(token);
    let selector: [u8; 4] = calldata[..4].try_into().unwrap();

    match selector {
        TRANSFER | APPROVE => {
            if calldata.len() != 68 {
                return Err(Erc20DecodeError::InvalidCalldataLength);
            }
            let target = address_word(&calldata[4..36])?;
            let amount = uint256_decimal(&calldata[36..68]);
            if selector == TRANSFER {
                Ok(Erc20Effect::Transfer { token: token_address, recipient: target, amount })
            } else {
                let unlimited = calldata[36..68].iter().all(|b| *b == 0xff);
                Ok(Erc20Effect::Approve { token: token_address, spender: target, allowance: amount, unlimited })
            }
        }
        TRANSFER_FROM => {
            if calldata.len() != 100 {
                return Err(Erc20DecodeError::InvalidCalldataLength);
            }
            let owner = address_word(&calldata[4..36])?;
            let recipient = address_word(&calldata[36..68])?;
            let amount = uint256_decimal(&calldata[68..100]);
            Ok(Erc20Effect::TransferFrom { token: token_address, owner, recipient, amount })
        }
        _ => Err(Erc20DecodeError::UnsupportedSelector),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn word_address(address: [u8; 20]) -> Vec<u8> {
        let mut word = vec![0u8; 12];
        word.extend_from_slice(&address);
        word
    }

    #[test]
    fn decodes_transfer_and_transfer_from() {
        let token = [0x11; 20];
        let recipient = [0x22; 20];
        let mut transfer = TRANSFER.to_vec();
        transfer.extend(word_address(recipient));
        transfer.extend([0u8; 31]);
        transfer.push(7);
        assert_eq!(decode_erc20_effect(&token, &transfer).unwrap(),
            Erc20Effect::Transfer { token, recipient, amount: "7".into() });

        let owner = [0x33; 20];
        let mut transfer_from = TRANSFER_FROM.to_vec();
        transfer_from.extend(word_address(owner));
        transfer_from.extend(word_address(recipient));
        transfer_from.extend([0u8; 31]);
        transfer_from.push(9);
        assert_eq!(decode_erc20_effect(&token, &transfer_from).unwrap(),
            Erc20Effect::TransferFrom { token, owner, recipient, amount: "9".into() });
    }

    #[test]
    fn decodes_approval_and_flags_max_uint256_as_unlimited() {
        let token = [0x11; 20];
        let spender = [0x44; 20];
        let mut approve = APPROVE.to_vec();
        approve.extend(word_address(spender));
        approve.extend([0xff; 32]);
        assert_eq!(decode_erc20_effect(&token, &approve).unwrap(),
            Erc20Effect::Approve { token, spender,
                allowance: "115792089237316195423570985008687907853269984665640564039457584007913129639935".into(),
                unlimited: true });
    }

    #[test]
    fn rejects_noncanonical_addresses_unknown_selectors_and_trailing_data() {
        let token = [0x11; 20];
        let mut bad_address = TRANSFER.to_vec();
        bad_address.extend([1u8; 12]);
        bad_address.extend([0x22; 20]);
        bad_address.extend([0u8; 32]);
        assert_eq!(decode_erc20_effect(&token, &bad_address), Err(Erc20DecodeError::NonCanonicalAddress));
        assert_eq!(decode_erc20_effect(&token, &[0xde, 0xad, 0xbe, 0xef]), Err(Erc20DecodeError::UnsupportedSelector));
        let mut trailing = TRANSFER.to_vec();
        trailing.extend(word_address([0x22; 20]));
        trailing.extend([0u8; 32]);
        trailing.push(0);
        assert_eq!(decode_erc20_effect(&token, &trailing), Err(Erc20DecodeError::InvalidCalldataLength));
    }
}
