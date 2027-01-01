# NovaX Vault-only authoritative file map

Date: 2027-01-01
Scope: current branch `feat/nxms-1-vault-mnemonic`

This index resolves overlapping design notes and identifies what is current, legacy-only, or historical. It does not claim that every old file has been deleted; files required to recover previously issued shares must remain available as read-only decoders.

## Current authorities

- Product/release gates: GitHub Issue #15.
- NXMS V2 protocol and frame: `NovaX-NXMS-V2-41-word-self-contained-protocol-baseline-2027-01-01.md`.
- 41-word decision summary: `NovaX-NXMS-V2-fixed-frame-word-count-decision-2027-01-01.md`.
- Public dictionary exposure and rotation: `NovaX-public-wordlist-exposure-containment-and-rotation-plan-2027-01-01.md`.
- Rust implementation: `native/novax-crypto-core/src/shamir.rs` and `native/novax-crypto-core/src/nxms_frame.rs`.
- Dependency pin: `native/novax-crypto-core/Cargo.toml` plus committed `native/novax-crypto-core/Cargo.lock`.
- Mobile native boundary contract: `packages/mobile/src/security/vault-native-key-engine.contract.ts`.
- Synthetic frame KAT: `test-vectors/fixtures/novax-nxms-v2-frame-vectors-v1.json`.
- CI: `.github/workflows/ci.yml` and `.github/workflows/nxms-vault-validation.yml`; both must consume committed lockfiles and must not generate them dynamically.

## Legacy decode-only files — retain, do not issue

- `packages/wallet-core/src/nxms-1.js` and `nxms-1-wordlist.js`.
- `packages/wallet-core/src/nxms-2.js` and `nxms-2-wordlist.js`.

These files support legacy recovery compatibility only. Default encoder calls must reject issuance. Explicit migration-test opt-ins must not be reachable from production callers or bundles. Their wordlists are public, disclosed protocol data, not secrets.

The duplicate standalone `docs/security/NXMS-1-wordlist.csv` copy has been removed from the current branch. Git history, forks, clones, caches and previously built applications may still contain it; this deletion does not erase historical exposure.

## Historical/superseded design notes

- `NovaX-NXMS-V2-self-contained-share-frame-proposal-2027-01-01.md` is superseded by the authoritative 41-word baseline.
- `NovaX-NXMS-V2-share-phrase-capacity-decision-2027-01-01.md` is superseded for the final product decision; its bit-budget analysis is historical.
- `NXMS-1.md`, `NXMS-1-cross-device-recovery.md`, and `NXMS-1-dictionary-quality-audit.md` describe legacy NXMS-1, not the current issuance format.
- Older dated Vault execution/status plans are historical evidence only. If a statement conflicts with Issue #15 or the authoritative baseline, the newer authority wins.

## Non-product build scope

- Browser/extension and web-wallet product builds are out of current product scope and remain disabled in CI.
- Android/iOS builds remain gated off until native Vault implementation and all release gates pass.
- Old Android/iOS artifacts are not accepted as Vault-only test evidence.

## Mandatory cleanup rule

Before changing any legacy file, verify whether it is required to decode an already-issued share or is imported by a current test. Preserve exact legacy decoder behavior where recovery depends on it. Remove redundant duplicate assets and obsolete proposals only after their useful constraints have been incorporated here or into the authoritative protocol baseline. Never delete or reinterpret historical share formats in a way that makes existing shares unrecoverable.
