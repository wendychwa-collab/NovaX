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


## 3. Shared Vault — Dual participant withdrawal authorization

### Required UX
Add a separate **withdrawal authorization credential ceremony** in addition to the recovery-share ceremony:
1. Participant A privately enters and confirms a six-digit withdrawal PIN.
2. Show three or more neutral educational/interstitial pages before proceeding. This is a privacy pause only; it is not a security boundary and cannot prevent screenshots, cameras, or observation.
3. Participant B privately enters and confirms a separate six-digit withdrawal PIN. In a three-person vault, participant C must also enroll their own credential.
4. Bind each participant's authorization to their own enrolled device authenticator / hardware-backed key where available. Never display or retain the other participant's PIN.
5. A withdrawal request remains pending until every participant required by the configured policy has independently approved the exact transaction details (chain, asset, amount, destination, network fee, expiry/nonce). Any change to those details invalidates prior approvals.
6. Only after all required approvals may the chain-specific multisig / threshold-signing process produce a transaction. No single participant, app administrator, customer-support agent, or server may bypass the policy.

### Critical PIN security rules
- A six-digit PIN has only one million possibilities and must **not** be treated as a cryptographic key or as sufficient protection for a wallet secret.
- Do not concatenate A's and B's PINs and call that secure dual control; do not derive a wallet private key directly from these PINs.
- Use each PIN only as a local unlock factor for that participant's device-bound authorization key, protected by platform secure hardware/keystore, a memory-hard KDF where appropriate, strict attempt limits, escalating delays, and secure reset/re-enrollment procedures.
- Never send PINs to servers or store them in plaintext, analytics, crash reports, or logs. Avoid reusable server-verifiable PIN hashes. Use a reviewed PAKE or device-bound challenge-response protocol if a remote verification component is unavoidable.
- Require biometric/device credential confirmation as an additional local factor where supported; explain platform limitations.
- Recovery shares and withdrawal authorization keys are separate. Recovering a vault must not silently enroll a new approver or bypass the configured threshold. Re-enrollment must follow a documented multi-party recovery and key-rotation ceremony.

### Policy
- 2-person vault: default withdrawal threshold is A+B approval (2-of-2).
- 3-person vault: default withdrawal threshold is A+B+C approval (3-of-3).
- If an optional lower threshold is ever introduced, it must be a distinct, clearly named policy with a fresh consent ceremony; never change an existing vault's threshold silently.
- The approval screen must show the exact destination and transaction simulation/risk result to each approver independently. No blind approval and no approval based only on a QR code or a push notification.
- Approval expires; transaction mutation, replacement, chain change, nonce change, or destination/amount change requires fresh approvals.

## 4. NovaX Shield — Contract and signing threat scanner

### Threat coverage
Shield must scan and explain risks before a user connects a DApp, scans a QR code, signs a message, grants an approval, mints, swaps, bridges, stakes, or sends a transaction. Treat transaction simulation and contract inspection as risk signals, not guarantees.

### EVM / Ethereum / BNB checks
- Decode transaction calldata and identify function selectors, target contract, spender, recipient, value, chain ID, and proxy/implementation.
- Detect unlimited or unexpectedly large ERC-20 approvals; ERC-721/ERC-1155 operator approvals; Permit / Permit2 and signature-based approvals; approval changes and revocations.
- Detect malicious or suspicious functions where ABI/source/bytecode analysis permits: setApprovalForAll, transferFrom/transfer ownership, upgradeTo, delegatecall patterns, arbitrary external calls, selfdestruct patterns where relevant, mint/burn, blacklist/freeze, role changes, ownership transfer, fee/tax changes, and privileged pausing.
- Detect deceptive mint flows, unexpected token recipients, hidden mint price/fee, unlimited mint allowance, malicious callback hooks, and suspicious post-mint approvals.
- Inspect verified source, bytecode, proxy implementation, admin/owner roles, deployer history, audit provenance, and contract verification status. Unverified source is not proof of maliciousness but must be disclosed.
- Simulate the exact transaction against the current state when a trustworthy simulator is available; compare pre/post balances, allowances, ownership, NFT transfers, token supply, and native value movement. If simulation is unavailable or inconclusive, show that explicitly and fail closed for high-risk/unknown signing requests.

