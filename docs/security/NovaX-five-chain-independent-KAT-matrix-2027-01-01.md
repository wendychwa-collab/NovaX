# NovaX five-chain independent known-answer test matrix

Date: 2027-01-01
Status: **test architecture and coverage matrix; expected cryptographic outputs must be independently sourced before activation**

## Goal

Prepare Rust host tests, Android Kotlin instrumentation and iOS Swift XCTest before production cryptographic implementation is complete. All three platforms consume the same versioned JSON corpus. No platform may generate its own expected outputs.

The existing `test-vectors/fixtures/novax-native-vectors-v1.json` includes synthetic HKDF-SHA-512 domain-separation cases for five chain labels. Those vectors test HKDF only. They are NOT address derivation, private-key derivation, transaction serialization or signature KATs.

## Required fixture metadata

Every vector must contain:
- stable vector ID and corpus version;
- algorithm/profile and normative standard or independent reference implementation;
- exact source revision, test command and source artifact checksum;
- input bytes in hex/base64, never live secrets;
- expected output bytes in hex/base64;
- expected failure code for negative vectors;
- explicit synthetic-test-only notice where applicable.

Expected values must be independently generated or taken from normative published test vectors. Never fill expected outputs by copying the implementation under test. Never invent expected addresses/signatures.

## Matrix

| Suite | Coverage | Expected-value provenance |
|---|---|---|
| NXMS frame | 56-byte frame, 41 indices, padding, checksum, parser rejection | Protocol reference implementation, internal review |
| Shamir | split/reconstruct for supported k/n; all k-subsets; extra-share consistency | Independent implementation plus published scheme references |
| Full set commitment | exact byte preimage, SHA-256, 128-bit truncation, same-root distinct ceremonies | Independent second implementation |
| Mixed-set attacks | mix shares from different ceremonies with same root/k/n; mismatch commitment and polynomial | Adversarial independent generator |
| Root/session | CSPRNG failure, root domain separation, session isolation/dispose, use-after-dispose | Reviewed reference profile and state-machine model |
| Ethereum | secp256k1 child key, public key, address, EIP-55, legacy/EIP-1559 serialization, signing and recovery | Published vectors and independent client |
| BNB Smart Chain | EVM derivation/address and chain-ID-bound transaction signing | EVM vectors; BSC chain-specific independent transaction |
| TRON | key/address Base58Check, TRON transaction digest and signature | TRON protocol vectors and independent implementation |
| Bitcoin | selected script/address profiles, BIP32 derivation if approved, transaction sighash and DER/low-S signature | BIP test vectors and independent Bitcoin implementation |
| Solana | SLIP-0010 Ed25519 derivation, public key, address and transaction message signature | SLIP-0010/Ed25519 vectors and independent Solana implementation |
| Negative/parity | malformed input, wrong network, wrong chain, wrong account, replay, mutation, duplicate shares, mixed ceremony, cross-platform byte parity | Explicitly authored negative cases and independent review |

## Chain profile freeze required before expected outputs

Do not claim "five-chain derivation" until the project freezes:
- derivation path and account/address index policy for each chain;
- curve and derivation scheme per chain;
- Bitcoin address/script types and network versions;
- EVM chain IDs and transaction envelope support;
- TRON network/address/transaction encoding;
- Solana derivation and transaction-message profile;
- canonical unsigned transaction parser and signed output format.

No arbitrary message signing or arbitrary typed-data signing is implicitly authorized by payment signing support.

## Cross-platform execution

The same fixture bytes must be loaded without transformation by:
1. Rust `cargo test --locked`;
2. Android Kotlin/JNI instrumentation;
3. iOS Swift XCTest via the Rust static library.

Each runner emits vector ID, pass/fail, implementation version, target triple and corpus SHA-256. Never print secret test material beyond the explicitly synthetic fixture corpus.

## Release gate

A vector suite is accepted only when expected outputs have independent provenance and all three platforms match byte-for-byte. HKDF-only success is not a five-chain wallet acceptance result. Vault remains unavailable for real secret operations until all required suites and documented internal security reviews pass.


## Current Rust Shamir implementation status

An internal Rust implementation is present in `native/novax-crypto-core/src/shamir.rs` with the current proposed profile:
- GF(256), irreducible polynomial 0x11b;
- 32-byte root, 32-byte share values, coordinates 1..n;
- 2 <= k <= n <= 255;
- independent OS-random polynomial coefficients per root byte;
- exact Full Share-set Commitment preimage defined in the NXMS V2 proposal;
- reject duplicate coordinates, mixed commitments, inconsistent extra shares and commitment mismatches;
- zeroize RootSecret, share values, coefficient buffers and commitment preimage on drop/completion.

Tests cover the AES-field multiplication known-answer 0x57 * 0x83 = 0xc1, all k-subsets for 2-of-3 / 3-of-5 / 5-of-7, same-root same-k/n cross-ceremony mixing, duplicate coordinates, mutated extra shares, threshold errors and OS-random generation. CI has not yet confirmed these tests pass. The module is not yet connected to FFI, Root/Session registry, NXMS frame serialization, Android JNI or iOS Swift.
