# NovaX native cryptography dependency audit gate — 2027-01-01

Status: **candidate review only; no cryptographic dependency approved for production integration.**

## Shamir candidate: vsss-rs 6.0.1

- Source: https://github.com/mikelodder7/vsss-rs
- Published crate/docs: https://crates.io/crates/vsss-rs/6.0.1
- Current documented release reviewed: 6.0.1.
- Scope described by upstream: Shamir secret sharing, plus Feldman and Pedersen verifiable secret sharing; byte-oriented GF(256) is available.
- Upstream README says LIT Protocol and Turnkey funded security audits.
- **Audit evidence gap:** the public README/docs reviewed here do not identify the audit firm, report URL, exact audited commit/tag, audited crate version, feature set, findings or remediation mapping. Therefore the statement that audits were funded is not sufficient to establish that crate version 6.0.1 and the exact GF(256) API/features intended by NovaX were in audit scope.
- Additional application-level requirements remain: exact 32-byte root semantics, 8–30 word NXMS2 encoding, share descriptor binding, unique indices, duplicate/mixed-set rejection, threshold semantics, authenticated share-set metadata, constant-time/zeroization review, Android/iOS FFI memory lifecycle and deterministic cross-platform vectors.

Decision: **do not pin or enable vsss-rs 6.0.1 yet**. Request the audit reports and verify exact source commit and feature scope first. Do not silently substitute the existing npm Shamir package in native code.

## secp256k1 candidate: RustCrypto k256 0.14.0

- Source: https://github.com/RustCrypto/elliptic-curves/tree/k256
- Published crate/docs: https://crates.io/crates/k256/0.14.0
- Upstream states that NCC Group reviewed k256 and identified high-severity ECDSA and Schnorr findings which were corrected.
- Public NCC Group report: https://www.nccgroup.com/research/public-report-entropyrust-cryptography-review/
- The report describes a 2023 engagement and identifies the k256 repository among three primary repositories in scope. It is not, by itself, proof that every later release, including 0.14.0, was audited. The crate's own security notes also warn about architecture-specific constant-time limitations.
- The intended NovaX integration must pin exact crate source, enabled features and transitive dependencies; verify the fixed release contains the remediations; review generated assembly/target architectures; and independently validate Ethereum/BNB, TRON and Bitcoin signing encodings.

Decision: **candidate for further review only**, not a blanket approval of all signing paths or target hardware.

## Cross-platform implementation strategy

The next native implementation should use one shared Rust core compiled into Android and iOS, with thin Kotlin and Swift adapters and native-only UI. This reduces algorithm drift but does not remove platform memory, FFI, compiler, or integration risks. The Rust core must expose only narrow operations and public results; root, shares, intermediate keys, signing password segments and authorization tokens must never cross the React Native bridge.

No Shamir, HKDF, derivation or signing operation should be enabled until:
1. Exact dependency versions, source checksums, feature flags and transitive lockfile are pinned.
2. Audit reports and exact audited source revisions are obtained and mapped to the pinned source.
3. Independent review approves the selected Shamir scheme, GF(256) parameters, HKDF profile, derivation paths and signing encodings.
4. Kotlin/Swift share deterministic known-answer vectors and adversarial tests.
5. Physical Android/iOS and cross-device recovery tests pass.

Vault remains fail-closed. No secret operation is enabled by this candidate review.


## Additional candidate review: Privy npm Shamir 0.0.4

- NovaX lockfile pins `shamir-secret-sharing@0.0.4` with SHA-512 SRI:
  `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`.
- Cure53's 2023 report scope is commit `3383ad927211615f3d70b5ceb5489f8a149be191`, not the later npm 0.0.4 release commit. The report found that zero highest-degree coefficients could reduce the polynomial degree and therefore the effective threshold; it also documents table-lookup side-channel limitations and lack of reconstruction integrity verification.
- Privy's 2025 release note explains that 0.0.4 permits zero leading coefficients again to preserve the standard perfect-secrecy distribution, after discussing the trade-off with Zellic and a further theoretical concern. This is a material algorithmic change from the original Cure53 remediation, not a simple packaging-only update.
- The npm README states that reconstruction integrity is the caller's responsibility and JavaScript cannot guarantee true constant-time behavior. Public package-health data also indicates inactive maintenance / no recent release cadence.
- The lockfile SRI is recorded, but an exact registry tarball download, byte-for-byte SRI verification, archive file inventory comparison, and release-output-to-source comparison have **not** been completed in this review.

