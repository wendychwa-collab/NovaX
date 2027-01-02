#![forbid(unsafe_code)]

//! NovaX Vault Derivation Profile v1 (Scheme A).
//!
//! This module derives public addresses from the 32-byte NXMS Vault root.
//! Secret keys never leave this module. The C ABI remains fail-closed until
//! independent KATs, transaction signing, native authorization and platform
//! parity gates are complete.

use bip32::secp256k1::{elliptic_curve::{ff::PrimeField, sec1::ToEncodedPoint}, FieldBytes, Scalar, SecretKey};
use bech32::{ToBase32, Variant};
use ed25519_dalek::SigningKey as Ed25519SigningKey;
use hmac::{Hmac, Mac};
use ripemd::Ripemd160;
use sha2::{Digest, Sha256, Sha512};
use sha3::Keccak256;
use zeroize::{Zeroize, Zeroizing};

type HmacSha512 = Hmac<Sha512>;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum DerivationChain {
    Ethereum,
    BnbSmartChain,
    Tron,
    Bitcoin,
    Solana,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum DerivationNetwork {
    EthereumSepolia,
    BnbTestnet,
    TronShasta,
    BitcoinTestnet,
    SolanaDevnet,
}

#[derive(Debug, Clone, Copy, Eq, PartialEq)]
pub enum DerivationError {
    InvalidAccountIndex,
    WrongNetwork,
    InvalidChildKey,
    EncodingFailure,
    InvalidRoot,
}

const HARDENED: u32 = 1 << 31;

fn secp_path(chain: DerivationChain, account: u32) -> Result<String, DerivationError> {
    if account >= HARDENED { return Err(DerivationError::InvalidAccountIndex); }
    let path = match chain {
        DerivationChain::Ethereum | DerivationChain::BnbSmartChain =>
            format!("m/44'/60'/{account}'/0/0"),
        DerivationChain::Tron => format!("m/44'/195'/{account}'/0/0"),
        DerivationChain::Bitcoin => format!("m/84'/1'/{account}'/0/0"),
        DerivationChain::Solana => return Err(DerivationError::InvalidChildKey),
    };
    Ok(path)
}

fn check_network(chain: DerivationChain, network: DerivationNetwork) -> Result<(), DerivationError> {
    let valid = matches!(
        (chain, network),
        (DerivationChain::Ethereum, DerivationNetwork::EthereumSepolia)
            | (DerivationChain::BnbSmartChain, DerivationNetwork::BnbTestnet)
            | (DerivationChain::Tron, DerivationNetwork::TronShasta)
            | (DerivationChain::Bitcoin, DerivationNetwork::BitcoinTestnet)
            | (DerivationChain::Solana, DerivationNetwork::SolanaDevnet)
    );
    if valid { Ok(()) } else { Err(DerivationError::WrongNetwork) }
}

fn derive_secp_secret(root: &[u8; 32], chain: DerivationChain, account: u32)
    -> Result<Zeroizing<[u8; 32]>, DerivationError>
{
    let path_text = secp_path(chain, account)?;
    // Parse the fixed BIP-44 path into child indices without retaining an
    // ExtendedPrivateKey object whose chain-code field is not wipeable.
    let mut indices = Vec::with_capacity(5);
    for component in path_text.split('/').skip(1) {
        let hardened = component.ends_with('\'');
        let number = component.trim_end_matches('\'')
            .parse::<u32>().map_err(|_| DerivationError::InvalidChildKey)?;
        if number >= HARDENED { return Err(DerivationError::InvalidAccountIndex); }
        indices.push(if hardened { number | HARDENED } else { number });
    }
    if indices.len() != 5 { return Err(DerivationError::InvalidChildKey); }

    // Scheme A: VaultRoot is used directly as the BIP-32 seed. Every secret
    // byte buffer (master output, private scalar, chain code, child data and
    // HMAC output) is held in Zeroizing storage. k256 SecretKey also wipes
    // its scalar on Drop. This avoids bip32::XPrv's non-zeroizing chain-code
    // metadata and its internal HMAC scratch buffers.
    let mut master_mac = HmacSha512::new_from_slice(b"Bitcoin seed")
        .map_err(|_| DerivationError::InvalidRoot)?;
    master_mac.update(root);
    let mut master = Zeroizing::new(master_mac.finalize().into_bytes());
    let mut key = Zeroizing::new([0u8; 32]);
    let mut chain_code = Zeroizing::new([0u8; 32]);
    key.copy_from_slice(&master[..32]);
    chain_code.copy_from_slice(&master[32..]);
    master.zeroize();

    for index in indices {
        let mut data = Zeroizing::new([0u8; 37]);
        if index & HARDENED != 0 {
            data[0] = 0;
            data[1..33].copy_from_slice(key.as_ref());
        } else {
            let parent = SecretKey::from_slice(key.as_ref())
                .map_err(|_| DerivationError::InvalidChildKey)?;
            let public = parent.public_key().to_encoded_point(true);
            data[..33].copy_from_slice(public.as_bytes());
            drop(parent);
        }
        data[33..37].copy_from_slice(&index.to_be_bytes());

        let mut child_mac = HmacSha512::new_from_slice(chain_code.as_ref())
            .map_err(|_| DerivationError::InvalidChildKey)?;
        child_mac.update(data.as_ref());
        let mut digest = Zeroizing::new(child_mac.finalize().into_bytes());
        let mut tweak_bytes = Zeroizing::new([0u8; 32]);
        tweak_bytes.copy_from_slice(&digest[..32]);
        let mut tweak_field = Zeroizing::new(FieldBytes::default());
        tweak_field.copy_from_slice(tweak_bytes.as_ref());
        let tweak = Zeroizing::new(
            Option::<Scalar>::from(Scalar::from_repr(*tweak_field))
                .ok_or(DerivationError::InvalidChildKey)?
        );
        let parent = SecretKey::from_slice(key.as_ref())
            .map_err(|_| DerivationError::InvalidChildKey)?;
        let parent_scalar = Zeroizing::new(*parent.to_nonzero_scalar());
        let child_scalar = Zeroizing::new(*parent_scalar + *tweak);
        let child_bytes = Zeroizing::new(child_scalar.to_repr());
        let child = SecretKey::from_bytes(&child_bytes)
            .map_err(|_| DerivationError::InvalidChildKey)?;
        let child_bytes = Zeroizing::new(child.to_bytes());
        key.copy_from_slice(child_bytes.as_ref());
        chain_code.copy_from_slice(&digest[32..]);
        digest.zeroize();
        tweak_bytes.zeroize();
        data.zeroize();
        drop(parent);
        drop(child);
    }

    let final_key = SecretKey::from_slice(key.as_ref())
        .map_err(|_| DerivationError::InvalidChildKey)?;
    drop(final_key);
    Ok(Zeroizing::new(*key))
}

fn derive_secp_public(root: &[u8; 32], chain: DerivationChain, account: u32)
    -> Result<([u8; 33], [u8; 65]), DerivationError>
{
    let secret = derive_secp_secret(root, chain, account)?;
    let key = SecretKey::from_slice(secret.as_ref())
        .map_err(|_| DerivationError::InvalidChildKey)?;
    let public = key.public_key();
    let compressed = public.to_encoded_point(true);
    let uncompressed = public.to_encoded_point(false);
    let mut compressed_out = [0u8; 33];
    let mut uncompressed_out = [0u8; 65];
    compressed_out.copy_from_slice(compressed.as_bytes());
    uncompressed_out.copy_from_slice(uncompressed.as_bytes());
    Ok((compressed_out, uncompressed_out))
}

/// Derive an EVM child key inside the Rust Vault boundary. The returned
/// Zeroizing buffer is crate-private and must never cross FFI/JS/WDK.
pub(crate) fn derive_evm_child_secret(
    root: &[u8; 32], chain: DerivationChain, account: u32,
) -> Result<Zeroizing<[u8; 32]>, DerivationError> {
    if !matches!(chain, DerivationChain::Ethereum | DerivationChain::BnbSmartChain) {
        return Err(DerivationError::InvalidChildKey);
    }
    derive_secp_secret(root, chain, account)
}

fn derive_solana_public(root: &[u8; 32], account: u32) -> Result<[u8; 32], DerivationError> {
    if account >= HARDENED { return Err(DerivationError::InvalidAccountIndex); }
    // SLIP-0010 Ed25519 master key: HMAC-SHA512("ed25519 seed", VaultRoot).
    let mut mac = HmacSha512::new_from_slice(b"ed25519 seed")
        .map_err(|_| DerivationError::InvalidRoot)?;
    mac.update(root);
    let mut master = Zeroizing::new(mac.finalize().into_bytes());
    let mut key = Zeroizing::new([0u8; 32]);
    let mut chain_code = Zeroizing::new([0u8; 32]);
    key.copy_from_slice(&master[..32]);
    chain_code.copy_from_slice(&master[32..]);
    master.zeroize();

    // All children in the frozen Solana path are hardened:
    // m/44'/501'/accountIndex'/0'.
    for index in [44u32, 501u32, account, 0u32] {
        // Zeroizing covers every exit path, including HMAC setup failures.
        let mut data = Zeroizing::new([0u8; 37]);
        data[0] = 0;
        data[1..33].copy_from_slice(key.as_ref());
        data[33..37].copy_from_slice(&(index | HARDENED).to_be_bytes());
        let mut child_mac = HmacSha512::new_from_slice(chain_code.as_ref())
            .map_err(|_| DerivationError::InvalidChildKey)?;
        child_mac.update(data.as_ref());
        let mut child = Zeroizing::new(child_mac.finalize().into_bytes());
        key.copy_from_slice(&child[..32]);
        chain_code.copy_from_slice(&child[32..]);
        child.zeroize();
        // The data buffer is wiped on success and automatically on every error path.
    }
    let signing = Ed25519SigningKey::from_bytes(&*key);
    let public = signing.verifying_key().to_bytes();
    drop(signing); // ed25519-dalek clears the secret key on Drop when zeroize is enabled.
    Ok(public)
}

fn hex_lower(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        out.push(HEX[(byte >> 4) as usize] as char);
        out.push(HEX[(byte & 0x0f) as usize] as char);
    }
    out
}

