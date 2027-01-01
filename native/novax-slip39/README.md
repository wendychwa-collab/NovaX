# NovaX SLIP-0039 Native Module

Status: **architecture scaffold only — not implemented, not accepted, not enabled**.

This directory is the dedicated home for NovaX's standards-conformant SLIP-0039 module. The intended implementation is a NovaX-owned, security-hardened Rust implementation that follows the normative SLIP-0039 specification exactly for mnemonic encoding, metadata, Shamir sharing, encryption/decryption, checksum, and recovery.

## Non-negotiable boundaries

- Preserve the normative SLIP-0039 wire/mnemonic format. Do not silently add NovaX fields, change the wordlist, reorder words, or alter the checksum.
- Keep the implementation native Rust. No mnemonic, share, passphrase, pre-master secret, master secret, root secret, private key, or intermediate secret may pass through JavaScript, WDK, RPC, analytics, logs, or crash reporting.
- Use the official specification and official test vectors as conformance references. An upstream reference implementation is a test oracle/reference, not automatically a production dependency.
- Keep NovaX's three-segment credential verifier and transaction authorization separate from SLIP-0039 passphrase semantics. Never concatenate credentials or silently use them as a passphrase.
- The first product profile is a single SLIP-0039 group with ordinary member T-of-N recovery. The format/module must preserve standard multi-group capability for a later Vault Group product, but enterprise orchestration is not in this phase.
- Composite two-word/three-word/four-word coordinate research must remain a separate experimental project. It must not alter standard SLIP-0039 mnemonics or claim standard interoperability.
- No production recovery, signing, or mobile release is enabled by the existence of this scaffold.

## Planned implementation areas

1. Normative constants, wordlist provenance, and version/profile validation.
2. Mnemonic encode/decode and RS1024 checksum.
3. SLIP-0039 Shamir split/recover, including group/member thresholds and metadata.
4. Standard secret encryption/decryption and passphrase handling.
5. Constant-time and memory-hygiene review where applicable, explicit zeroization, and error-path tests.
6. Independent known-answer tests against official vectors and a separately implemented oracle.
7. Fuzzing of mnemonic parsing, checksum, metadata, share mixing, thresholds, and recovery.
8. JNI and Swift FFI boundaries with zero-secret-transit tests.
9. Vault lifecycle integration and five-chain address continuity checks.

## Acceptance

This module is not accepted until normative conformance vectors, independent cryptographic review, Rust test suite, fuzz campaign, Android JNI and iOS Swift FFI tests, memory/zeroization review, cross-device recovery, and five-chain address comparisons all pass.

## Mandatory NovaX authorization boundary

NovaX requires its three-segment credential for every outbound Vault payment/transfer and every protected user-authorized operation. The native Rust verifier checks the credential. This is an authorization factor, **not** the blockchain signature itself and **not** a private key. After successful verification, the native authorization layer must bind a one-time, short-lived approval to the exact reviewed transaction/operation (chain/network, account, destination, asset/contract, amount, fee limits, nonce/replay context, calldata/message, and operation type as applicable). Any post-authorization mutation invalidates approval and must prevent signing. The Vault native signer then creates the actual cryptographic signature using the Vault key.

Never concatenate the three credential segments and use them directly as a SLIP-0039 passphrase, seed, signing key, or private key. Do not send plaintext credentials or derived secrets to JS, WDK, RPC, analytics, logs, or crash reporting. Read-only actions need not request this authorization factor. Rate limiting and failure handling must not introduce an alternate recovery route.
