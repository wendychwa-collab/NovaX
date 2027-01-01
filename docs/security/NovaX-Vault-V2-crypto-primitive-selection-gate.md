# NovaX Vault V2 cryptographic primitive selection gate

Status: **SOURCE AND LOCKFILE VERIFIED / CRYPTOGRAPHIC RELEASE REVIEW STILL REQUIRED / Vault remains disabled**.

## Required construction

- Generate a fresh 256-bit Vault root using the platform CSPRNG.
- Never derive the Vault root from BIP-39, wallet seed, user password, device ID, or cloud state.
- Split opaque root bytes with a reviewed Shamir implementation that accepts and returns Uint8Array.
- Encode each complete share with the frozen NXMS V2 dictionary. The NXMS codec is transport encoding only; it is not entropy and does not provide threshold security.
- Reconstruct only from original shares with the original share-set ID, original threshold, distinct indices, and matching version/dictionary metadata.
- Verify a cryptographic commitment to the reconstructed root. This detects transcription/corruption but is not a substitute for share-set metadata or a verifiable secret-sharing protocol.
- Zeroize temporary byte arrays on all success and error paths where the runtime permits. JavaScript cannot promise complete erasure of garbage-collected copies.
- No BIP-39, HMAC capsule, password, identity manifest, cloud backup, or device key may substitute for original shares.

## Exact candidate provenance — shamir-secret-sharing 0.0.4

The repository lockfile now pins:

- Package: `shamir-secret-sharing@0.0.4`
- Tarball: `https://registry.npmjs.org/shamir-secret-sharing/-/shamir-secret-sharing-0.0.4.tgz`
- SRI: `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`
- Git tag: `v0.0.4`
- Annotated tag object: `27cbe62da74a7db946dcaa07aca918eed615f6a3`
- Tag target commit: `ab8673658aeece52b6961d4aade2b0a62f7e1299`
- Tag date: 2025-01-10; tag signature is unsigned.

The exact `v0.0.4/src/index.ts` source was fetched and inspected. `newCoefficients()` fills all `degree` coefficients directly from `getRandomBytes(degree)`; it does not reject a zero highest coefficient. This is consistent with Privy's January 10, 2025 explanation that the library was changed to sample every coefficient uniformly from the full GF(2^8) range, including zero, after further analysis of the trade-off between degree reduction and perfect secrecy.

## Audit applicability — do not conflate versions

The public Cure53 report is dated April 24, 2023 and names commit `3383ad927211615f3d70b5ceb5489f8a149be191`. It reports PVY-01-002 as fixed and verified in the reviewed implementation, and its described finding is that an unchecked zero leading coefficient can lower an individual polynomial's degree. That report does **not** directly audit the January 2025 `v0.0.4` tag.

Privy's January 2025 engineering post says its later formal analysis reversed the earlier recommendation: uniformly sampling all coefficients better preserves the formal perfect-secrecy property, while the practical degree-reduction scenario requires all leading coefficients across the secret's byte polynomials to be zero to reduce recovery of the complete secret below threshold. This is important primary-source rationale, but it is a vendor-authored explanation, not a NovaX-specific independent cryptographic sign-off.

Therefore:
- Do not claim that the original Cure53 PVY-01-002 fix is present in `0.0.4`; it is not present in the exact source inspected.
- Do not label `0.0.4` compromised solely because it permits zero leading coefficients; the published rationale describes an intentional change based on subsequent analysis.
- Do not claim the 2023 Cure53 audit or 2023 Zellic audit automatically covers the 2025 tag.
- Obtain and review the full later formal analysis and the exact Zellic audit scope/version; obtain an independent cryptographer's written assessment of the threshold semantics for NovaX's one-time 256-bit root split and supported k-of-n profiles.
- Verify the npm tarball bytes against the lockfile SRI in CI. SRI proves artifact identity, not audit applicability or correctness.

## Remaining library limitations

The package documents that JavaScript/JIT execution cannot provide a general constant-time guarantee and that lookup-table field operations have cache side-channel considerations. Its `combine` operation does not itself authenticate reconstructed output; NovaX's root commitment is therefore required for corruption detection. The library assumes callers validate input structure.

These constraints are particularly relevant because NovaX wants the root and all derived key material to remain native-only. The current JavaScript Shamir implementation is a prototype and must not be used as the production Vault custody boundary.

## Release gates

1. Exact dependency version, source tag/commit, tarball URL and SRI are pinned and CI-verified.
2. Independent cryptographic review signs off the 0.0.4 coefficient distribution, perfect-secrecy/threshold semantics and its applicability to NovaX's one-time random root split.
3. Threshold property tests cover supported profiles (2 <= k <= n <= 255), including all k-subsets for bounded profiles.
4. Adversarial tests reject insufficient shares, mixed share sets, duplicate/out-of-range indices, altered thresholds, corrupted words/checksum, wrong dictionary versions and corrupted reconstruction commitments.
5. Tests prove ordinary BIP-39 and all alternate credentials cannot create, unlock, attach, recreate or restore any Vault.
6. Android and iOS cross-device restore drills pass using only original NXMS V2 shares.
7. Independent end-to-end security review signs off the complete native implementation.

Until every gate passes, Vault remains disabled and no production or mainnet use is permitted.
