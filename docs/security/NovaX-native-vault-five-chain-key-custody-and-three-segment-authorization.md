# NovaX Native Vault + Five-Chain Signing Boundary

**Implementation status:** architecture and interface contract; native cryptographic implementation is still pending. Vault must remain disabled.

## Key custody decision

WDK is never a key custodian and never receives any Vault secret. This is a hard architectural boundary, not a configuration option.

- The native Vault engine on Android/iOS owns the Vault root in native memory.
- The native engine derives chain-specific private keys internally and retains them in native memory only for the operation/session lifetime.
- No Vault root, share phrase, share bytes, seed, private key, derivation intermediate, password or reusable signing authorization token may cross the React Native bridge or enter WDK.
- WDK may be used only for public-chain orchestration: RPC, public address/balance lookup, fee estimation, unsigned transaction construction and broadcast of a user-authorized signed artifact.
- The native engine parses and canonicalizes the unsigned transaction, computes the digest, shows the review UI, authorizes and signs. The bridge returns only public address, digest and signed transaction artifact.
- If a WDK provider or wallet adapter requires a raw private key or seed, that adapter is not used for Vault. There is no key-export compatibility shim.
- BTC remains native PSBT parse/review/signing first; WDK BTC stays read-only/provider-only until a safe signed-PSBT submission path is proven.

## Native five-chain key engine

One Vault root is expanded through frozen, chain-separated derivation domains and reviewed path profiles. Ethereum and BNB share EVM transaction mechanics but use distinct domain separation and explicit chain/network binding. TRON uses native transaction parsing and signing. Bitcoin uses native PSBT parsing, UTXO/output/change/fee review and signing. Solana uses native Ed25519 derivation and message/instruction parsing; versioned transactions are accepted only when lookup tables are fully resolved.

Every chain implementation must have independently generated known-answer vectors for derivation, address encoding, transaction digest and signature verification. Do not enable a chain based on interface stubs or address-only demos.

## Three-segment password input: one credential, one signature

The three visible fields are purely a presentation/input layout. They form **one single passphrase** by concatenating the three segments in their displayed order. They are not three passwords, not three authentication factors and not Shamir shares.

- Combined passphrase minimum: 8 characters; recommend 12 or more.
- No trimming, case folding, Unicode normalization or other silent mutation.
- The three segments are collected inside native secure UI. Plaintext segments and the combined passphrase never cross the React Native bridge.
- Native verification authorizes only the exact pending transaction digest, chain, network, account and short-lived session/nonce.
- Authorization is one-shot. It is consumed by the corresponding signature and cannot be reused for another transaction.
- Any change to recipient, amount, fee, calldata, UTXOs, outputs, program instructions or other signed bytes invalidates the review and requires a new native confirmation.
- Clear segment buffers, combined passphrase and authorization state on success, failure, cancel, timeout, app background, process interruption and transaction mutation.
- No email/cloud reset, recovery questions, password hint or use of this passphrase for Vault unlock, creation, recovery, root reconstruction or cross-device restore.
- Argon2id parameters must be selected through native-device benchmarks and security review; do not hardcode unbenchmarked cost parameters.

## Delivery gates

1. Implement Android and iOS native modules with the same fail-closed contract.
2. Complete secure native input and one-shot transaction-bound authorization on both platforms.
3. Implement chain-native parsing/signing and freeze reviewed test vectors.
4. Verify WDK receives no Vault secret using source-to-sink tests and runtime instrumentation.
5. Complete Android/iOS physical-device tests, cross-device original-share recovery, app lifecycle interruption and independent security review.
6. Keep isAvailable=false and all Vault signing unavailable until every gate passes.