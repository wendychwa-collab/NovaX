# NovaX Full SLIP-0039 Migration Plan

Status: **approved direction; implementation and security acceptance pending**.

## Decision

NovaX Vault is to transition from the custom NXMS V2 share/mnemonic format to the unmodified normative SLIP-0039 format. NovaX will own and harden the native Rust integration. This is not a proposal to invent an SLIP-0039-inspired variant: standard mnemonic encoding, wordlist, metadata, checksum, sharing, encryption, and recovery semantics must remain interoperable with conforming SLIP-0039 implementations.

For a 256-bit secret, use the standard SLIP-0039 mnemonic representation (33 words per share). Do not preserve the old 41-word NXMS V2 format by modifying the standard.

## Phase 1 — isolate and implement the standard module

- Implement under `native/novax-slip39/`.
- Pin and document the normative specification revision, official wordlist provenance, licensing, source provenance, and test-vector version.
- Build a native Rust implementation; do not make a third-party JavaScript or Python implementation part of the production secret path.
- Initially expose ordinary single-group T-of-N recovery. Keep standard multi-group data model and conformance support in the core where required by SLIP-0039, but defer the enterprise Vault Group product workflow.
- Preserve exact standard behavior for passphrase handling. The default empty passphrase may be used where product policy requires no additional recovery factor; never silently repurpose NovaX's three-segment credential as the SLIP-0039 passphrase.

## Phase 2 — conformance and security

- Official vectors: mnemonic generation, parsing, checksum, identifier, iteration exponent, group/member thresholds, share index, encryption/decryption, and recovery.
- Negative vectors: malformed words, checksum errors, invalid metadata, mixed identifiers, mixed sets, insufficient thresholds, wrong passphrases, and invalid group/member combinations.
- Independent implementation cross-check and byte-for-byte KATs.
- Property tests and fuzz targets for all parsers and recovery boundaries.
- Review entropy, random number generation, side channels, allocation failures, panic paths, secret copies, zeroization, and FFI behavior.
- Verify licenses, dependency versions, package integrity, and provenance.

## Phase 3 — NovaX Vault integration

- Connect recovered SLIP-0039 master secret to the existing NovaX-native root/derivation boundary only after the secret-length and derivation profile is explicitly specified and tested.
- Preserve native-only handling of secrets. No secrets through JS, WDK, RPC, analytics, logs, or crash reports.
- Keep the three-segment credential verifier and transaction authorization independent from recovery and from SLIP-0039 passphrase input.
- Verify the same five-chain addresses before and after controlled migration/recovery: ETH, BNB, TRON, BTC, SOL.
- Validate cross-device recovery on Android and iOS through native interfaces.

## Phase 4 — legacy preservation and controlled migration

- Preserve all NXMS V2 source, wordlist, fixtures, tests, and existing share/recovery knowledge. Do not delete, overwrite, convert in place, or silently reinterpret any V2 share.
- Mark V2 creation/import/recovery unavailable in the new product path only after the SLIP-0039 path is fully integrated and a separately reviewed migration/rollback plan exists.
- Existing V2 shares remain V2 shares. They can only be used by the preserved V2 recovery implementation. A migration must first recover the original V2 secret, then create and verify a new SLIP-0039 backup, compare five-chain addresses, and obtain explicit user confirmation before any retirement of the old backup.
- Never claim V2-to-SLIP conversion without the original threshold shares and a verified recovery.

## Deferred work

- Enterprise Vault Group user experience, administrator/guardian workflows, and policy management are deferred. The core must not invent a proprietary second sharing layer.
- Composite coordinate encoding (two-word, three-word, four-word units) is a separate research track. It must not change the standard mnemonic or reduce its interoperability.

## Release gates

No production signing, real-asset transfer, Vault activation, or new Android/iOS installation packages until standard conformance, independent security review, native FFI, zero-leak, cross-device recovery, and five-chain address continuity gates pass. Existing mobile packages are not reusable acceptance artifacts.

## Mandatory NovaX three-segment credential authorization

- NovaX's three-segment credential is a mandatory native authorization factor for every outbound Vault payment/transfer and every protected operation that requires user authorization. It is not optional for these actions and is not replaced by possession of SLIP-0039 shares or by a SLIP-0039 passphrase.
- The three segments are verified only by the NovaX native Rust credential verifier. Plaintext credential material must never enter JavaScript, WDK, RPC, analytics, logs, or crash reporting.
- Successful credential verification is an authorization prerequisite, not a cryptographic transaction signature and not a private key. The actual blockchain signature must still be produced by the Vault's native signer using the Vault key after authorization succeeds.
- Bind the authorization to the exact reviewed operation: chain/network and chain ID, account, destination, asset/contract, amount/value, fee limits, nonce or equivalent replay context, calldata/message, and operation type as applicable. Any mutation after authorization must invalidate authorization and prevent signing.
- Use one-time, short-lived, operation-bound authorization state; reject replay, stale authorization, partial credentials, wrong ordering, malformed input, and failed verification. Define rate limiting and secure failure handling without creating a recovery bypass.
- Do not concatenate the three segments and pass them directly as an SLIP-0039 passphrase, signing key, seed, or private key. Any future cryptographic KDF use requires a separate threat model, entropy analysis, domain separation, versioning, and explicit security review.
- This requirement applies to external payments and other protected authorizations. Read-only operations that do not authorize a protected action need not prompt for the credential.
