//! NovaX product Vault core.
//!
//! This layer composes the unmodified SLIP-0039 standard implementation with
//! NovaX five-chain address derivation and a wallet-to-many-Vault collection.
//! All root and share material remains inside the native Rust boundary.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

use core::fmt;
use std::collections::HashMap;

use hmac::{Hmac, Mac};
use novax_key_derivation::{derive_public_address, DerivationError};
pub use novax_key_derivation::{DerivationChain, DerivationNetwork};
use sha2::Sha256;
use nova_slip39_core::{share::Share, vault::VaultSession, ShareProfile};
pub use nova_slip39_core::vault::VaultSessionError;
use zeroize::Zeroizing;

type HmacSha256 = Hmac<Sha256>;
const VAULT_ID_DOMAIN: &[u8] = b"NovaX/Vault/PublicIdentifier/v1";

/// Public identifier for one independently rooted Vault.
#[derive(Clone, Copy, Eq, Hash, PartialEq)]
pub struct VaultId([u8; 16]);

impl VaultId {
    /// Construct from 16 public identifier bytes.
    pub const fn from_bytes(bytes: [u8; 16]) -> Self { Self(bytes) }

    /// Return the public identifier bytes.
    pub const fn as_bytes(&self) -> &[u8; 16] { &self.0 }

    /// Return the canonical 32-character lowercase hexadecimal representation.
    pub fn to_hex(self) -> String {
        const HEX: &[u8; 16] = b"0123456789abcdef";
        let mut output = String::with_capacity(32);
        for byte in self.0 {
            output.push(HEX[(byte >> 4) as usize] as char);
            output.push(HEX[(byte & 0x0f) as usize] as char);
        }
        output
    }
}

impl fmt::Debug for VaultId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_tuple("VaultId").field(&self.to_hex()).finish()
    }
}

/// Public local namespace for a wallet's Vault collection.
///
/// This value must be random and independent of every wallet mnemonic, seed,
/// account private key, or Vault root. It is a container label, not a secret.
#[derive(Clone, Copy, Debug, Eq, Hash, PartialEq)]
pub struct WalletScopeId([u8; 16]);

impl WalletScopeId {
    /// Construct from a previously generated public 16-byte local identifier.
    pub const fn from_bytes(bytes: [u8; 16]) -> Self { Self(bytes) }

    /// Return the public local namespace identifier.
    pub const fn as_bytes(&self) -> &[u8; 16] { &self.0 }
}

/// An approved new-Vault Member threshold profile.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct VaultProfile {
    threshold: u8,
    total_shares: u8,
}

impl VaultProfile {
    /// Validate one of NovaX's approved SLIP-0039 Member profiles.
    pub const fn new(threshold: u8, total_shares: u8) -> Result<Self, VaultCoreError> {
        if ShareProfile::new(threshold, total_shares).is_some() {
            Ok(Self { threshold, total_shares })
        } else {
            Err(VaultCoreError::UnsupportedProfile)
        }
    }

    /// Number of members required to recover this Vault.
    pub const fn threshold(self) -> u8 { self.threshold }

    /// Number of member shares issued when this Vault was created.
    pub const fn total_shares(self) -> u8 { self.total_shares }

    /// Whether NovaX Pro is required to issue this profile.
    pub const fn requires_pro(self) -> bool {
        matches!((self.threshold, self.total_shares), (3, 5) | (5, 5) | (5, 8) | (8, 8))
    }
}

/// Errors from the product-level Vault core.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum VaultCoreError {
    /// The requested new-Vault profile is not on NovaX's allowlist.
    UnsupportedProfile,
    /// The native SLIP-0039 session operation failed.
    Session(VaultSessionError),
    /// Five-chain address derivation failed.
    Derivation(DerivationError),
    /// A native allocation could not reserve collection capacity.
    AllocationFailure,
    /// A restored or newly created Vault identifier already exists in this wallet.
    DuplicateVault,
    /// The internal Vault identifier could not be derived.
    IdentifierDerivationFailure,
}

impl From<VaultSessionError> for VaultCoreError {
    fn from(value: VaultSessionError) -> Self { Self::Session(value) }
}

impl From<DerivationError> for VaultCoreError {
    fn from(value: DerivationError) -> Self { Self::Derivation(value) }
}

/// One independent Vault root and its original SLIP-0039 share ceremony.
pub struct VaultInstance {
    id: VaultId,
    session: VaultSession,
    issuance_profile: Option<VaultProfile>,
    recovery_threshold: u8,
}

