# NovaX Vault development harness — unlocked workflow without enabling production cryptography

Date: 2027-01-01
Status: **development/test workflow requirement; production Vault crypto remains unavailable**

## Product-owner request

The Vault development entry should no longer be hidden behind a generic "locked" product screen while engineering work is underway. Developers and testers need to navigate the Vault flow, inspect capability diagnostics, run deterministic public test fixtures and exercise native bridge health.

## Safety distinction

"Vault development UI is open" MUST NOT mean "Vault cryptographic operations are available".

Until Rust cryptography, independent review, Android JNI/iOS linkage and cross-platform KAT gates pass:
- `nx_core_is_available()` MUST remain 0;
- Vault create/restore/sign/derive calls MUST return explicit unavailable/not-implemented errors;
- no production or testnet secret may be generated, imported, restored or signed;
- no mock key, JS Shamir fallback, WDK secret path or fake success state is permitted.

## Required development mode

Add an explicit compile-time development-only capability (for example `NOVAX_VAULT_DEV_HARNESS`) that:
- is enabled only in local/dev builds and dedicated test builds;
- exposes the Vault development screen and diagnostics;
- allows running public deterministic test fixtures and parser/ABI negative tests;
- shows each capability separately: UI available, fixture runner available, native Rust linked, Shamir available, restore available, derivation available, signing available;
- never conflates screen availability with cryptographic capability;
- is forced off in release builds and enforced by CI.

Do not provide a button that appears to create or restore a real Vault when the core returns unavailable. Use clearly labeled "test fixture" data only.

## Capability model

The UI may open when `developmentHarnessEnabled=true`.
The actual Vault capability is available only when all required native feature checks and release gates pass. Capability values are independently derived from native Rust, not a JavaScript constant.

Production `isAvailable` must not be changed to true for convenience. A future capability API should expose explicit per-operation readiness rather than one ambiguous boolean.

## Acceptance

- Developer can enter the Vault development screen without bypassing the core gate.
- Dev screen can execute public fixture tests and show exact per-platform diagnostic status.
- Release build cannot enable the harness.
- Native create/restore/derive/sign still fail closed until implemented and reviewed.
- Automated tests prove no test harness route can return a fake session, address, signature or success for a real secret operation.
