# NovaX five-chain native signing implementation plan

**Status: implementation contract / native cryptography not yet implemented. Vault remains fail-closed.**

This document converts the existing native-engine boundary into chain-specific implementation and acceptance work. It does not authorize enabling the native module.

## Architecture invariant

The native Vault engine is the only owner of the recovered 32-byte root, chain derivation material, child private keys, and signing authorization. React Native and WDK may handle public metadata, unsigned transaction construction, RPC, fee estimation, and broadcast only where the exact module API supports it. The bridge receives only public addresses, public descriptors, and a signed transaction artifact.

The three-segment password is collected and verified by native UI for one pending transaction only. It is not a Vault unlock, recovery, migration, or share credential.

## Shared EVM engine: Ethereum + BNB

Implement one secp256k1/EVM transaction-signing core with chain-specific configuration:

- Ethereum and BNB share canonical EVM transaction parsing, RLP/EIP-2718 handling, digest construction, low-s signature policy, and signed-transaction serialization.
- Keep separate derivation domains: `NovaX/Vault/Chain/ethereum/...` and `NovaX/Vault/Chain/bnb/...`. Do not derive BNB from the Ethereum child key or reuse the same account key.
- Bind signing review and authorization to chain ID, network, account index, transaction digest, and expiry.
- Reject chain-ID mismatch, unsupported transaction envelope, malformed RLP, invalid integer encoding, unexpected sender, and any post-review payload mutation.
- Display recipient/contract, native value, network, fee estimate, calldata classification, and an explicit warning for unknown contract calls. Never label unverified token metadata as trusted.

Acceptance:
1. Same test root produces distinct ETH and BNB private/public keys and addresses.
2. Both engines pass published EVM transaction vectors and local sign/verify tests.
3. Wrong chain ID, replay/mutation, malformed envelope, and altered calldata are rejected.
4. The native review digest equals the digest actually signed and broadcast.

## TRON native transaction parser + signer

- Parse the protobuf transaction envelope and raw_data natively; reject unknown critical fields and non-canonical or malformed encodings.
- Review owner address, destination/contract, TRX amount or token contract/amount, expiration, reference block, fee limit, and contract type.
- Validate the transaction's owner address against the selected native-derived TRON account.
- Sign the canonical TRON transaction digest with the native secp256k1 key and serialize the signature into the expected signed transaction format.
- Reject expired transactions, unexpected owner, unsupported contract types, mutation after review, and network/account mismatch.
- Token display metadata must be treated as untrusted until independently verified.

Acceptance:
- Known-answer address and signature vectors; verify against independent TRON implementation.
- Malformed protobuf, unknown contract, expired transaction, altered raw_data and owner mismatch tests.
- Cross-platform byte-identical canonical digest and signature verification.

## Bitcoin native PSBT parser + reviewer + signer

- Native parser must support the explicitly selected PSBT versions and reject unsupported versions rather than downgrade.
- Validate global, input and output maps, key/value encodings, UTXO data, witness/non-witness consistency, derivation paths, script types and sighash flags.
- Reconstruct and verify each input's previous output and value. Compute total inputs, total outputs, fee, change candidates, and fee rate with overflow-safe arithmetic.
- Review every recipient output and amount; identify change only when proven by the native derivation policy. Never trust a caller-supplied "change" flag.
- Enforce supported script policy (initial target: native SegWit P2WPKH under the frozen BIP-84 path); reject unsupported scripts, unknown critical proprietary fields, ambiguous change, missing UTXO data, and unsafe sighash modes.
- Sign only the selected inputs natively, finalize the PSBT, and return the signed PSBT/transaction artifact. Never return WIF, xprv, private key or seed.
- WDK BTC remains provider/read-only until the pinned beta.17 module's signed-PSBT submission route is proven not to invoke its own signer.

Acceptance:
- BIP-174/BIP-370 vectors for supported formats; independent parser differential tests.
- Fee, change, UTXO substitution, duplicate input, dust, overflow, sighash, and output-mutation adversarial tests.
- Confirm the final transaction's inputs/outputs exactly match the native review.

## Solana native Ed25519 derivation + signing

- Implement the frozen NovaX HKDF-SHA-512 domain followed by SLIP-0010 Ed25519 hardened derivation; keep all seed and key bytes in native memory.
- Use the exact path `m/44'/501'/{accountIndex}'/0'` only after vectors and compatibility review are frozen.
- Parse the canonical Solana message natively, including versioned messages and address lookup tables only when fully resolved and validated.
- Review fee payer, signer set, recent blockhash, program IDs, account writable/signer flags, lamports, token mint/recipient/amount, and instruction data.
- Reject unresolved lookup tables, unexpected signers, unknown high-risk program instructions, invalid account ordering, and any message mutation.
- Sign the exact canonical message with Ed25519 and return only the signature/serialized signed transaction artifact.

Acceptance:
- SLIP-0010 known-answer vectors and independently verified Solana signatures.
- Legacy and versioned-message vectors; lookup-table, signer, program, amount, and message-mutation tests.
- Cross-platform address/signature parity.

## Native primitive selection gate

Before production code is enabled, pin the exact native libraries and versions for:
- Shamir/NXMS share processing;
- HKDF-SHA-512 and secure zeroization;
- BIP-32/secp256k1 and deterministic signature behavior;
- SLIP-0010/Ed25519;
- EVM RLP/EIP-2718 parsing;
- TRON protobuf parsing;
- Bitcoin PSBT/BIP-174/BIP-370 parsing and sighash;
- Solana message parsing and address lookup resolution.

Do not hand-roll cryptographic primitives. Review maintenance status, platform support, license, source provenance, known advisories, reproducible builds, and independent audit scope. The existing Shamir 0.0.4 provenance is not by itself a security approval.

## Delivery sequence

1. Freeze derivation and transaction-format vectors.
2. Select/pin native primitives and complete dependency threat review.
3. Implement common native memory/session and HKDF boundary.
4. Implement EVM shared engine with independent ETH/BNB domains.
5. Implement TRON parser/reviewer/signer.
6. Implement BTC PSBT parser/reviewer/signer.
7. Implement Solana Ed25519 derivation/message parser/signer.
8. Add native adversarial tests and cross-platform parity.
9. Integrate safe WDK unsigned-transaction and broadcast adapters.
10. Complete physical-device, source-to-sink egress and independent security reviews.

**Release remains blocked** until every stage passes. Keep `isAvailable=false` and do not route production Vault transactions to JavaScript/WDK signers.