impl VaultInstance {
    /// Create a new independent Vault with one standard SLIP-0039 group.
    ///
    /// The product Group threshold is fixed at 1-of-1; the supplied values
    /// configure the Member threshold. The root is newly generated in Rust.
    pub fn create(
        threshold: u8,
        total_shares: u8,
        iteration_exponent: u8,
    ) -> Result<Self, VaultCoreError> {
        let profile = VaultProfile::new(threshold, total_shares)?;
        let session = VaultSession::create(threshold, total_shares, iteration_exponent)?;
        let id = derive_vault_id(&session)?;
        Ok(Self {
            id,
            session,
            issuance_profile: Some(profile),
            recovery_threshold: threshold,
        })
    }

    /// Restore a Vault from original standard SLIP-0039 share mnemonics only.
    ///
    /// The standard share metadata carries the Member threshold but does not
    /// encode the issuance total N. Recovery therefore honors k, while the
    /// original N remains non-secret local issuance metadata.
    pub fn restore(phrases: &[&str]) -> Result<Self, VaultCoreError> {
        let first = phrases.first().ok_or(VaultCoreError::Session(
            VaultSessionError::InvalidShareCount,
        ))?;
        let first_share = Share::from_mnemonic(first)
            .map_err(|error| VaultCoreError::Session(VaultSessionError::InvalidShare(error)))?;
        validate_product_recovery_profile(
            first_share.group_threshold,
            first_share.group_count,
            first_share.group_index,
            first_share.member_threshold,
            first_share.member_index,
        )?;
        if phrases.len() != usize::from(first_share.member_threshold) {
            return Err(VaultCoreError::Session(VaultSessionError::InvalidShareCount));
        }
        for phrase in phrases.iter().skip(1) {
            let share = Share::from_mnemonic(phrase)
                .map_err(|error| VaultCoreError::Session(VaultSessionError::InvalidShare(error)))?;
            validate_product_recovery_profile(
                share.group_threshold,
                share.group_count,
                share.group_index,
                share.member_threshold,
                share.member_index,
            )?;
        }
        let session = VaultSession::restore(phrases)?;
        let id = derive_vault_id(&session)?;
        Ok(Self {
            id,
            session,
            issuance_profile: None,
            recovery_threshold: first_share.member_threshold,
        })
    }

    /// Return this Vault's stable public identifier.
    pub const fn id(&self) -> VaultId { self.id }

    /// Return the creation profile, or None when only recovered share data is available.
    pub const fn issuance_profile(&self) -> Option<VaultProfile> { self.issuance_profile }

    /// Return the Member threshold embedded in the original SLIP-0039 shares.
    pub const fn recovery_threshold(&self) -> u8 { self.recovery_threshold }

    /// Return the original issuance total N, or None after share-only recovery.
    pub const fn issued_total_shares(&self) -> Option<u8> {
        match self.issuance_profile {
            Some(profile) => Some(profile.total_shares()),
            None => None,
        }
    }

    /// Return the standard public backup identifier shared by this Vault's shares.
    pub fn backup_identifier(&self) -> Option<u16> {
        self.session.backup_identifier()
    }

    /// Return the number of shares held by this active native creation session.
    pub fn share_count(&self) -> usize { self.session.share_count() }

    /// Write one unacknowledged original share phrase into trusted native memory.
    pub fn write_share_phrase(
        &mut self,
        share_index: u8,
        output: &mut [u8],
    ) -> Result<usize, VaultCoreError> {
        Ok(self.session.write_share_phrase(share_index, output)?)
    }

    /// Acknowledge one independent share backup and disable re-export in this session.
    pub fn acknowledge_share_backup(&mut self, share_index: u8) -> Result<(), VaultCoreError> {
        Ok(self.session.acknowledge_share_backup(share_index)?)
    }

    /// Derive and return only a public address; root and child private key remain in Rust.
    pub fn derive_public_address(
        &self,
        chain: DerivationChain,
        network: DerivationNetwork,
        account_index: u32,
    ) -> Result<String, VaultCoreError> {
        let result = self.session.with_master_secret(|root| {
            derive_public_address(root, chain, network, account_index)
        })?;
        Ok(result?)
    }
}

fn validate_product_recovery_profile(
    group_threshold: u8,
    group_count: u8,
    group_index: u8,
    member_threshold: u8,
    member_index: u8,
) -> Result<(), VaultCoreError> {
    if group_threshold != 1
        || group_count != 1
        || group_index != 0
        || member_index >= 8
        || ShareProfile::new(member_threshold, member_threshold).is_none()
    {
        return Err(VaultCoreError::UnsupportedProfile);
    }
    Ok(())
}