Decision: **do not approve 0.0.4 as the production native Vault Shamir engine**. Keep the existing JS implementation as test/reference-only; do not route production Vault secrets through JavaScript. Before reconsideration, obtain the Zellic report's exact source revision and feature scope, verify the registry tarball against the lockfile SRI, inspect all published ESM/CJS/type outputs, and independently review the zero-coefficient/perfect-secrecy trade-off for NovaX's threat model.

## Additional candidate review: sodium-native 5.2.1

- Lockfile candidate: `sodium-native@5.2.1`; upstream release tag commit `ebf58d62342e651d89974e11ba271c5cfc888284`.
- The release asset reviewed has SHA-256 `be040ba988d74c962f868e9654e35ba35945d74af3aa09ba6a3083bd21e15ed4`.
- Its build configuration pins libsodium to `79a59b7a0ace344ccf02e82e8609c88974e76a3b` and libjstl to `1890183`.
- This is a native binding candidate, not an audit of NovaX's exact binding binaries or mobile integration. Platform build-matrix declarations alone do not prove NovaX loads the expected native binary on Android/iOS.
- Exact npm registry archive/SRI comparison and platform-specific runtime verification remain outstanding. The WDK dependency graph also includes `sodium-universal` with a JavaScript fallback path; Bare Worklet / mobile resolution must be demonstrated to use the intended native implementation.

Decision: **candidate only; not approved as the Vault key engine or as proof of mobile constant-time/zeroization behavior**.

## WDK integration boundary and version skew

- Current NovaX WDK lock pins beta releases across the five chain managers. Bitcoin manager `1.0.0-beta.17` depends on Base Wallet beta.17 and `bare-node-runtime`, while EVM/TRON/Solana use Base Wallet beta.28 and a different Bare runtime family.
- This skew requires explicit API/runtime compatibility tests, especially Bitcoin derivation paths, network handling and signing. A newer Bitcoin beta release contains derivation/network fixes; do not upgrade automatically without reviewing its exact source and lockfile impact.
- WDK signer APIs can accept seed/mnemonic/private-key material. The Vault boundary must therefore never pass NXMS phrases, Vault roots, share bytes or derived private keys into WDK constructors or signer APIs. WDK is limited to public chain data, fee/unsigned-transaction construction and broadcasting an already authorized signed artifact.

Decision: **WDK remains the public-chain gateway only; no Vault secret custody or signing via WDK**.


## Additional 2026 Trail of Bits finding relevant to the exact Shamir package

Trail of Bits' November 12, 2026 Aave Family Accounts assessment (TOB-AAVEFAM-7, Low) identifies a separate integration hazard in the same `shamir-secret-sharing@0.0.4` package: its `combine` routine checks that x-coordinates are unique but does not reject x-coordinate zero. A malicious supplied share with x=0 can make interpolation return that share's y-value as the reconstructed secret. Trail of Bits records the consuming application's fix as rejecting zero x-coordinates in the wrapper immediately before combine; the fix review marked the finding resolved.

This is an assessment of Aave's integration, not an audit report against the npm package or NovaX. It is nevertheless directly applicable to NovaX's call boundary. NovaX's NXMS V2 decoder binds the phrase's final share-index byte to a validated public descriptor with index in 1..n before calling combine. A new regression test now deliberately encodes a phrase with x=0 and confirms the wrapper rejects it before reconstruction. The native Kotlin and Swift implementations must repeat this validation internally immediately before interpolation; they must not trust the JS descriptor or bridge.

Source: Trail of Bits, *Aave Family Accounts — Security Assessment and Fix Review*, November 12, 2026, finding TOB-AAVEFAM-7, pp. 34–36 and fix review p. 77. This does not change the overall decision: npm 0.0.4 remains test/reference-only and is not approved as the native production Vault engine.


## sodium-native follow-up: 5.2.2 exists, but do not silently upgrade

The upstream repository has a later `v5.2.2` release (November 18, 2026), commit `940cd1769d0d17864b93dd7fdcd650dfcc8969d2`. The tag is unsigned. The inspected commit diff from the locked `v5.2.1` source commit `ebf58d62342e651d89974e11ba271c5cfc888284` changes only the package version field in `package.json`; no implementation change was visible in that commit diff. The v5.2.2 GitHub release asset has SHA-256 `4ac7c4652fc9fd5a1c3ed766ff3087d8867ab6d1167dc0816cbc5154bc2d1d43` (7,597,419 bytes).

Decision: keep NovaX's exact 5.2.1 lock unchanged for now. The 5.2.2 source diff alone is not enough to prove the npm archive and GitHub release asset are byte-identical or to establish platform support/security review. The CI archive verifier pins 5.2.1's source commit and checks exact selected files plus registry SRI. A future upgrade requires separate SRI and artifact comparison for 5.2.2, a full changelog/build review, and Android/iOS/Bare runtime validation.
