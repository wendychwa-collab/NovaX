# NovaX Vault native implementation execution plan — 2027-01-01

## Status truth

This is an implementation gate and test contract, not a claim that cryptography or native bridges are complete.

Verified at branch head `874b8d7a4ce7f4dbb735c3be4380e1ccb12c0512`:
- Rust ABI v2 declares Shamir create/restore, address derivation, authorized transaction signing and session disposal.
- Those valid-shaped operations still return `NotImplemented`.
- `nx_core_is_available()` returns `0`.
- JavaScript Vault runtime deliberately throws/fails closed.
- Kotlin/Swift bridge and five WDK native-backed signer adapters are not yet implemented.
- WDK worklet config selects the five product chain modules; this is configuration, not signer completion.

## Non-negotiable security architecture

- Rust is the only secret-bearing cryptographic engine. Kotlin and Swift are thin, audited transport/secure-lifecycle layers. JavaScript, React state, Worklets, WDK, RPC, analytics, crash reporting and logs must never receive NXMS words, shares, root bytes, private keys, entropy, or secret-derived intermediate buffers.
- Vault uses only NovaX NXMS V2 shares and the original Shamir k-of-n threshold. No BIP39 recovery, password/HMAC capsule, cloud, device, administrator or fallback recovery.
- Root material is 256-bit, generated from an OS CSPRNG through an audited Rust dependency; it is never exported. No hand-written cryptographic primitive.
- WDK is public-network / unsigned-transaction / signed-artifact relay only. Never call `new WDK(vaultRoot)`, seed-based wallet constructors, WDK private-key signers, or WDK `sendTransaction()` for a Vault spend.
- Shield risk findings remain advisory. Native signing may reject only malformed or mismatched authorization, chain/account/transaction digest, expired/replayed receipt, or invalid signature context—not an ordinary risk warning.
- Release remains fail-closed (`isAvailable=false`) until every required native and cross-platform gate passes.

## Workstream 1 — Rust native cryptographic engine

### 1A. Dependency gate before implementation
- Pin exact crate versions and Cargo.lock checksums.
- Review upstream source, release provenance, maintenance, advisories and audit scope for each cryptographic dependency.
- Use maintained, audited primitives for secp256k1, Ed25519, hashes/KDF, CSPRNG and zeroization. Do not write curve arithmetic, hashes, or random generators from scratch.
- Shamir implementation must have an explicit field, encoding, integrity and side-channel design review. Do not treat the currently installed JavaScript `shamir-secret-sharing` package as the production Vault engine.
- Block merge if provenance or audit mapping is unresolved.

### 1B. Shamir / NXMS V2
- Native-only generation and reconstruction; support the agreed k-of-n policy with strict bounds and duplicate/mixed-set rejection.
- 256-bit secret entropy; OS CSPRNG; zeroize coefficient and reconstruction buffers on every exit path.
- Verify share-set binding, threshold, total count, index uniqueness, version and corruption handling.
- Resolve the known phrase-capacity issue before declaring phrase-only recovery: current share payload is 37 bytes (share + x-coordinate + checksum) and currently relies on out-of-band descriptors. The user requirement is original share mnemonics only. Do not quietly weaken entropy/checksum or assume hidden metadata is acceptable. Any self-describing format needs a reviewed bit-budget and compatibility decision.
- The 2048-word list must pass fixed-index/hash, normalization, uniqueness, edit-distance, phonetic/spelling confusion and human linguistic review before production.

### 1C. Vault root and lifecycle
- Generate a 32-byte root natively; root never crosses FFI.
- Session handles are opaque, unpredictable, scoped and invalidated on dispose, timeout, app background and fatal errors.
- No root export, debug formatting, serialization, cloning or secret-bearing error strings.
- Root and intermediate key material zeroized with a reviewed zeroize implementation; document limits of compiler/OS memory guarantees.

### 1D. Five-chain derivation and signing
- Derivation must be chain/network/account explicit and pinned by reviewed paths.
- EVM (Ethereum + BNB): secp256k1, address checksum, chain-id-bound transaction signing.
- TRON: secp256k1, TRON address encoding and transaction digest/signature rules.
- Bitcoin Testnet: explicit BIP-84 testnet path and UTXO input sighash rules; no mainnet activation by default.
- Solana Devnet: Ed25519, reviewed hardened derivation path and message serialization.
- Do not enable message signing, arbitrary DApp signing, typed data, token approvals or non-transaction signing until separately specified and tested.
- Native transaction parser must independently validate chain, network, account, destination, amount, fee limits and exact unsigned payload before signing.

