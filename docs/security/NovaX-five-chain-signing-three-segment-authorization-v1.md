# NovaX five-chain signing and three-segment authorization contract v1

Status: **architecture contract only; no production signer or native three-segment UI is implemented.** This document does not enable Vault or authorize an app build.

## Product and key boundary

- NovaX is Vault-only. There is no ordinary BIP-39 wallet creation, import, restore, derivation or signing product flow.
- Vault root recovery is possible only from original NXMS V2 shares belonging to the same ceremony and meeting that ceremony's original k-of-n threshold.
- Root, shares, child private keys, password segments and authorization state remain in the Rust/native security boundary. They must never enter JavaScript, React state, WDK, RPC, analytics, crash reports, logs, clipboard or cloud backup.
- WDK may fetch public chain data, build unsigned transactions, broadcast a user-authorized signed artifact, and query public transaction status. WDK is never a key holder or signer.
- The Rust core remains fail-closed until derivation, signing, native UI, platform parity and release tests are complete.

## Five-chain transaction family

| Chain | Unsigned input | Native signing family | Mandatory native verification before returning artifact |
|---|---|---|---|
| Ethereum | EVM transaction bytes | secp256k1 ECDSA; EIP-1559 v1 | Parse typed transaction; verify chain ID, nonce, recipient, value, calldata, gas fields and signer recovery |
| BNB Smart Chain | EVM transaction bytes | Same EVM signing family | Verify BSC chain ID and all transaction fields; same root/path policy as ETH only after derivation profile is approved |
| TRON | Protobuf transaction | secp256k1 ECDSA over canonical raw_data hash | Parse raw_data and contract payload; verify network context, owner address, expiration and recovered signer |
| Bitcoin | PSBT | secp256k1 ECDSA, SegWit v0/BIP-143 for v1 | Validate every input/UTXO/script, amounts, fee, change, sighash and final transaction; Taproot excluded from v1 |
| Solana | Serialized message | Ed25519 | Parse message; verify cluster, fee payer, recent blockhash, account metas, instructions/program IDs and signature |

No chain may sign an opaque byte blob. A chain parser must reject malformed, ambiguous, unsupported or non-canonical payloads before any password prompt.

## One transaction, one authorization

The three-segment password is exclusively a local confirmation/authorization factor for signing one reviewed outgoing transaction. It is not a Vault unlock password, root reconstruction secret, share recovery mechanism, cross-device recovery method or substitute for original shares.

The signing sequence is:

1. WDK obtains public data and constructs one unsigned transaction. It has no access to Vault secrets.
2. Native Rust parses the exact chain-specific payload and derives a canonical transaction digest using the chain's specified serialization/signing rules.
3. Native UI displays the verified human-readable transaction summary: chain/network, sender, recipient, asset/amount, fee, contract/program details and warnings. Any field that cannot be decoded safely is explicitly shown as unknown and cannot be silently hidden.
4. Shield risk results are presented as advisory warnings with severity and provenance. A risk warning, unknown reputation, unavailable risk provider or low-confidence assessment must not silently cancel or intercept the user's transfer intent.
5. Native code independently checks transaction integrity, network identity, account ownership, parser consistency and any signed assessment metadata supplied. A digest mismatch, malformed payload, wrong chain/network/account, invalid signature, replayed authorization or signer mismatch is a security-integrity failure and must refuse signing.
6. Only after the user explicitly chooses to continue does native UI collect all three password segments. The segments are handled and validated inside native code; they never cross the JS bridge and are never sent to WDK/RPC.
7. Native code creates an ephemeral authorization bound to exactly one tuple: (Vault session, chain, network ID, account, canonical transaction digest, authorization nonce, expiry). It is consumed once and invalidated on payload change, account/network change, timeout, cancellation, app backgrounding, session disposal or failed validation.
8. The native signer signs only the reviewed canonical transaction. It verifies the produced signature and recovered/public signer locally before returning a public signed artifact.
9. WDK broadcasts only that artifact after a separate explicit broadcast authorization. The returned transaction ID and chain are checked against the signed artifact.

The password must not be cached as reusable authorization. No reusable authorization token may be exposed to JavaScript. The exact local verifier/credential-storage construction remains an implementation decision for the native security design and must not be improvised in UI code.

## Shield policy: advisory risk versus hard integrity

Shield must never be implemented as a transfer-intent veto based only on risk severity. Risk results (including high risk, unknown token reputation, missing simulation, unavailable provider or stale reputation) are shown to the user with an explanation and explicit acknowledgement. The user may continue unless a separate, deterministic integrity/security invariant fails.

