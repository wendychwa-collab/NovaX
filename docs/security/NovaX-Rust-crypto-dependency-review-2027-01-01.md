# NovaX Rust crypto dependency review — Scheme A derivation

Status: **candidate inventory only; not production-approved** (2027-01-01).

No cryptographic dependency is approved for release merely because it is pinned. Each exact release must be checked against its crates.io checksum, downloaded tarball, upstream source tag/commit, license, feature graph, maintenance/security advisories and platform build behavior. The generated Cargo.lock must be committed and used with `--locked`.

| Crate | Pinned candidate | Intended use | Review status |
|---|---:|---|---|
| `bip32` | 0.5.3 | BIP-32 secp256k1 master and child derivation | Candidate only; verify path handling and 32-byte seed semantics against BIP-32 vectors. The crate documentation notes BIP-43/44/49/84 purpose-specific support is not complete; NovaX must independently verify path semantics and must not infer purpose-specific validation from the crate. |
| `ed25519-dalek` | 2.1.1 | Ed25519 public key, signing and verification primitives for SLIP-0010 child key | Candidate only; verify source, zeroize feature, constant-time behavior and platform support. |
| `hmac` | 0.12.1 | HMAC-SHA512 used by SLIP-0010 | Candidate only; compare with RFC 4231 vectors and upstream RustCrypto source. |
| `sha2` | 0.10.9 | SHA-256/SHA-512 | Existing pinned dependency; retain source and checksum verification. |
| `sha3` | 0.10.8 | Keccak-256 for EVM/TRON address hashing | Candidate only; distinguish legacy Keccak-256 from standardized SHA3-256 and test against Ethereum vectors. |
| `ripemd` | 0.1.3 | HASH160 for Bitcoin P2WPKH | Candidate only; verify against published RIPEMD-160 and Bitcoin address vectors. |
| `bs58` | 0.5.1 | Solana public-key Base58 and TRON Base58Check | Candidate only; test leading-zero and checksum edge cases. |
| `bech32` | 0.9.1 | Bitcoin testnet SegWit v0 Bech32 | Candidate only; verify BIP-173 vectors, witness version and 8-to-5 bit conversion. |

## Source and release integrity gates

1. Cargo.lock must list exact versions and registry checksums for every package, including transitives. No git/path dependencies are allowed in the release graph unless separately approved and pinned to immutable commits.
2. Cargo's registry checksum verification must succeed from a clean cache. Preserve the exact downloaded crate archives and SHA-256/SRI evidence in CI artifacts.
3. For each direct dependency, compare the crate archive contents with the upstream release tag/source commit; record the exact upstream URL, tag/commit, archive SHA-256, license and maintenance/advisory review date.
4. Run `cargo tree --locked -e features`, `cargo metadata --locked`, `cargo test --locked` on host, Android targets and iOS targets.
5. Reject dependency updates that change transitive packages without a reviewed lockfile diff.
6. No dependency is considered audited solely because it belongs to RustCrypto or has documentation on docs.rs. This project has no external audit prerequisite; internal source and release verification remains mandatory.

## Current implementation boundary

The current branch adds derivation candidate crates and Rust address-derivation code. The committed lockfile has not yet been regenerated for these new dependencies, and no CI compile/test result has been observed for this branch. Therefore the code is **not yet build-verified**. Keep the public Vault capability disabled and do not expose the derivation ABI to the app until a clean locked build, independent known-answer vectors and Android/iOS FFI tests pass.

## Standards and upstream references

- BIP-32: https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki
- BIP-84: https://github.com/bitcoin/bips/blob/master/bip-0084.mediawiki
- SLIP-0010: https://github.com/satoshilabs/slips/blob/master/slip-0010.md
- EIP-55: https://eips.ethereum.org/EIPS/eip-55
- BIP-173: https://github.com/bitcoin/bips/blob/master/bip-0173.mediawiki
- bip32 0.5.3 docs: https://docs.rs/bip32/0.5.3/bip32/
- ed25519-dalek 2.1.1 docs: https://docs.rs/ed25519-dalek/2.1.1/ed25519_dalek/
- hmac 0.12.1 docs: https://docs.rs/hmac/0.12.1/hmac/
- sha3 0.10.8 docs: https://docs.rs/sha3/0.10.8/sha3/
- ripemd 0.1.3 docs: https://docs.rs/ripemd/0.1.3/ripemd/
- bs58 0.5.1 docs: https://docs.rs/bs58/0.5.1/bs58/
- bech32 0.9.1 docs: https://docs.rs/bech32/0.9.1/bech32/