fn derive_vault_id(session: &VaultSession) -> Result<VaultId, VaultCoreError> {
    session.with_master_secret(|root| {
        let mut mac = HmacSha256::new_from_slice(root)
            .map_err(|_| VaultCoreError::IdentifierDerivationFailure)?;
        mac.update(VAULT_ID_DOMAIN);
        let digest = Zeroizing::new(mac.finalize().into_bytes());
        let mut identifier = [0u8; 16];
        identifier.copy_from_slice(&digest[..16]);
        Ok(VaultId(identifier))
    })?
}

/// In-memory collection of independent Vaults belonging to one wallet namespace.
///
/// The collection has no fixed N. Persistent application storage should retain
/// only the public WalletScopeId, VaultId, and non-secret display metadata;
/// native roots and shares must never be persisted by this collection.
pub struct WalletVaultCollection {
    wallet_scope: WalletScopeId,
    vaults: HashMap<VaultId, VaultInstance>,
}

impl WalletVaultCollection {
    /// Create an empty collection for one public local wallet namespace.
    pub fn new(wallet_scope: WalletScopeId) -> Self {
        Self { wallet_scope, vaults: HashMap::new() }
    }

    /// Return the public local namespace identifier.
    pub const fn wallet_scope(&self) -> WalletScopeId { self.wallet_scope }

    /// Create and attach one newly rooted Vault to this wallet collection.
    pub fn create_vault(
        &mut self,
        threshold: u8,
        total_shares: u8,
        iteration_exponent: u8,
    ) -> Result<VaultId, VaultCoreError> {
        let instance = VaultInstance::create(threshold, total_shares, iteration_exponent)?;
        self.insert(instance)
    }

    /// Restore an independent Vault from its original SLIP-0039 shares and attach it here.
    pub fn restore_vault(&mut self, phrases: &[&str]) -> Result<VaultId, VaultCoreError> {
        let instance = VaultInstance::restore(phrases)?;
        self.insert(instance)
    }

    fn insert(&mut self, instance: VaultInstance) -> Result<VaultId, VaultCoreError> {
        let id = instance.id();
        if self.vaults.contains_key(&id) {
            return Err(VaultCoreError::DuplicateVault);
        }
        self.vaults.try_reserve(1).map_err(|_| VaultCoreError::AllocationFailure)?;
        self.vaults.insert(id, instance);
        Ok(id)
    }

    /// Borrow one Vault by its stable public identifier.
    pub fn get(&self, id: VaultId) -> Option<&VaultInstance> { self.vaults.get(&id) }

    /// Mutably borrow one Vault by its stable public identifier.
    pub fn get_mut(&mut self, id: VaultId) -> Option<&mut VaultInstance> {
        self.vaults.get_mut(&id)
    }

    /// Remove and zeroize one active in-memory Vault session.
    pub fn remove(&mut self, id: VaultId) -> bool { self.vaults.remove(&id).is_some() }

    /// Number of active Vault instances in this wallet collection.
    pub fn len(&self) -> usize { self.vaults.len() }

    /// Whether this wallet collection currently has no active Vault instances.
    pub fn is_empty(&self) -> bool { self.vaults.is_empty() }

    /// Iterate over this wallet collection's public Vault identifiers.
    pub fn ids(&self) -> impl Iterator<Item = VaultId> + '_ {
        self.vaults.keys().copied()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use zeroize::{Zeroize, Zeroizing};

    fn collect_phrases(instance: &mut VaultInstance, indexes: &[u8]) -> Vec<Zeroizing<String>> {
        let mut buffer = Zeroizing::new([0u8; 512]);
        let mut phrases = Vec::with_capacity(indexes.len());
        for index in indexes {
            let length = instance.write_share_phrase(*index, buffer.as_mut()).expect("write phrase");
            let phrase = core::str::from_utf8(&buffer[..length]).expect("UTF-8 phrase");
            phrases.push(Zeroizing::new(phrase.to_owned()));
            buffer[..length].zeroize();
            instance.acknowledge_share_backup(*index).expect("acknowledge phrase");
        }
        phrases
    }

    fn five_addresses(instance: &VaultInstance) -> [String; 5] {
        use DerivationChain::*;
        use DerivationNetwork::*;
        [
            instance.derive_public_address(Ethereum, EthereumSepolia, 0).unwrap(),
            instance.derive_public_address(BnbSmartChain, BnbTestnet, 0).unwrap(),
            instance.derive_public_address(Tron, TronShasta, 0).unwrap(),
            instance.derive_public_address(Bitcoin, BitcoinTestnet, 0).unwrap(),
            instance.derive_public_address(Solana, SolanaDevnet, 0).unwrap(),
        ]
    }

