# NovaX Module Extraction / Rewrite Record

> Create one copy of this record for every upstream module or coherent source unit, including modules rejected after review. Do not mark the module complete while required fields or evidence are missing.

## Module identity

- NovaX module name:
- NovaX Rust path / crate:
- Chain / capability:
- Record owner:
- Review date:
- Status: `inspected` / `decision-recorded` / `extracted` / `rewritten` / `vector-matched` / `CI-passed` / `cross-platform-compiled` / `security-tested` / `testnet-verified` / `accepted` / `rejected`

## 1. Original source

- Original project and repository URL:
- Package / module name:
- Exact release / package version:
- Exact Git commit SHA (or immutable package archive checksum):
- Original source path(s):
- Source permalink(s):
- Source archive / package integrity evidence:

## 2. Original implementation

- Original language:
- Module purpose and functional scope:
- Public APIs / data types:
- Protocol or algorithm version:
- Runtime/platform assumptions:
- Upstream tests and known limitations:

## 3. Adoption decision and rationale

- Disposition: `adopt` / `modify` / `extract` / `rewrite-in-Rust` / `reference-only` / `reject`
- Technical rationale:
- Security rationale and secret-boundary assessment:
- License / maintenance / dependency rationale:
- Changes from upstream:
- Rejected alternatives and reasons:
- Known gaps and residual risks:

## 4. NovaX Rust mapping

- Rust module path:
- Rust interfaces / function signatures:
- Input and output types:
- Error mapping and fail-closed behavior:
- Dependency direction and allowed callers:
- Explicitly forbidden data (Vault Root, shares, mnemonic, private keys, payment credentials, authorization tokens, etc.):
- Ownership of serialization, validation and signing boundaries:

## 5. License, copyright and third-party dependencies

- SPDX license identifier:
- Copyright notices to preserve:
- Required LICENSE / NOTICE / attribution files:
- Copied or adapted file-level notices:
- Third-party dependency name and exact version:
- Dependency source / checksum:
- Dependency license:
- Transitive dependency/license report:
- Security advisories / audit correspondence:
- Distribution obligations and compatibility decision:

## 6. Fixed test-vector comparison: upstream vs NovaX

For each vector, record the same deterministic input bytes, network/configuration and expected output on both implementations. Never use randomly generated inputs as the only KAT.

| Vector ID | Input / fixture digest | Upstream output | NovaX Rust output | Exact match? | Negative/error behavior |
|---|---|---|---|---|---|
| KAT-001 | | | | | |
| KAT-002 | | | | | |

- Vector source / standard / upstream test reference:
- Fixture-generation procedure:
- Output comparison method:
- Canonical serialization / byte-for-byte comparison:
- Signature verification by an independent implementation:
- Test command and result artifact:
- Any intentionally different behavior and rationale:

## 7. CI, cross-platform and security evidence

- CI workflow and run URL:
- Commit SHA tested:
- Rust host test result:
- Android Rust target(s) and compile result:
- Android JNI / Kotlin integration result:
- iOS Rust target(s) and compile result:
- iOS Swift FFI integration result:
- Runtime smoke evidence:
- Static analysis / dependency audit:
- Fuzzing / malformed-input / negative tests:
- Constant-time / memory-zeroization / secret-leak tests:
- RPC, logs, analytics and crash-report non-disclosure tests:
- Testnet integration result (if applicable):
- Outstanding failures and linked logs/artifacts:

## Mandatory status gates

1. **Extraction gate:** no complete upstream source record (project, version, commit, path, language, purpose, decision, Rust mapping, license and dependencies) means **not extraction complete**.
2. **Port gate:** no fixed upstream-vs-NovaX test-vector comparison means **not port complete**. Successful Rust compilation alone does not pass.
3. **Acceptance gate:** no CI, applicable Android/iOS cross-platform compilation, and security-test evidence means **not accepted**.

## Review and sign-off

- Implementer:
- Independent reviewer:
- Security reviewer:
- License reviewer:
- Final disposition:
- Accepted commit SHA:
- Follow-up / upstream reconciliation date:
