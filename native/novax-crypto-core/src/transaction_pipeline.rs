//! Transaction review and single-use authorization primitives.
//!
//! This module deliberately does not parse chain payloads or sign transactions.
//! Chain-specific parsers must produce a validated `ParsedTransaction`; native
//! review consumes its immutable facts. Shield data is advisory and is excluded
//! from the transaction-integrity digest. The signer must re-parse the payload
//! and compare this digest immediately before signing.

use sha2::{Digest, Sha256};
use std::time::{Duration, Instant};
use zeroize::Zeroize;

const REVIEW_DOMAIN: &[u8] = b"NovaX/transaction-review/v1\0";
const AUTH_DOMAIN: &[u8] = b"NovaX/one-time-authorization/v1\0";
pub const MAX_AUTHORIZATION_TTL: Duration = Duration::from_secs(90);

#[derive(Clone, Copy, Debug, Eq, PartialEq, Hash)]
#[repr(u32)]
pub enum TransactionChain {
    Ethereum = 1,
    BnbSmartChain = 2,
    Tron = 3,
    Bitcoin = 4,
    Solana = 5,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ReviewError {
    InvalidNetwork,
    InvalidAccount,
    EmptyProtocolDigest,
    InvalidAmount,
    InvalidFee,
    InvalidRecipient,
    Expired,
    BindingMismatch,
    AlreadyConsumed,
    RandomnessFailure,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TransactionFacts {
    pub chain: TransactionChain,
    /// Protocol/network discriminator: EVM chain ID, TRON network profile,
    /// Bitcoin network magic/profile, or Solana cluster identifier.
    pub network_id: u64,
    pub account_index: u32,
    /// Canonical protocol signing digest, computed by the chain parser.
    pub protocol_digest: [u8; 32],
    /// Canonical recipient/primary destination bytes; chain-specific validation
    /// and display formatting are performed by the parser adapter.
    pub recipient: Vec<u8>,
    /// Unsigned base-10 integer strings in the chain's smallest unit.
    pub amount_atomic: String,
    pub fee_atomic: String,
    /// Canonical chain-specific nonce/sequence/UTXO commitment/message context.
    pub replay_context: Vec<u8>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ParsedTransaction {
    facts: TransactionFacts,
    review_effects: Vec<String>,
    review_digest: [u8; 32],
}

impl ParsedTransaction {
    /// Called only by a successful protocol-specific parser after strict
    /// canonical decoding and network/account/field validation.
    pub(crate) fn from_validated_facts(facts: TransactionFacts) -> Result<Self, ReviewError> {
        Self::from_validated_facts_with_effects(facts, Vec::new())
    }

    /// Add fully decoded, user-visible effects to the immutable review digest.
    /// Callers must provide canonical ASCII records produced by a strict parser.
    pub(crate) fn from_validated_facts_with_effects(
        facts: TransactionFacts,
        review_effects: Vec<String>,
    ) -> Result<Self, ReviewError> {
        validate_facts(&facts)?;
        if review_effects.len() > 32 || review_effects.iter().any(|e| e.is_empty() || e.len() > 2048 || !e.is_ascii()) {
            return Err(ReviewError::InvalidRecipient);
        }
        let review_digest = canonical_review_digest_with_effects(&facts, &review_effects);
        Ok(Self { facts, review_effects, review_digest })
    }

    pub fn facts(&self) -> &TransactionFacts { &self.facts }
    pub fn review_effects(&self) -> &[String] { &self.review_effects }
    pub fn review_digest(&self) -> &[u8; 32] { &self.review_digest }

    /// Recompute after parsing again immediately before authorization consumption.
    pub fn matches_reparsed(&self, reparsed: &ParsedTransaction) -> bool {
        self.review_digest == reparsed.review_digest && self.facts == reparsed.facts
    }
}

fn validate_facts(f: &TransactionFacts) -> Result<(), ReviewError> {
    if f.network_id == 0 { return Err(ReviewError::InvalidNetwork); }
    if f.account_index >= (1 << 31) { return Err(ReviewError::InvalidAccount); }
    if f.protocol_digest.iter().all(|b| *b == 0) { return Err(ReviewError::EmptyProtocolDigest); }
    if f.recipient.is_empty() || f.recipient.len() > 128 { return Err(ReviewError::InvalidRecipient); }
    validate_atomic(&f.amount_atomic).map_err(|_| ReviewError::InvalidAmount)?;
    validate_atomic(&f.fee_atomic).map_err(|_| ReviewError::InvalidFee)?;
    if f.replay_context.is_empty() || f.replay_context.len() > 4096 {
        return Err(ReviewError::InvalidNetwork);
    }
    Ok(())
}

fn validate_atomic(value: &str) -> Result<(), ()> {
    if value.is_empty() || value.len() > 78 || (value.len() > 1 && value.starts_with('0')) ||
        !value.bytes().all(|b| b.is_ascii_digit()) { return Err(()); }
    Ok(())
}

fn hash_field(hasher: &mut Sha256, value: &[u8]) {
    hasher.update((value.len() as u64).to_be_bytes());
    hasher.update(value);
}

fn canonical_review_digest_with_effects(f: &TransactionFacts, effects: &[String]) -> [u8; 32] {
    let mut h = Sha256::new();
    h.update(REVIEW_DOMAIN);
    h.update((f.chain as u32).to_be_bytes());
    h.update(f.network_id.to_be_bytes());
    h.update(f.account_index.to_be_bytes());
    h.update(f.protocol_digest);
    hash_field(&mut h, &f.recipient);
    hash_field(&mut h, f.amount_atomic.as_bytes());
    hash_field(&mut h, f.fee_atomic.as_bytes());
    hash_field(&mut h, &f.replay_context);
    h.update((effects.len() as u32).to_be_bytes());
    for effect in effects { hash_field(&mut h, effect.as_bytes()); }
    h.finalize().into()
}

/// Shield is intentionally not part of the integrity digest and cannot create
/// or revoke signing authorization. It is rendered as advisory UI data only.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ShieldAdvisory {
    pub severity: u8,
    pub risk_codes: Vec<String>,
    pub explanation: String,
    pub source: String,
}

impl ShieldAdvisory {
    pub fn validate_display_fields(&self) -> bool {
        self.severity <= 4 && self.risk_codes.len() <= 64 &&
            self.risk_codes.iter().all(|s| !s.is_empty() && s.len() <= 64) &&
            self.explanation.len() <= 4096 && self.source.len() <= 256
    }
}

/// Opaque evidence that the platform-native three-segment verifier succeeded.
/// Its constructor is crate-private so JS/WDK cannot manufacture a proof.
/// The platform adapter must validate all three segments natively before
/// creating this value; no segment or verifier material belongs in this type.
pub struct NativeCredentialProof {
    _verified_at: Instant,
}

#[cfg(test)]
impl NativeCredentialProof {
    pub(crate) fn for_test() -> Self { Self { _verified_at: Instant::now() } }
}
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AuthorizationBinding {
    pub session_id: u64,
    pub chain: TransactionChain,
    pub network_id: u64,
    pub account_index: u32,
    pub review_digest: [u8; 32],
    pub nonce: [u8; 32],
}

impl Drop for AuthorizationBinding {
    fn drop(&mut self) {
        self.nonce.zeroize();
        self.review_digest.zeroize();
    }
}

pub struct OneTimeAuthorization {
    binding: AuthorizationBinding,
    expires_at: Instant,
    consumed: bool,
}
impl OneTimeAuthorization {
    pub fn issue(
        session_id: u64,
        parsed: &ParsedTransaction,
        _proof: NativeCredentialProof,
        ttl: Duration,
    ) -> Result<Self, ReviewError> {
        if session_id == 0 || ttl.is_zero() || ttl > MAX_AUTHORIZATION_TTL {
            return Err(ReviewError::Expired);
        }
        let mut nonce = [0u8; 32];
        getrandom::fill(&mut nonce).map_err(|_| {
            nonce.zeroize();
            ReviewError::RandomnessFailure
        })?;
        let f = parsed.facts();
        let mut binding = AuthorizationBinding {
            session_id,
            chain: f.chain,
            network_id: f.network_id,
            account_index: f.account_index,
            review_digest: *parsed.review_digest(),
            nonce,
        };
        // Mix a domain-separated digest into nonce to make its intended use
        // explicit while retaining 256 bits of CSPRNG input.
        let mut h = Sha256::new();
        h.update(AUTH_DOMAIN);
        h.update(binding.session_id.to_be_bytes());
        h.update((binding.chain as u32).to_be_bytes());
        h.update(binding.network_id.to_be_bytes());
        h.update(binding.account_index.to_be_bytes());
        h.update(binding.review_digest);
        h.update(binding.nonce);
        binding.nonce = h.finalize().into();
        nonce.zeroize();
        Ok(Self { binding, expires_at: Instant::now() + ttl, consumed: false })
    }

    /// Consume exactly once after the caller reparses the original payload and
    /// supplies the same session/chain/network/account/review digest.
    pub fn consume(
        &mut self,
        session_id: u64,
        reparsed: &ParsedTransaction,
    ) -> Result<AuthorizationBinding, ReviewError> {
        if self.consumed { return Err(ReviewError::AlreadyConsumed); }
        if Instant::now() >= self.expires_at {
            self.consumed = true;
            return Err(ReviewError::Expired);
        }
        let f = reparsed.facts();
        if self.binding.session_id != session_id ||
            self.binding.chain != f.chain ||
            self.binding.network_id != f.network_id ||
            self.binding.account_index != f.account_index ||
            self.binding.review_digest != *reparsed.review_digest() {
            self.consumed = true;
            return Err(ReviewError::BindingMismatch);
        }
        self.consumed = true;
        Ok(self.binding.clone())
    }

    pub fn invalidate(&mut self) { self.consumed = true; }
}
impl Drop for OneTimeAuthorization {
    fn drop(&mut self) {
        self.binding.nonce.zeroize();
        self.binding.review_digest.zeroize();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parsed() -> ParsedTransaction {
        ParsedTransaction::from_validated_facts(TransactionFacts {
            chain: TransactionChain::Ethereum,
            network_id: 11155111,
            account_index: 0,
            protocol_digest: [7; 32],
            recipient: vec![0x11; 20],
            amount_atomic: "1000000000000000".into(),
            fee_atomic: "21000000000".into(),
            replay_context: vec![1, 2, 3],
        }).unwrap()
    }

    #[test]
    fn canonical_digest_binds_every_review_field() {
        let original = parsed();
        let mut variants = Vec::new();
        let mut f = original.facts().clone(); f.chain = TransactionChain::BnbSmartChain; variants.push(f);
        let mut f = original.facts().clone(); f.network_id = 97; variants.push(f);
        let mut f = original.facts().clone(); f.account_index = 1; variants.push(f);
        let mut f = original.facts().clone(); f.protocol_digest[0] ^= 1; variants.push(f);
        let mut f = original.facts().clone(); f.recipient[0] ^= 1; variants.push(f);
        let mut f = original.facts().clone(); f.amount_atomic = "1000000000000001".into(); variants.push(f);
        let mut f = original.facts().clone(); f.fee_atomic = "21000000001".into(); variants.push(f);
        let mut f = original.facts().clone(); f.replay_context.push(4); variants.push(f);
        for facts in variants {
            let changed = ParsedTransaction::from_validated_facts(facts).unwrap();
            assert!(!original.matches_reparsed(&changed));
        }
    }

    #[test]
    fn decoded_effects_are_bound_into_review_digest() {
        let facts = parsed().facts().clone();
        let transfer = ParsedTransaction::from_validated_facts_with_effects(
            facts.clone(), vec!["ERC20_TRANSFER|token|recipient|5".into()]
        ).unwrap();
        let changed = ParsedTransaction::from_validated_facts_with_effects(
            facts, vec!["ERC20_APPROVE|token|spender|max|unlimited".into()]
        ).unwrap();
        assert_ne!(transfer.review_digest(), changed.review_digest());
        assert_eq!(transfer.review_effects(), &["ERC20_TRANSFER|token|recipient|5"]);
    }

    #[test]
    fn rejects_noncanonical_amounts_and_invalid_account() {
        let mut f = parsed().facts().clone();
        f.amount_atomic = "01".into();
        assert_eq!(ParsedTransaction::from_validated_facts(f).unwrap_err(), ReviewError::InvalidAmount);
        let mut f = parsed().facts().clone();
        f.account_index = 1 << 31;
        assert_eq!(ParsedTransaction::from_validated_facts(f).unwrap_err(), ReviewError::InvalidAccount);
    }

    #[test]
    fn shield_advisory_does_not_change_transaction_digest() {
        let tx = parsed();
        let digest = *tx.review_digest();
        let shield = ShieldAdvisory { severity: 4, risk_codes: vec!["unknown-token".into()],
            explanation: "High-risk indicator".into(), source: "local-rules".into() };
        assert!(shield.validate_display_fields());
        assert_eq!(*tx.review_digest(), digest);
    }

    #[test]
    fn authorization_is_bound_and_single_use() {
        let tx = parsed();
        let proof = NativeCredentialProof { _verified_at: Instant::now() };
        let mut auth = OneTimeAuthorization::issue(9, &tx, proof, Duration::from_secs(30)).unwrap();
        let binding = auth.consume(9, &tx).unwrap();
        assert_eq!(binding.chain, TransactionChain::Ethereum);
        assert_eq!(auth.consume(9, &tx), Err(ReviewError::AlreadyConsumed));
    }

    #[test]
    fn authorization_expires_and_cannot_be_reused_after_expiry_or_invalidation() {
        let tx = parsed();
        let mut expired = OneTimeAuthorization::issue(
            9, &tx, NativeCredentialProof { _verified_at: Instant::now() },
            Duration::from_secs(1)
        ).unwrap();
        expired.expires_at = Instant::now() - Duration::from_millis(1);
        assert_eq!(expired.consume(9, &tx), Err(ReviewError::Expired));
        assert_eq!(expired.consume(9, &tx), Err(ReviewError::AlreadyConsumed));

        let mut invalidated = OneTimeAuthorization::issue(
            9, &tx, NativeCredentialProof { _verified_at: Instant::now() },
            Duration::from_secs(30)
        ).unwrap();
        invalidated.invalidate();
        assert_eq!(invalidated.consume(9, &tx), Err(ReviewError::AlreadyConsumed));
    }

    #[test]
    fn authorization_rejects_modified_transaction_and_session() {
        let tx = parsed();
        let mut auth = OneTimeAuthorization::issue(9, &tx,
            NativeCredentialProof { _verified_at: Instant::now() }, Duration::from_secs(30)).unwrap();
        assert_eq!(auth.consume(10, &tx), Err(ReviewError::BindingMismatch));
        assert_eq!(auth.consume(9, &tx), Err(ReviewError::AlreadyConsumed));
    }
}