    #[test]
    fn issuance_metadata_is_preserved_on_create_but_original_n_is_unknown_after_restore() {
        let created = VaultInstance::create(2, 3, 1).unwrap();
        assert_eq!(created.issued_total_shares(), Some(3));
        let original_identifier = created.backup_identifier().unwrap();
        assert!(original_identifier < 32768);

        let mut phrases = Vec::new();
        let mut buffer = [0u8; 512];
        for index in 0..2 {
            let length = {
                let mut vault = VaultInstance::create(2, 3, 1).unwrap();
                // This per-vault temporary only checks the new getter's public metadata
                // separately; recovery shares below are collected from one source Vault.
                vault.write_share_phrase(index, &mut buffer).unwrap()
            };
            phrases.push(String::from_utf8(buffer[..length].to_vec()).unwrap());
        }
        let refs: Vec<&str> = phrases.iter().map(String::as_str).collect();
        let restored = VaultInstance::restore(&refs);
        assert!(restored.is_err(), "shares from independent roots must not mix");

        let mut source = VaultInstance::create(2, 3, 1).unwrap();
        let mut source_phrases = Vec::new();
        for index in 0..2 {
            let length = source.write_share_phrase(index, &mut buffer).unwrap();
            source_phrases.push(String::from_utf8(buffer[..length].to_vec()).unwrap());
            source.acknowledge_share_backup(index).unwrap();
        }
        let source_id = source.backup_identifier().unwrap();
        let source_ref: Vec<&str> = source_phrases.iter().map(String::as_str).collect();
        let recovered = VaultInstance::restore(&source_ref).unwrap();
        assert_eq!(recovered.issued_total_shares(), None);
        assert_eq!(recovered.recovery_threshold(), 2);
        assert_eq!(recovered.backup_identifier(), Some(source_id));
    }

    #[test]
    fn recovery_product_profile_requires_single_group_and_an_approved_member_threshold() {
        for threshold in [1, 2, 3, 5, 8] {
            assert_eq!(validate_product_recovery_profile(1, 1, 0, threshold, 0), Ok(()));
        }
        assert_eq!(
            validate_product_recovery_profile(2, 2, 0, 2, 0),
            Err(VaultCoreError::UnsupportedProfile)
        );
        assert_eq!(
            validate_product_recovery_profile(1, 2, 0, 2, 0),
            Err(VaultCoreError::UnsupportedProfile)
        );
        assert_eq!(
            validate_product_recovery_profile(1, 1, 1, 2, 0),
            Err(VaultCoreError::UnsupportedProfile)
        );
        assert_eq!(
            validate_product_recovery_profile(1, 1, 0, 4, 0),
            Err(VaultCoreError::UnsupportedProfile)
        );
        assert_eq!(
            validate_product_recovery_profile(1, 1, 0, 2, 8),
            Err(VaultCoreError::UnsupportedProfile)
        );
    }

    #[test]
    fn approved_member_profiles_include_singleton_and_pair_profiles() {
        for (threshold, total) in [(1, 1), (2, 2), (2, 3), (3, 3), (3, 5), (5, 5), (5, 8), (8, 8)] {
            assert!(VaultProfile::new(threshold, total).is_ok());
        }
        for (threshold, total) in [(1, 2), (2, 4), (4, 5), (0, 1), (9, 9)] {
            assert_eq!(VaultProfile::new(threshold, total), Err(VaultCoreError::UnsupportedProfile));
        }
    }

    #[test]
    fn all_eight_profiles_create_33_word_shares_and_restore_from_exact_k() {
        let profiles = [(1, 1), (2, 2), (2, 3), (3, 3), (3, 5), (5, 5), (5, 8), (8, 8)];
        for (threshold, total) in profiles {
            let mut original = VaultInstance::create(threshold, total, 1)
                .expect("approved product profile must create");
            let original_id = original.id();
            let original_addresses = five_addresses(&original);
            let indexes: Vec<u8> = (0..threshold).collect();
            let phrases = collect_phrases(&mut original, &indexes);
            assert_eq!(phrases.len(), usize::from(threshold));

            for phrase in &phrases {
                let share = Share::from_mnemonic(phrase.as_str())
                    .expect("created phrase must be standard SLIP-0039");
                assert_eq!(share.group_threshold, 1);
                assert_eq!(share.group_count, 1);
                assert_eq!(share.group_index, 0);
                assert_eq!(share.member_threshold, threshold);
                assert_eq!(share.to_mnemonic().unwrap().split_whitespace().count(), 33);
            }

            let phrase_refs: Vec<&str> = phrases.iter().map(|value| value.as_str()).collect();
            let restored = VaultInstance::restore(&phrase_refs)
                .expect("exact k original shares must restore the product Vault");
            assert_eq!(restored.id(), original_id);
            assert_eq!(restored.recovery_threshold(), threshold);
            assert_eq!(five_addresses(&restored), original_addresses);
        }
    }

