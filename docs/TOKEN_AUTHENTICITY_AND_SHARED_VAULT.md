# NovaX Shield Token Authenticity & Shared Vault Specification

Status: product/security requirements; implementation and independent review are pending.

## 1. NovaX Shield — Token Authenticity Guard

### Goal
Detect counterfeit and impersonator tokens even when they copy an established token's name, ticker, logo, metadata, or seed liquidity in a DeFi pool. A token must never be treated as authentic from its display name, logo, pool listing, market cap, or liquidity alone.

### Canonical identity
Identify every asset by the tuple:
- chain/network ID (including mainnet vs testnet)
- contract address or mint address
- token standard/program where relevant

Ticker, name, decimals, logo URI, and social links are descriptive metadata only.

### Verification hierarchy
1. **Verified official** — contract/mint address is in a trusted, chain-specific issuer registry whose provenance and update history are verifiable.
2. **Verified ecosystem** — address is confirmed by multiple independently reputable ecosystem sources, but not directly signed by the issuer.
3. **Unverified** — no reliable canonical evidence; clearly label as unverified, never imply official status.
4. **Impersonation suspected / malicious** — strong evidence of copied branding, malicious code/authority, deceptive metadata, or known scam association; block or require a high-friction warning according to severity.

### Checks before add, receive, swap, bridge, approve, or sign
- Compare exact chain + contract/mint address against official issuer records; support issuer-signed attestations where available.
- Detect look-alike names, tickers, symbols, logos, domains, and social accounts, but treat these as signals, not proof.
- Inspect proxy/implementation changes, mint/freeze/blacklist authorities, upgrade/admin privileges, transfer restrictions, honeypot behavior, taxes, hidden fees, and suspicious owner controls where chain tooling supports it.
- Inspect liquidity pool provenance, pool age, concentration, lock/burn claims, LP ownership, wash-like activity, and liquidity removal risk. Liquidity is not proof of authenticity.
- Show evidence, source, timestamp, confidence, and what could not be checked. Never turn missing data into a clean bill of health.
- Re-check at transaction time; cache with expiry and invalidate on contract/authority/metadata changes.
- Unknown or undecodable assets remain **Unverified**. High-risk findings block signing by default; medium risk requires explicit acknowledgement; low risk still displays identity details.

### UI requirements
Display chain, full contract/mint address, verification state, issuer/source evidence, risk reasons, last checked time, and copy-address action. Warn on same-name/different-address collisions. Do not use logo similarity as the sole verdict.

### Data and governance
Maintain a versioned, auditable registry with signed updates, provenance, expiry/revocation, and emergency takedown process. Avoid a single mutable central list as the only trust anchor. Provide a report-token flow and appeal/correction workflow.

## 2. NovaX Shared Vault — 2 or 3 co-owners

### Security objective
A shared wallet must not be recoverable or spendable by one participant alone. Support 2-person and 3-person creation, explicit participant consent, and threshold recovery/authorization. The owner count and threshold must be visible before creation and immutable for that vault unless a documented, jointly authorized rotation process is used.

### Important cryptographic design decision
Do not implement this as a simple split/reordering of BIP-39 words. A sequence of 9 words from an 18-word BIP-39 phrase is not a valid independent recovery phrase, and manual word slicing/order tricks are not a reviewed threshold-secret-sharing protocol. Use a reviewed, interoperable threshold scheme (for example SLIP-0039 where compatible, or a separately audited Shamir Secret Sharing implementation) to split the wallet secret/seed material. Reconstruct only in volatile memory on the device; never send the complete secret or shares to NovaX servers, analytics, crash reports, or logs.

For transaction authorization, prefer native chain multisig / threshold signing where supported. Secret-sharing for backup recovery is not the same as multisig transaction authorization. Where a chain cannot provide native shared authorization, clearly disclose that limitation rather than presenting a single-key wallet as equivalent to multisig.

### Participant and threshold policy
- Support 2 participants and 3 participants as separate vault configurations.
- Require every named participant to complete their own device-bound enrollment and consent.
- Default policy: 2-of-2 for a two-person vault and 3-of-3 for a three-person vault when the product promise is “everyone must participate”; explicitly show that loss of any required share makes recovery unavailable.
- If a future 2-of-3 availability mode is offered, label it separately and explain that any two participants can recover/authorize; never silently substitute it for 3-of-3.

### Requested split-screen mnemonic ceremony (safe UX adaptation)
- Preserve the user's intended private handoff: participant A sees only A's share, then a multi-page neutral interstitial/education sequence, then participant B sees only B's share; for three participants, repeat for C.
- Randomize share assignment using a cryptographically secure random generator, not ordinary UI randomness. Each participant receives a complete encoded share with its own checksum/identifier and recovery instructions; do not present arbitrary fragments as BIP-39 words.
- The interstitial pages are a privacy pause, not a cryptographic security boundary. Do not imply that they prevent screenshots, cameras, screen recording, or shoulder-surfing.
- Require each participant to confirm their share by a private verification/re-entry challenge. Never show another participant's share during that person's confirmation.
- After all participants confirm successful backup, lock ordinary seed/share export. Re-enable recovery only through the vault's multi-party recovery ceremony and the required threshold of participant shares.
- Warn users to store shares separately and offline; do not store plaintext shares in app storage or cloud backup.

### Lifecycle and recovery
- Creation: show participants, threshold, supported networks, authorization model, and loss-of-share consequences before generating secrets.
- Backup: generate shares locally; each participant privately records and verifies their own share.
- Confirmation: all required participants complete independent confirmation before the vault becomes active.
- Export: ordinary full-seed export disabled after ceremony; no hidden admin override.
- Recovery: all required participants authenticate locally, scan/type their own share privately, validate share identifiers/checksums, reconstruct only in volatile memory, then rotate/re-share and securely clear temporary buffers as far as platform APIs permit.
- Membership changes: require existing policy threshold plus new participant enrollment; rotate the underlying secret/shares. Do not simply copy an old participant's share.
- Lost device/share: no unilateral customer-support bypass. Recovery follows the configured threshold; explain irrecoverable loss honestly.

### Chain support and release gates
The five target networks are Ethereum, BNB Chain, TRON, Bitcoin, and Solana. Do not claim shared transaction authorization is supported on all five until each chain's native multisig or threshold-signing path is implemented and independently tested. A shared recovery backup alone does not make transactions jointly authorized.

### Required tests and review
- Cryptographic test vectors, entropy and RNG tests, share tampering, duplicate/missing/wrong participant shares, wrong threshold, cross-vault share mixing, interrupted ceremony, app termination, device loss, and recovery on a clean device.
- Verify no full mnemonic/share appears in logs, telemetry, clipboard history, screenshots, backups, or server requests by design; explain that screenshots/cameras cannot be technically prevented in all cases.
- Independent cryptographic and mobile security audit before mainnet or real-value release.
