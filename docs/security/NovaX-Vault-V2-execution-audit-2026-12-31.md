# NovaX Vault V2 execution audit — 2026-12-31

Status: **Vault disabled; V2 implementation incomplete; no production approval.**

This audit records the actual state of the feature branch after commit `1773b2a8a4c5dfc76746504b154a6f34afec77da` and subsequent hardening commits that disable the legacy backup/restore test screens and remove the old mobile HMAC/BIP-39 service implementation.

## Verified changes

- Independent 256-bit Vault root generation and domain-separated commitment helpers exist in `packages/wallet-core/src/vault-root-v2.js`.
- Root export throws unconditionally.
- Legacy BIP-39-backed Vault create/restore entry points throw.
- The legacy mobile backup and restore service has had the BIP-39 Shamir and HMAC capsule implementation removed. Its compatibility entry points fail closed; only deletion of a known obsolete local V1 auth-key item remains for cleanup.
- The legacy backup and restore test screens now show a disabled-state notice. They no longer ask for an ordinary wallet phrase, a recovery passphrase, an HMAC capsule, or old share JSON.
- A device-local mnemonic-vault lock-marker module exists in `packages/mobile/src/security/vault-mnemonic-lock.ts`. It stores only a non-secret marker in Expo SecureStore, requires confirmation of every share index, and invokes a caller-provided memory-clearing callback.


## V2 Shamir and NXMS implementation added (not yet release-approved)

- Added exact direct dependency `shamir-secret-sharing@0.0.4` to wallet-core. Published artifact integrity recorded from a public npm lockfile reference: `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`. The repository still has no committed root package-lock, so npm SRI enforcement is not yet committed in a generated lockfile. Do not treat this as complete supply-chain pinning.
- Added an adapter that generates a fresh 32-byte root, splits it using the upstream Uint8Array Shamir API, and clears mutable root/share buffers on exit. The share-set ID uses the platform CSPRNG. The adapter verifies the reconstructed root against a domain-separated SHA-256 commitment.
- Added NXMS-2 codec over the frozen 2048-word V2 dictionary. A 33-byte Shamir share plus 4-byte transcription checksum encodes to 27 words, within the user's 8–30 word limit.
- Each share has separate public metadata: scheme/version, dictionary ID, share-set ID, original k/n, share coordinate, byte/word lengths and root commitment. This descriptor is not a recovery credential; the original phrase is still mandatory. The phrase is never placed inside the descriptor.
- Universal recovery policy now accepts only NXMS-2 shares and validates unique coordinates in the Shamir byte range. Ordinary BIP-39, V1 and HMAC capsule recovery remain prohibited for Vault.
- Added adversarial tests for 2-of-3, 3-of-5, 4-of-7, 5-of-9, insufficient shares, mixed share sets, duplicate coordinates, changed thresholds, corrupted phrases and descriptor-only restore attempts. These tests are authored but have not yet been observed passing in CI.
- Added a mobile V2 creation ceremony that shows one phrase at a time, masks after eight seconds/background, accepts per-share confirmation, writes only a local non-secret SecureStore lock marker, and drops local phrase references after completion.
- Added a mobile cross-device restore input flow. It accepts original phrases plus their public descriptors, clears entered phrases when the app backgrounds, and passes reconstructed root bytes to an in-memory callback which must consume and clear them. The WDK chain-key derivation/signing integration is not yet implemented.
- The V2 mobile creation and restore components are not wired into the production navigation; the release gate remains disabled.

## Dependency installation blocker — investigation status

The previous CI log shows an npm 404 for `sodium-native@5.5.0`. Public package metadata inspected during this investigation shows current published versions around 5.2.x, while Tether's current WDK secret-manager source pins `sodium-native@5.0.9`, and the Spark wallet dependency graph inspected uses `sodium-universal@5.0.1` which declares `sodium-native ^5.0.1`. The exact package edge selecting `5.5.0` has not yet been isolated, but the inspected WDK/Spark dependency manifests use the compatible semver range `^5.0.1`. A root npm override now pins `sodium-native@5.2.1`, which is a published release within that range; the CI install step now prints `npm ls sodium-native --all` so the actual resolved graph can be checked. This is a controlled semver-compatible override, not yet a verified repair until the current install and native builds pass.

## Still not implemented / not verified

