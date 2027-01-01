# ETH / BNB implementation status — EIP-1559 and secp256k1 review

Date: 2027-01-01

## Bitcoin route decision correction

Bitcoin Lightning is cancelled. NovaX retains native Bitcoin on-chain UTXO/PSBT as the intended Bitcoin route. Issue #27 is closed as superseded. Any WDK Bitcoin extraction is deferred until the ETH/BNB phase is complete.

## Work committed in this phase

- `native/novax-crypto-core/src/evm_builder.rs`: NovaX-owned unsigned EIP-1559 type-2 RLP envelope builder.
- `native/novax-crypto-core/src/lib.rs`: registers the EVM builder.
- The builder accepts only Sepolia chain ID 11155111 and BNB testnet chain ID 97, rejects inverted fee caps and zero gas limit, encodes nonce/fees/gas/to/value/data/access-list using canonical RLP and returns the unsigned signing preimage only.
- It does not sign, broadcast, query RPC, or accept key material.
- Unit tests cover Sepolia and BNB testnet builder-to-existing-parser roundtrip, network/fee/gas rejection, and deterministic envelope type. CI is not yet verified.

## Existing parser limitation confirmed

The existing `evm_parser.rs` already parses unsigned EIP-1559 envelopes, validates canonical RLP, network ID and fee ordering, and computes the Keccak-256 signing preimage digest. It deliberately rejects non-empty calldata and non-empty access lists. The standalone `evm_abi.rs` decoder currently handles only standard `transfer`, `approve`, and `transferFrom`; the end-to-end parser/review integration remains pending.

## secp256k1 dependency review

### Candidate: RustCrypto `k256 0.13.4`

- Exact version already present in `native/novax-crypto-core/Cargo.lock` as a transitive dependency.
- crates.io checksum from the committed lockfile: `f6e3919bbaa2945715f0bb6d3934a173d1e9a59ac23767fbaaef277265a7411b`.
- Registry source: `https://registry.crates.io` package `k256/0.13.4`; canonical upstream repository: `https://github.com/RustCrypto/elliptic-curves/tree/master/k256`.
- Package manifest declares `Apache-2.0 OR MIT`; Rust 1.65 MSRV.
- Pure-Rust secp256k1 implementation with ECDSA signing, verification and public-key recovery; low-S normalization support is documented.
- The crate README records prior NCC Group high-severity audit findings in ECDSA and Schnorr implementations, and says these were corrected. This is not a substitute for checking the exact release diff/advisories and running NovaX test vectors.
- The locked dependency graph already includes `k256 0.13.4`, `ecdsa 0.16.9`, and `elliptic-curve 0.13.8`; k256 is not yet a direct dependency in `Cargo.toml`.
- Docs.rs source/build evidence is Linux-hosted; it does not prove NovaX Android NDK or iOS target builds. Cross-target compile and runtime smoke tests are still required before approval.

### Decision

`k256 0.13.4` is the preferred candidate for the NovaX EVM signer over introducing a second C-backed signer path, because it is pure Rust and already locked. It is **not yet approved for production signing**. Before making it a direct dependency and enabling signing, CI must prove Android and iOS target compilation, deterministic ECDSA vectors, low-S enforcement, recovery parity, public-key/address derivation, independent verification and secret-buffer clearing. Exact crate archive/source checksum must also be compared against the lockfile checksum.

## Remaining work in required order

1. Finish native token-call parser integration and complete review effects, including token contract, recipient, spender, owner, amount and allowance. Continue rejecting unknown selectors, permit, multicall, and unsupported contract semantics.
2. Complete k256 source/advisory review and Android/iOS cross-target compilation; then add direct dependency and implement recoverable low-S ECDSA signing and independent verification.
3. Add pinned shared fixtures for Sepolia 11155111 and BNB testnet 97, covering native transfers and ERC-20/BEP-20 transfer/approval calls.
4. Implement signed type-2 RLP encoding, transaction hash, recovered sender verification and full parser -> review -> one-time authorization -> signer -> independent verifier roundtrip.
5. Keep `nx_sign_authorized_transaction()` NotImplemented and `nx_core_is_available() == 0` until the complete end-to-end and native mobile acceptance gates pass.

No testnet broadcast, APK/IPA build, or live signing is claimed by this document.