fn eip55_address(uncompressed: &[u8; 65]) -> String {
    let hash = Keccak256::digest(&uncompressed[1..]);
    let mut address = hex_lower(&hash[12..]);
    let casing_hash = Keccak256::digest(address.as_bytes());
    let mut bytes = address.as_bytes().to_vec();
    for (i, ch) in bytes.iter_mut().enumerate() {
        if ch.is_ascii_alphabetic() {
            let nibble = if i % 2 == 0 { casing_hash[i / 2] >> 4 } else { casing_hash[i / 2] & 0x0f };
            if nibble >= 8 { *ch = ch.to_ascii_uppercase(); }
        }
    }
    address.zeroize();
    format!("0x{}", String::from_utf8(bytes).expect("ASCII hex"))
}

fn tron_address(uncompressed: &[u8; 65]) -> Result<String, DerivationError> {
    let hash = Keccak256::digest(&uncompressed[1..]);
    let mut payload = [0u8; 21];
    payload[0] = 0x41;
    payload[1..].copy_from_slice(&hash[12..]);
    Ok(bs58::encode(payload).with_check().into_string())
}

fn bitcoin_testnet_address(compressed: &[u8; 33]) -> Result<String, DerivationError> {
    let sha = Sha256::digest(compressed);
    let witness_program = Ripemd160::digest(sha);
    let mut data = Vec::with_capacity(33);
    data.push(bech32::u5::try_from_u8(0).map_err(|_| DerivationError::EncodingFailure)?);
    data.extend(witness_program.to_base32());
    bech32::encode("tb", data, Variant::Bech32)
        .map_err(|_| DerivationError::EncodingFailure)
}