1. The Shamir adapter is now connected to the V2 root in code, but the exact published artifact-to-audit correspondence, committed SRI lockfile, independent integration review, and passing adversarial CI remain outstanding. Do not treat it as production-approved.
2. NXMS-2 phrase generation and parsing are implemented in code, but have not yet passed CI or independent encoding review. The V1 decoder remains separate and cannot be used for Vault recovery.
3. A public descriptor format has been implemented separately from the 27-word phrase. Its portability, canonical serialization, checksum, and transcription workflow still need independent review and device drills.
4. A local V2 create/confirm/lock component now calls the lock helper, but is not wired into production navigation and remains release-gated.
5. No complete source-to-sink audit has proved that root bytes and share phrases cannot reach RPC/network requests, backend APIs, telemetry, analytics, crash reports, ordinary logs, clipboard history, screenshots, OS backups, or persisted application state.
6. JavaScript garbage collection and immutable strings prevent a claim of guaranteed complete memory zeroization. The current callbacks only permit best-effort dropping/clearing of references and mutable buffers.
7. No WDK chain-key derivation/signing adapter, physical Android/iOS cross-device restore drill, or independent security review has passed.

## Shamir candidate review

Privy's `shamir-secret-sharing` is a candidate only, not an approved dependency. Its upstream repository identifies Cure53 and Zellic audits and documents Uint8Array split/combine APIs. The Cure53 2023 audit scope names commit `3383ad927211615f3d70b5ceb5489f8a149be191`; the report identified a high-severity polynomial-degree finding. Privy's January 2025 engineering note describes a subsequent change to allow zero leading coefficients, explaining that uniform coefficient sampling better preserves perfect secrecy and that Cure53 later revised its recommendation.

Before adoption, engineering must map the exact npm tarball and integrity digest to the audited/revised source, inspect the exact release code and tests, verify secure randomness on Android and iOS, check current advisories, and obtain independent review of NovaX's integration. Do not infer that a package version is covered merely because the repository advertises audits. Do not hand-roll a replacement.

References:
- https://github.com/privy-io/shamir-secret-sharing
- https://cure53.de/audit-report_privy-sss-library.pdf
- https://blog.privy.io/blog/zero-leading-coefficients-cryptography
- https://www.npmjs.com/package/shamir-secret-sharing

## CI findings

The latest Vault validation run for head commit `1773b2a8a4c5dfc76746504b154a6f34afec77da` is run `52979944484`. The wallet-core, mobile-typecheck and Android jobs failed at dependency installation; the corresponding test, typecheck and native build steps were skipped. The observed install error is npm E404 for `sodium-native@5.5.0` at `https://registry.npmjs.org/sodium-native/-/sodium-native-5.5.0.tgz`. The iOS job was queued at the time of inspection. Therefore there is no valid test/build pass from this run.

The repository does not contain a root `package-lock.json`. The dependency chain responsible for requesting this exact tarball still needs to be identified and corrected; do not silently substitute a different crypto/native dependency or use an unverified tarball.

After the legacy screens/service were disabled and removed, new workflows were created for head commit `000282783e1cba813f57a0266dce3ba66d21c48b`:
- PR Vault validation: run `52981056491`
- Push Vault validation: run `52981052526`
- PR NovaX CI: run `52981056563`

At the latest inspection these runs were still in progress (wallet-core/mobile dependency installation, Android build, and other workspace jobs). No successful conclusion has yet been recorded. The iOS simulator jobs were queued. These runs are the first validation attempts against the hardened head; do not report them as passed until their final conclusions and artifacts are inspected.

## Release gate

Keep Vault disabled until all of the following are true:
- An exact audited/reviewed Shamir artifact is pinned and its integrity verified.
- Opaque independent root bytes are split/reconstructed only by that adapter.
- The original-share-only recovery policy is enforced in UI, API, core and backend.
- NXMS V2 phrases and public non-secret descriptors round-trip for every supported k-of-n profile and remain within 8–30 words.
- Cross-device Android/iOS recovery succeeds using only the original share mnemonics at the original threshold.
- Secret-egress, log, telemetry, cloud-backup, OS-backup and memory-residue tests pass.
- Android and iOS native builds, emulator/simulator checks, physical-device drills, all automated tests and independent security review pass.

No ordinary BIP-39 phrase, HMAC capsule, password, identity manifest, cloud object, device-local key, or address manifest may act as a substitute recovery credential.