Hard refusal is limited to conditions such as:
- transaction bytes differ from the bytes shown to the user or from the canonical digest;
- wrong chain, network, account, sender or signer;
- malformed or unsupported transaction serialization that cannot be safely interpreted;
- invalid cryptographic attestation where the app is relying on that attestation as an integrity proof;
- replayed, expired, mismatched or already-consumed single-use authorization;
- signature verification or final signed-artifact validation failure.

A missing or invalid optional risk receipt must not be conflated with transaction-integrity failure. The implementation must distinguish an advisory assessment from a cryptographic integrity proof. Do not make the receipt a mandatory risk-provider availability gate.

## Root-to-chain derivation is frozen: Scheme A

The user explicitly selected Scheme A on 2027-01-01. The normative rules are frozen in [NovaX Vault Derivation Profile v1 — Scheme A](./NovaX-Vault-derivation-profile-v1-SCHEME-A-FROZEN.md): the 32-byte NXMS V2 Vault Root is passed directly as the seed message to standard BIP-32 master generation for secp256k1 and standard SLIP-0010 master generation for Solana Ed25519. No per-chain HKDF is used. ETH and BNB share coin type 60 and the same account key/address. TRON uses coin type 195, Bitcoin v1 is testnet-only with BIP-84 coin type 1, and Solana uses SLIP-0010 coin type 501.

This decision freezes the protocol only. Production derivation, addresses, signatures, testnet transfers and app release remain blocked until reviewed pinned dependencies, independent known-answer vectors, Rust implementation, Android/iOS parity and all Vault/security acceptance gates pass.

## Cross-platform contract

Android JNI and iOS Swift FFI must call the same Rust implementation and produce byte-identical public outputs for the same test vectors. Kotlin/Swift own the native UI and lifecycle; the JS bridge receives only opaque session IDs, public addresses and public signed artifacts.

Required native API behavior:
- deriveAddress returns a public address only.
- authorizeAndSignTransaction accepts public unsigned transaction data and metadata only; it triggers native transaction review and native three-segment entry. It does not accept password text from JS.
- Native code owns authorization nonce, expiry, consumption and invalidation.
- App background, screen lock, cancellation, timeout, process lifecycle hooks and explicit disposal clear temporary password and transaction authorization buffers.
- Every share display remains one-share-at-a-time, native-only, masked by default and forward-only.

## Internal release gates for commercial readiness

1. Freeze derivation profile and publish independent known-answer vectors for all five chains.
2. Pin and internally review exact cryptographic dependencies, source archives, lockfiles, release integrity and license/maintenance status.
3. Implement Rust BIP-32/SLIP-0010, public-key/address encodings and five chain-specific parsers/signers; no hand-rolled primitives.
4. Add negative, fuzz, differential and KAT tests for parsing, serialization, address derivation, signing, signature recovery/verification and wrong-network cases.
5. Implement Android JNI and iOS Swift FFI against the same Rust ABI; run actual native runtime tests on both platforms.
6. Implement native-only Vault creation, one-share display, backup acknowledgement, original-share restore, session expiry, lifecycle disposal and secure-memory handling.
7. Implement native transaction review and the three-segment single-use authorization state machine described above.
8. Verify Shield advisory UX separately from hard transaction-integrity checks; verify WDK is broadcast-only.
9. Complete internal evidence for bridge/egress/log/crash/analytics/clipboard/network/memory/exception/replay and cross-device recovery tests. External cryptographic audit is not a prerequisite per product direction, but unresolved internal findings must remain release blockers.
10. Only after all gates pass, build fresh Android and iOS packages from the same commit, install and launch them, and complete five-chain testnet transfers. Old app artifacts are not eligible for acceptance. No mainnet funds or real assets before testnet acceptance.

## Verified baseline at the time this contract was drafted

- Rust Shamir/NXMS frame and phrase create/restore paths exist, with tests.
- Android Rust target build and JNI host smoke test passed in workflow run 53125414508.
- In that same workflow run, the iOS Rust/Swift job was **cancelled**, not passed.
- Rust C ABI nx_derive_address and nx_sign_authorized_transaction still return NotImplemented; nx_core_is_available() returns 0.
- Kotlin and Swift Expo module methods still reject secret operations; no production native Vault UI or three-segment authorization UI exists.
- Therefore this document records the required integration contract, not completed functionality or commercial readiness.