## Workstream 2 — Android Kotlin bridge
- Implement JNI/UniFFI (choose one and document ABI ownership) against the same Rust library; no duplicated crypto.
- Expose only opaque session IDs, public addresses, public metadata, Shield receipt and signed public artifact.
- Secret inputs (NXMS words/share bytes) must be passed directly to Rust using bounded native buffers and cleared after call; never convert to Kotlin String, logs, analytics or saved state.
- Add ABI version negotiation, status mapping, lifecycle disposal and fail-closed behavior on missing library / ABI mismatch.
- Add instrumentation tests for create/recover, address vectors, sign/verify, malformed buffers, lifecycle cleanup and no-secret-log assertions.

## Workstream 3 — iOS Swift bridge
- Link the exact same Rust source/build artifact via the reviewed C ABI.
- Swift wrapper must not materialize shares/root as long-lived String/Data copies; document unavoidable copy boundaries and clear mutable buffers.
- Add ABI version negotiation, opaque session lifecycle, error mapping and fail-closed behavior.
- Add XCTest coverage using the same JSON vector corpus as Rust and Android, plus background/termination/dispose cases.

## Workstream 4 — WDK five-chain native signer adapters
- Pin and inspect exact installed tarballs/source/SRI for EVM, TRON, Solana and BTC packages.
- Resolve the known BTC beta.17 / base WDK beta.17 mismatch before implementing the BTC adapter; do not apply blind overrides.
- Implement per-chain adapters matching the exact installed interfaces. Generic `ISigner` alone is not assumed to cover EVM, BTC, TRON and Solana signing semantics.
- `keyPair` must remain null; adapter carries no private key or seed.
- WDK constructs/populates unsigned transactions and performs public RPC/fee/UTXO/blockhash/broadcast/receipt operations. Native Vault parses and signs. Relay only the exact returned signed artifact.
- Reject altered payload, wrong chain/network/account, replayed receipt and unsigned/signed serialization mismatch.

## Workstream 5 — Shield transaction-digest binding
- Canonicalize the fully populated unsigned transaction per chain in a versioned, deterministic format.
- Compute a cryptographic digest over chain ID, network ID, account/public address, transaction bytes/fields, relevant fee/nonce/blockhash/UTXO context, expiry and one-time challenge.
- Shield receipt includes policy/version, digest, chain/network/account binding, risk findings, timestamp/expiry, nonce and integrity signature/MAC from an independently protected key.
- Risk findings are advisory and cannot veto ordinary transfer intent. Native Vault verifies receipt integrity, exact digest/context, expiry and replay protection before signing.
- Any payload change after Shield review invalidates the receipt.

## Workstream 6 — shared five-chain known-answer tests
- One canonical JSON corpus consumed by Rust unit tests, Kotlin instrumentation tests, Swift XCTest and WDK adapter tests.
- Include positive and negative vectors for address derivation, public-key/address encoding, transaction serialization, signature creation and independent verification.
- Include wrong network, wrong account, wrong path, altered destination/amount/fee, replay, malformed signature, wrong chain, duplicate share, mixed share-set, below-threshold, corrupt checksum and invalid receipt.
- Use independently generated/reference vectors; do not generate expected outputs from the implementation under test.
- Never put real user secrets or production seed material in fixtures.

## Workstream 7 — zero-leak security verification
- Instrument canary secrets in test-only builds and scan Worklet messages, JS bridge arguments, RPC requests, analytics events, crash breadcrumbs, logcat, OSLog, persisted state, temp files and test artifacts.
- Assert only public address, public transaction and signed transaction bytes may leave the native signer boundary.
- Verify no seed/root/share bytes or reversible secret encodings in network capture, telemetry, crash dumps, logs, screenshots, clipboard, app switcher snapshots or backup.
- Test memory lifecycle: foreground/background, screen lock, timeout, process death, native session disposal, repeated create/recover/sign and error paths.
- Review OS-level limitations explicitly; do not claim perfect memory erasure where platform/runtime copies cannot be guaranteed.
- Any secret canary detection is a release blocker.

## Required delivery order

1. Dependency provenance/audit and phrase-format decision.
2. Rust Shamir + root lifecycle and native unit tests.
3. Rust five-chain derivation/sign/verify KATs.
4. Kotlin and Swift bridges against the same ABI and vectors.
5. WDK per-chain adapters after exact package contracts are pinned.
6. Shield digest-bound receipt and replay/substitution tests.
7. Zero-leak tests and independent security review.
8. Only then enable Vault availability and run Android/iOS builds/install/launch acceptance. Do not rebuild an already successful platform artifact unless a new source change is explicitly approved.

## Current release gate

`nx_core_is_available() == 0` remains mandatory until all gates above pass. No real-asset transfers. Testnet-only after independent KAT and testnet transfer acceptance.
