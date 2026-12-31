# NovaX Vault custody hardening progress — 2026-12-31

## Work performed in this pass

### 1. Lockfile bootstrap and source provenance

- Added a CI bootstrap job that generates a full npm workspace lockfile using npm 10 / Node 22.
- The generated lock resolved `shamir-secret-sharing@0.0.4` and validated its exact SRI:
  `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`.
- First CI attempt generated the lock but did not track it because it was untracked; the next attempt force-added it but push raced with newer branch commits and was rejected as non-fast-forward.
- The CI bootstrap completed successfully: it generated and committed root `package-lock.json` (lockfile v3), and GitHub read-back confirms `shamir-secret-sharing@0.0.4` resolves to the exact registry tarball URL and SRI `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`.
- CI also downloaded the exact npm tarball and verified its `src/index.ts` matches the upstream `v0.0.4` tag. The bootstrap job is now skipped once the tracked lockfile exists.
- Source provenance and lockfile are **complete**. Cryptographic applicability of the upstream audit to this release remains **pending independent review**.
- Direct source inspection found an unresolved audit mapping: the Cure53 report cites commit `3383ad927211615f3d70b5ceb5489f8a149be191` and reports its high-severity degree issue as fixed, but the `v0.0.4` tag's visible `newCoefficients()` samples all coefficients without an explicit non-zero highest-degree check. Privy's Jan 2025 post discusses allowing zero leading coefficients. This requires independent cryptographic reconciliation; `0.0.4` is not approved merely because its README lists audits.

### 2. WDK dedicated signer boundary and native contract

- Inspected published source for WDK EVM, TRON, Bitcoin and Solana private-key signers.
- The stock signer modules expose private material through `keyPair.privateKey` / `privateKeyBuffer` while live, even though several provide a `dispose()` method. Therefore the stock classes are not approved as the Vault custody boundary.
- NovaX's isolated Vault signer contract now requires chain-specific signing methods and `dispose()`, and rejects adapters exposing `keyPair`, `privateKey`, `secretKey`, `mnemonic`, `seed` or key-export methods.
- Bitcoin uses `signPsbt`; EVM, BNB, TRON and Solana use `signTransaction`.
- Added a session-based `NativeVaultKeyEngine` TypeScript bridge contract for native creation, one-share-at-a-time display, original-share restore, five-chain address derivation, chain-specific signing and explicit disposal. Added a versioned derivation specification using per-chain HKDF-SHA-512 domains, BIP-32 secp256k1 paths for EVM/BNB/TRON/Bitcoin, and SLIP-0010 Ed25519 for Solana.
- These are design contracts only. No production native implementation, deterministic test vectors or full five-chain signer integration exists yet. The Vault runtime remains fail-closed and release-disabled.

### 3. JavaScript buffer cleanup

Best-effort cleanup has been extended:
- root commitment scratch frame and SHA-256 digest are cleared in `finally`;
- NXMS-2 checksum full digest, encoded frame, decoded frame, supplied checksum, expected checksum and numeric word-index arrays are cleared in `finally`;
- share-set random ID byte buffer is cleared after hex encoding;
- decoded Shamir share buffers and generated Shamir output buffers are cleared by the existing Shamir adapter cleanup;
- restore UI now holds a root reference that is cleared on app background, cancellation, failure and unmount;
- creation UI aborts the share ceremony and drops reachable phrase references on app background.

Limitations:
- JavaScript phrase strings and strings created by React Native TextInput cannot be overwritten.
- The Shamir package may create internal temporary copies that NovaX cannot directly wipe.
- JS engine/JIT/GC and native bridge copies are outside the guarantees of `Uint8Array.fill(0)`.
- A callback receiving a root buffer could copy it; production native signer boundary must borrow/consume the buffer without exporting it and must be independently reviewed.

Therefore this is improved best-effort cleanup, **not proof of zero residual memory**.

### 4. Unified sensitive-data egress policy (network allowed)

Vault networking is permitted. No global network block or blanket network interception is required. The policy classifies data rather than disabling connectivity:
- Never egress: Vault root, X share mnemonics, raw Shamir shares, private keys, derivation intermediates and recovery inputs.
- Network permitted: public addresses and public share descriptors.
- Network broadcast permitted only after explicit user authorization: transaction payloads and transaction signatures.
- Unknown data classes fail closed at explicit serialization/export boundaries.

Added `vault-data-egress-policy.js` and tests for these classifications. Static source checks still prevent direct secret logging and direct telemetry imports from the Vault secret-handling modules. This is a unified data-classification guard, not a global network interceptor or a claim that every app call site has already been audited.

### 5. Native and physical acceptance

Added the native key-engine bridge contract and five-chain derivation profile specification. Android/iOS CI build jobs remain the next verification gate; no physical-device tests have been performed. Simulator builds are not evidence of physical device memory erasure, Keychain/Keystore semantics, OS backup exclusion or cross-device recovery. These remain release gates.

## Current release decision

- Ordinary wallet remains on the conventional BIP-39 path.
- Vault remains on independent NXMS-2 X share mnemonics only.
- Ordinary BIP-39, passwords, cloud backups, HMAC capsules and device-local markers are not Vault recovery credentials.
- Vault stays disabled until lockfile/SRI verification, independent five-chain signer review, sensitive-data egress audit, native memory review and physical Android/iOS acceptance all pass.
- No claim of absolute zero residual memory is made or technically supportable by the current JavaScript implementation.


### 6. Optional three-segment local password gate (2026-12-31)

- Added `NovaX-Vault-three-segment-password-gate.md` and linked it from the V2 implementation plan.
- Product rule: optional three-field password entry; the three ordered fields form one password with a combined minimum of 8 characters.
- Security boundary: this password is local live-session authorization only. It cannot restore/recreate a Vault, reconstruct the root, replace original Shamir shares, bypass the original k-of-n threshold, or act as a cross-device recovery credential.
- The password feature is specification-only. Native-only secure input, KDF, rate limiting, lifecycle handling, Android/iOS parity, no-egress tests and independent review are not implemented yet.
- The five-chain native derivation/signing work remains at interface/specification stage; no production native key engine or five-chain test vectors are claimed.


### 6. Three-segment password scope tightened (2026-12-31)

- User clarified the password's sole purpose: local confirmation of an outgoing payment signature.
- It must not be used for general Vault access, Vault unlock, creation, recovery, root reconstruction, share recovery, migration or cross-device recovery.
- Three ordered input segments form one password, combined minimum 8 characters; successful verification must authorize only one reviewed transaction digest and must not be reusable.
- Updated the dedicated security specification and V2 implementation plan. Native secure input, digest binding, rate limiting, lifecycle clearing, cross-platform tests and independent review remain unimplemented.
