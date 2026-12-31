# NovaX Vault custody hardening progress — 2026-12-31

## Work performed in this pass

### 1. Lockfile bootstrap

- Added a CI bootstrap job that generates a full npm workspace lockfile using npm 10 / Node 22.
- The generated lock resolved `shamir-secret-sharing@0.0.4` and validated its exact SRI:
  `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`.
- First CI attempt generated the lock but did not track it because it was untracked; the next attempt force-added it but push raced with newer branch commits and was rejected as non-fast-forward.
- The bootstrap workflow now fetches and rebases onto the latest branch before pushing the generated lock. The latest run must still complete and the root `package-lock.json` must be read back from GitHub before this is called done. Until then, lockfile is **pending**, not complete.

### 2. WDK dedicated signer boundary

- Inspected published source for WDK EVM, TRON, Bitcoin and Solana private-key signers.
- The stock signer modules expose private material through `keyPair.privateKey` / `privateKeyBuffer` while live, even though several provide a `dispose()` method. Therefore the stock classes are not approved as the Vault custody boundary.
- NovaX's isolated Vault signer contract now requires chain-specific signing methods and `dispose()`, and rejects adapters exposing `keyPair`, `privateKey`, `secretKey`, `mnemonic`, `seed` or key-export methods.
- Bitcoin uses `signPsbt`; EVM, BNB, TRON and Solana use `signTransaction`.
- The Vault runtime remains fail-closed and release-disabled. Native signer implementations and full five-chain test vectors are not yet implemented.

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

No physical-device tests have been performed by this CI pass. Android/iOS simulator builds are not evidence of physical device memory erasure, Keychain/Keystore semantics, OS backup exclusion or cross-device recovery. These remain release gates.

## Current release decision

- Ordinary wallet remains on the conventional BIP-39 path.
- Vault remains on independent NXMS-2 X share mnemonics only.
- Ordinary BIP-39, passwords, cloud backups, HMAC capsules and device-local markers are not Vault recovery credentials.
- Vault stays disabled until lockfile/SRI verification, independent five-chain signer review, sensitive-data egress audit, native memory review and physical Android/iOS acceptance all pass.
- No claim of absolute zero residual memory is made or technically supportable by the current JavaScript implementation.
