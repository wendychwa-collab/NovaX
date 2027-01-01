# NovaX shared cross-platform KAT fixture contract

Date: 2027-01-01
Status: test contract draft; no cryptographic expected values approved

## Purpose

Define one machine-readable test-vector corpus consumed byte-for-byte by the Rust host test runner, Android Kotlin instrumentation tests and iOS Swift XCTest. The fixtures are public synthetic inputs only. They are not production secrets and must never contain a user's mnemonic, share, root or private key.

## Fixture provenance rule

Every positive expected value must cite one of:
- a normative public specification and exact section/vector identifier; or
- an independently reviewed reference implementation, immutable source revision, exact command and output digest.

A NovaX implementation must never be the sole oracle for its own expected values. If an independent oracle cannot produce an expected result, the vector is marked blocked, not generated from the implementation under test.

## JSON contract

Each vector record contains:
- schema_version: fixture schema version;
- vector_id: immutable unique ID;
- status: approved, draft, or blocked;
- category: nxms_frame, shamir, root, session, chain_derivation, transaction_signing, or negative;
- algorithm and domain: exact algorithm and domain-separation label;
- chain, network, path: present only for chain vectors;
- input: public synthetic input, encoded as lowercase hex or explicit UTF-8;
- expected: independently sourced outputs; absent for blocked vectors;
- provenance: specification URL/section or reference source commit, command, and output digest;
- negative_case: expected stable error code and rejection stage for negative vectors;
- platforms: required runners rust, android, ios.

## Example schema-only record

This example is intentionally not a KAT and contains no cryptographic expected value:

~~~json
{
  "schema_version": 1,
  "vector_id": "NXMS-FRAME-DRAFT-0001",
  "status": "draft",
  "category": "nxms_frame",
  "algorithm": "NXMS-V2-fixed-frame",
  "domain": "NovaX/NXMS-V2",
  "input": {
    "frame_hex": null,
    "word_indices": null
  },
  "expected": null,
  "provenance": {
    "kind": "pending-independent-review",
    "reference": null,
    "revision": null,
    "command": null,
    "output_sha256": null
  },
  "negative_case": null,
  "platforms": ["rust", "android", "ios"]
}
~~~

## Mandatory vector suites

### NXMS and Shamir
- exact 56-byte / 41-word encoding, 3 zero padding bits and round trip;
- k-of-n reconstruction for each explicitly supported profile;
- all tested subsets of size at least k reconstruct the same root;
- fewer than k shares fail;
- duplicate x, mixed k/n, mixed full share-set commitments and wrong reconstructed full share-set commitment fail, including shares from separate split ceremonies that reused the same root and k/n;
- malformed word, normalization, checksum, padding, frame length and version fail.

### Root and session
- root generation from platform CSPRNG;
- domain-separated full share-set commitment over the root, k/n and complete canonical Shamir polynomial/share set;
- opaque session creation, expiry, cancellation and one-time disposal;
- invalidated, stale, replayed and cross-domain handles reject;
- no session survives failed recovery or failed commitment validation;
- zeroization is tested for success, failure, cancellation and background lifecycle as far as each platform can observe.

### Five-chain derivation
Separate independently sourced vectors for Ethereum, BNB Smart Chain, TRON, Bitcoin and Solana:
- derivation path and network identity;
- public key serialization;
- address bytes and human-readable encoding;
- wrong chain, wrong network, wrong account and invalid key rejection.

### Transaction signing
Per-chain unsigned transaction parsing, canonical digest, signature generation and independent signature verification. Negative vectors include changed recipient, amount, fee, nonce/sequence, chain/network, sighash, recent blockhash, malformed payload, wrong account, altered Shield receipt, digest mismatch, replay and expired authorization.

### Cross-platform parity and leakage
- the same JSON fixture file hash is recorded by Rust, Android and iOS jobs;
- public outputs and error codes are identical;
- no secret canary bytes/words occur in logs, analytics, crash reports, RPC payloads, Worklet messages, JS bridge values or test artifacts.

## Runner acceptance

A platform is green only if it reports:
- fixture file SHA-256;
- exact test command and toolchain versions;
- passed/failed/skipped counts (blocked vectors are not counted as passes);
- vector IDs executed;
- artifact/commit SHA;
- independent oracle provenance for every expected value used.

A test that only checks exported ABI symbols, function existence, or NotImplemented status is an ABI regression test, not a cryptographic KAT.

## Current release gate

No real expected crypto outputs are approved in this document. The test corpus is not complete. Do not mark any chain, Shamir, Root or Session operation complete until the relevant independent vectors pass on Rust and both native platforms.