    #[test]
    fn one_wallet_scope_can_hold_n_independent_vaults() {
        let scope = WalletScopeId::from_bytes([0x42; 16]);
        let mut collection = WalletVaultCollection::new(scope);
        let mut ids = Vec::new();
        let mut addresses = Vec::new();

        for _ in 0..4 {
            let id = collection.create_vault(2, 3, 1).expect("create independent Vault");
            ids.push(id);
            addresses.push(five_addresses(collection.get(id).expect("stored Vault")));
        }

        assert_eq!(collection.len(), 4);
        assert!(ids.iter().all(|id| collection.get(*id).is_some()));
        for left in 0..ids.len() {
            for right in (left + 1)..ids.len() {
                assert_ne!(ids[left], ids[right]);
                for chain_index in 0..5 {
                    assert_ne!(
                        addresses[left][chain_index],
                        addresses[right][chain_index],
                        "independent Vault roots must differ on every supported chain"
                    );
                }
            }
        }
        assert_eq!(collection.wallet_scope(), scope);
    }

    #[test]
    fn restore_reconstructs_the_same_vault_identity_and_five_addresses() {
        let mut original = VaultInstance::create(2, 3, 1).expect("create original");
        let original_id = original.id();
        let original_addresses = five_addresses(&original);
        let phrases = collect_phrases(&mut original, &[0, 1]);
        let phrase_refs: Vec<&str> = phrases.iter().map(|value| value.as_str()).collect();

        let restored = VaultInstance::restore(&phrase_refs).expect("restore original SLIP-0039 Vault");
        assert_eq!(restored.id(), original_id);
        assert_eq!(restored.recovery_threshold(), 2);
        assert_eq!(five_addresses(&restored), original_addresses);
    }

    #[test]
    fn separate_wallet_scopes_cannot_see_each_others_vaults() {
        let wallet_a = WalletScopeId::from_bytes([0xa1; 16]);
        let wallet_b = WalletScopeId::from_bytes([0xb2; 16]);
        let mut collection_a = WalletVaultCollection::new(wallet_a);
        let mut collection_b = WalletVaultCollection::new(wallet_b);

        let a1 = collection_a.create_vault(2, 3, 1).expect("wallet A Vault 1");
        let a2 = collection_a.create_vault(2, 3, 1).expect("wallet A Vault 2");
        let b1 = collection_b.create_vault(2, 3, 1).expect("wallet B Vault 1");

        assert_eq!(collection_a.len(), 2);
        assert_eq!(collection_b.len(), 1);
        assert!(collection_a.get(a1).is_some());
        assert!(collection_a.get(a2).is_some());
        assert!(collection_a.get(b1).is_none());
        assert!(collection_b.get(b1).is_some());
        assert!(collection_b.get(a1).is_none());
        assert_ne!(collection_a.wallet_scope(), collection_b.wallet_scope());
    }

    #[test]
    fn deleting_one_vault_does_not_remove_sibling_vaults() {
        let scope = WalletScopeId::from_bytes([0xc3; 16]);
        let mut collection = WalletVaultCollection::new(scope);
        let first = collection.create_vault(2, 3, 1).expect("first Vault");
        let second = collection.create_vault(3, 5, 1).expect("second Vault");
        let third = collection.create_vault(1, 1, 1).expect("third Vault");

        assert!(collection.remove(second));
        assert_eq!(collection.len(), 2);
        assert!(collection.get(first).is_some());
        assert!(collection.get(second).is_none());
        assert!(collection.get(third).is_some());
    }

    #[test]
    fn restored_vault_can_be_attached_to_a_wallet_without_using_wallet_secrets() {
        let scope = WalletScopeId::from_bytes([0x24; 16]);
        let mut original = VaultInstance::create(2, 3, 1).expect("create original");
        let id = original.id();
        let phrases = collect_phrases(&mut original, &[0, 1]);
        let phrase_refs: Vec<&str> = phrases.iter().map(|value| value.as_str()).collect();

        let mut collection = WalletVaultCollection::new(scope);
        assert_eq!(collection.restore_vault(&phrase_refs).expect("attach restored Vault"), id);
        assert_eq!(collection.len(), 1);
    }
}
