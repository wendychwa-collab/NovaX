# NovaX second-stage validation fix batch

This batch repairs validation and boundary defects; it does not implement production cryptography.

- The stale Node ABI assertion now matches the Rust 1.101-compatible lint and exported-symbol attributes.
- Shamir share indices are treated as GF(256) x-coordinates in the range 1..255. They are not ordinal positions constrained by totalShares.
- Rust C ABI chain parameters are raw uint32_t values and are mapped to the internal NxChain enum before use. Unknown values are rejected.
- Vault recovery policy requires exact equality for all five public chain addresses (Ethereum, BNB, TRON, Bitcoin, Solana).
- Vault Validation uses npm ci against the committed lockfile, verifies crypto release artifacts before Node tests, and runs cargo test --locked.
- CI no longer rewrites package-lock.json before npm ci, and concurrency groups do not cancel already-running workflows.

Security gates remain unchanged:
- The Rust core is still intentionally fail-closed and reports unavailable.
- The Shamir package is not approved for production until the exact audited source commit/report scope is mapped to the published release.
- No production Vault recovery or real-asset signing is enabled by this change.