### Solana checks
- Decode all instructions in the transaction, including associated token account and Token / Token-2022 program instructions.
- Flag SetAuthority, MintTo, FreezeAccount, Approve / ApproveChecked, Revoke, CloseAccount, delegate changes, permanent delegates, transfer hooks, transfer fees, and suspicious program upgrades/authorities.
- Verify program IDs against trusted registries; identify unknown programs and suspicious CPI chains. Inspect metadata update authority and token mint/freeze authorities.
- Simulate the full transaction and show token/account changes; never approve an opaque serialized transaction without decoding or an explicit high-risk warning.

### TRON checks
- Decode TriggerSmartContract calls and TRC-20 approvals/transfers, including unlimited allowance.
- Inspect account permissions, owner/witness/active permission changes, multisig threshold/key changes, contract origin, privileged roles, mint/freeze/blacklist controls, and suspicious energy/fee behavior.
- Treat QR/deep-link contract calls and WalletConnect-style requests as untrusted until decoded and shown to the user.

### Bitcoin checks
- Parse PSBT inputs, outputs, change detection, fee rate, locktime, sighash flags, and script types.
- Warn on unexpected outputs, fee spikes, non-standard or unknown scripts, and signing requests whose inputs/outputs cannot be fully parsed.
- Do not claim Bitcoin token/NFT contract scanning where no such contract model exists; separately identify supported protocol-specific overlays if later added.

### QR, DApp and message-signing firewall
- QR codes are untrusted data. Parse destination, chain, amount, contract, method, and embedded URLs; warn on domain look-alikes, unsafe redirects, mismatched chain IDs, and requests to sign arbitrary messages.
- Decode EIP-712 typed data, personal_sign, eth_sign, Permit/Permit2, Solana signMessage/signTransaction, TRON signTransaction, and supported Bitcoin PSBT requests.
- Explain what a signature authorizes and whether it can move assets later. Block opaque or unsupported signing payloads by default; no “green” result when decoding fails.
- DApp connection alone must not grant token approvals. Keep connection permissions separate from signing/transaction permissions and provide per-site revocation.
- Check phishing domains and known malicious contract/program registries with source, timestamp, and confidence; stale/unavailable threat intelligence must be visible.

### User-facing risk decision
Each scan returns one of: **BLOCK**, **HIGH RISK — explicit cancellation-first warning**, **CAUTION — limited confirmation**, or **INFORMATIONAL**. A BLOCK cannot be overridden by a generic “continue” button. High-risk findings require a separate, deliberate acknowledgement and may be non-overridable for known theft/drainer signatures. Always show the concrete finding and transaction impact rather than a vague “unsafe” label.

### Mandatory fail-closed behavior
- Enforce checks at the final signing boundary across mobile, web, browser extension, WalletConnect, QR, and offline signing paths.
- Unknown chain, unknown method, undecodable payload, missing target, untrusted RPC, unavailable simulation, or stale critical threat data must never silently pass as safe.
- Re-check immediately before signing; bind the approval to a hash of the exact transaction payload.
- Record a privacy-minimized local security event; never log private keys, seed phrases, PINs, or raw sensitive message contents.

### Validation and release gates
Build chain-specific parser fixtures and adversarial tests for malicious approvals, Permit/Permit2, NFT operator approvals, mint scams, hidden fees, proxy upgrades, role takeover, malicious Solana programs, TRON permission takeover, QR phishing, arbitrary message signatures, PSBT output substitution, RPC/simulation failure, and transaction mutation after approval. Independent security review and real-device testing are required before mainnet release.
