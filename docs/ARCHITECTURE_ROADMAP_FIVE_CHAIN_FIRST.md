# NovaX Architecture Roadmap — Five-Chain First

**Status:** architecture baseline / implementation plan. This document is not a claim that the listed features have passed validation.

## Product and isolation boundary

NovaX is a standalone, non-custodial wallet. Its source, credentials, signing material, deployments, databases and release pipelines must remain isolated from all other products. The mobile app is the first installable target; web and browser extension must consume the same wallet-core and policy contracts rather than reimplement signing rules.

## Layered architecture

1. **Client shells** — Android/iOS first; web and browser extension follow. UI never handles raw private keys outside the wallet-core boundary.
2. **Wallet orchestration** — one chain-neutral API for account lifecycle, address discovery, balance/history queries, fee quotes, transaction preparation, signing and broadcast.
3. **Chain adapters** — separate adapters for Ethereum, BNB Chain, TRON, Bitcoin and Solana. Each owns network identity, address codec, transaction parser, fee model, signing format and broadcast semantics.
4. **Network trust layer** — validates the actual chain identity (not just a configured URL), provider health, response shape and independent network markers. RPC responses are untrusted.
5. **Signing boundary** — canonical transaction intent is parsed and hashed; policy approval is bound to that exact payload. Any mutation, parser failure or unavailable mandatory check blocks signing.
6. **Key custody** — platform-specific secure storage and device authentication; no seed/private key sent to servers, logs, analytics or crash reports.
7. **Security services** — NovaX Shield, token/contract authenticity, phishing and transaction risk intelligence. These must not be trusted as a UI-only warning layer.
8. **Future cryptography interface** — algorithm-agile key/signature interfaces kept separate from current chain-native keys. A wallet-side PQ key does not make a chain transaction PQ-safe unless the network accepts that signature.

## Five-chain acceptance gates (P0)

No chain is marked complete from address display alone. Each chain must pass:

- **G1 — Reproducible build:** clean install, lockfile consistency, native prebuild, typecheck and CI build.
- **G2 — Network identity:** reject wrong chain/genesis/network, malicious or misconfigured RPC, stale/malformed responses and provider outage.
- **G3 — Key/address correctness:** official known vectors, deterministic derivation, import/restore equivalence, address checksum/encoding and chain-specific path tests.
- **G4 — Read operations:** native balance, token metadata, transaction history and pagination/error handling.
- **G5 — Transaction intent:** canonical decode of recipient, asset/contract, amount, fee, nonce/sequence/UTXO inputs and outputs, memo/data and permissions.
- **G6 — Testnet signing:** test-only key, correct signature encoding, signature verification, exact-payload binding and mutation rejection.
- **G7 — Broadcast and confirmation:** broadcast, duplicate/retry handling, pending/replaced/failed/finalized states and explorer cross-check.
- **G8 — Device security:** biometric/passcode gate, background lock, restore, memory/log redaction and platform-specific secure-storage review.
- **G9 — Regression:** offline tests, known vectors, malformed payloads, RPC failure, fee edge cases and cross-chain isolation.

A chain can be called **address-tested** after G2–G3, **testnet transaction-tested** only after G1–G9 for that chain, and **commercial-test candidate** only after all five chains pass plus independent security review. Mainnet signing remains disabled until separate release approval.

## Chain-specific adapter obligations

| Chain | Network identity | Transaction-specific acceptance |
|---|---|---|
| Ethereum | Sepolia chain ID plus independent endpoint checks | EIP-1559 fee/nonce, calldata decoding, ERC-20 approvals and typed-data signing |
| BNB Chain | BNB testnet chain ID plus independent endpoint checks | EVM parity tests but independent chain configuration, fees and explorer verification |
| TRON | Shasta network identity from node/network markers, not hostname alone | TRC-10/TRC-20, energy/bandwidth/fee limits, account permission and multisig changes |
| Bitcoin | Testnet chain identity and Electrum server consistency | UTXO selection, PSBT decode, change detection, fee rate, locktime and sighash |
| Solana | Devnet genesis hash | instruction decoding, account metas, token/Token-2022 authorities, recent blockhash and fee payer |

## Security sequencing (P1 then P2)

### P1 — NovaX Shield

After the five-chain adapter contracts and parsers are stable, enforce a fail-closed policy at the final signing boundary. Normalize every request into a chain-specific transaction intent; show the user the decoded intent; bind approval to its hash; re-check immediately before signing. Unknown methods, undecodable payloads, stale critical intelligence and transaction mutation must block.

Token/contract authenticity is based on chain + contract/mint address and verifiable provenance, never ticker/name/logo alone. Risk output must distinguish verified, unverified, impersonation suspected and malicious, with source, timestamp and confidence.

### P2 — Shared Vault

Implement only after the single-user wallet lifecycle and signing policy are stable. Recovery-share generation/reconstruction is separate from transaction authorization. Use reviewed threshold secret sharing; never split or reorder raw BIP39 words. Each participant independently approves the exact chain, asset, amount, destination, fee and expiry. Recovery shares and withdrawal authorization keys remain separate; no administrator or server bypass exists.

## Post-quantum readiness (architecture track; not a substitute for chain support)

- Keep a versioned algorithm registry and crypto-agility interface; do not silently change existing derivation or address formats.
- Evaluate standardized ML-DSA (FIPS 204) and SLH-DSA (FIPS 205) implementations, audited libraries, secure key storage, signature sizes, signing latency, backup/recovery and hardware constraints.
- Preserve classical chain adapters until each network natively accepts an approved post-quantum authorization path.
- Support hybrid authorization only where the chain protocol and verifier semantics explicitly support it.
- Track each chain's governance/protocol activation separately. Wallet-side PQ signatures, smart-contract verification and native transaction signatures are different capabilities.

## Release and evidence policy

Every milestone must attach reproducible CI logs, test reports, dependency/SBOM inventory, device matrix and security review evidence. A workflow with no assigned runner or no executed steps is **not tested**. No APK/IPA is declared available until the exact artifact is uploaded and install-tested. No production/mainnet funds are used for acceptance testing.