pub fn derive_public_address(
    root: &[u8; 32],
    chain: DerivationChain,
    network: DerivationNetwork,
    account_index: u32,
) -> Result<String, DerivationError> {
    check_network(chain, network)?;
    if chain == DerivationChain::Solana {
        let public = derive_solana_public(root, account_index)?;
        return Ok(bs58::encode(public).into_string());
    }
    let (compressed, uncompressed) = derive_secp_public(root, chain, account_index)?;
    match chain {
        DerivationChain::Ethereum | DerivationChain::BnbSmartChain =>
            Ok(eip55_address(&uncompressed)),
        DerivationChain::Tron => tron_address(&uncompressed),
        DerivationChain::Bitcoin => bitcoin_testnet_address(&compressed),
        DerivationChain::Solana => unreachable!(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture_root() -> [u8; 32] {
        core::array::from_fn(|i| (i as u8).wrapping_mul(17).wrapping_add(3))
    }

    #[test]
    fn eth_and_bnb_share_scheme_a_address_for_same_root_and_account() {
        let root = fixture_root();
        let eth = derive_public_address(&root, DerivationChain::Ethereum,
            DerivationNetwork::EthereumSepolia, 0).unwrap();
        let bnb = derive_public_address(&root, DerivationChain::BnbSmartChain,
            DerivationNetwork::BnbTestnet, 0).unwrap();
        assert_eq!(eth, bnb);
        assert!(eth.starts_with("0x"));
        assert_eq!(eth.len(), 42);
    }

    #[test]
    fn five_chain_addresses_have_expected_encoding_shapes() {
        let root = fixture_root();
        let eth = derive_public_address(&root, DerivationChain::Ethereum, DerivationNetwork::EthereumSepolia, 7).unwrap();
        let tron = derive_public_address(&root, DerivationChain::Tron, DerivationNetwork::TronShasta, 7).unwrap();
        let btc = derive_public_address(&root, DerivationChain::Bitcoin, DerivationNetwork::BitcoinTestnet, 7).unwrap();
        let sol = derive_public_address(&root, DerivationChain::Solana, DerivationNetwork::SolanaDevnet, 7).unwrap();
        assert_eq!(eth.len(), 42);
        assert!(tron.starts_with('T'));
        assert!(btc.starts_with("tb1q"));
        assert_eq!(bs58::decode(&sol).into_vec().unwrap().len(), 32);
        assert_ne!(eth, tron);
        assert_ne!(eth, btc);
        assert_ne!(eth, sol);
    }

    #[test]
    fn wrong_network_and_hardened_account_overflow_are_rejected() {
        let root = fixture_root();
        assert_eq!(
            derive_public_address(&root, DerivationChain::Bitcoin, DerivationNetwork::EthereumSepolia, 0),
            Err(DerivationError::WrongNetwork)
        );
        assert_eq!(
            derive_public_address(&root, DerivationChain::Ethereum, DerivationNetwork::EthereumSepolia, HARDENED),
            Err(DerivationError::InvalidAccountIndex)
        );
    }

    #[test]
    fn scheme_a_known_answer_vector_root_00_to_1f_account_zero() {
        let root: [u8; 32] = core::array::from_fn(|i| i as u8);
        let vectors = [
            (DerivationChain::Ethereum, DerivationNetwork::EthereumSepolia,
                "0x919538116b4F25f1CE01429fd9Ed7964556bf565"),
            (DerivationChain::BnbSmartChain, DerivationNetwork::BnbTestnet,
                "0x919538116b4F25f1CE01429fd9Ed7964556bf565"),
            (DerivationChain::Tron, DerivationNetwork::TronShasta,
                "TWDz8ZY4KGNzqp8sskaZUKKNkymW3TfU53"),
            (DerivationChain::Bitcoin, DerivationNetwork::BitcoinTestnet,
                "tb1q05fktjrqrr5ze7ntzukj0g0wrj5he0xmdk7a5j"),
            (DerivationChain::Solana, DerivationNetwork::SolanaDevnet,
                "CuzTwnSW4kZrTz6hGmLgfdmNDwq18nJpmJvAgDizacU1"),
        ];
        for (chain, network, expected) in vectors {
            assert_eq!(derive_public_address(&root, chain, network, 0).unwrap(), expected);
        }
    }

    #[test]
    fn account_index_changes_addresses() {
        let root = fixture_root();
        let first = derive_public_address(&root, DerivationChain::Ethereum, DerivationNetwork::EthereumSepolia, 0).unwrap();
        let second = derive_public_address(&root, DerivationChain::Ethereum, DerivationNetwork::EthereumSepolia, 1).unwrap();
        assert_ne!(first, second);
    }
}
