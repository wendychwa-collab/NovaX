# NovaX TRON native-core parallel workstream

Date: 2027-01-02
Status: parallel implementation workstream opened; NOT accepted and NOT production-enabled.

## Scope

Build an independent NovaX-owned Rust transaction core for TRON, including native Protobuf transaction parsing/building, TRX transfers, supported TRC-20 transfer/approval decoding, canonical serialization, transaction-ID calculation, signing preimage construction, and independent signed-transaction read-back. Keep this work isolated from the EVM implementation while the EVM seven-workstream program proceeds in parallel.

## Hard security boundaries

- Vault Root, NXMS shares, mnemonics, private keys, derivation intermediates and three-segment credentials stay inside the native Rust boundary.
- No WDK stock signer, JavaScript signer, mock signer, or key-export fallback.
- Parse the actual raw transaction and contract parameter bytes; never infer token identity from name/logo.
- Bind chain/network, owner, recipient, token contract, amount/allowance, fee/resource limits, expiration/reference block fields, raw payload digest and authorization digest.
- Any post-review mutation invalidates authorization and must produce no signed envelope.
- Unknown or unsupported contract types/selectors remain explicitly unverified and cannot be signed.
- Shield remains advisory-only. Native parser, authorization binding and signer enforce integrity.
- Keep production signing fail-closed and do not send real assets.

## Work packages

1. Upstream source audit: identify exact WDK/TRON and any native Protobuf reference versions, commits, paths, licenses, dependency trees and source notices. Do not copy/adapt code until the ledger is complete.
2. Protocol model: document TRON transaction protobuf schema, raw_data canonicalization, txID hash domain, TAPOS/reference-block fields, expiration, permission ID and fee/resource fields.
3. Rust implementation: introduce NovaX-owned modules with bounded parsing, canonical serialization and checked integer/length handling.
4. Contract decoding: support only explicitly reviewed TRX and TRC-20 methods; reject unknown selectors, malformed ABI, unsupported contract types and ambiguous effects.
5. Fixed vectors: pin independently sourced WDK/NovaX vectors for unsigned bytes, txID, signing digest, signed bytes, recovered signer and read-back.
6. Negative tests: mutate owner, recipient, amount, token contract, spender, allowance, chain/network, reference block, expiration, fee/resource fields and contract parameters after authorization; every mutation must reject and emit no signed envelope.
7. Cross-platform evidence: Rust tests, strict -D warnings, Android JNI and iOS Swift FFI compile/runtime verification when the native interface is ready.
8. Security review: memory zeroization, parser fuzzing, integer/length limits, replay/expiry checks and no secret leakage through RPC/logs/analytics/crash reports.

## Acceptance

No module is accepted from compilation alone. Required evidence includes source/license ledger, immutable fixed vectors, positive/negative tests, strict CI, independent verification, and Android/iOS FFI evidence. This branch is intentionally stacked on `fix/vault-secret-boundary-kat`; do not merge it into main or enable TRON signing until the integration and security review gates are met.
