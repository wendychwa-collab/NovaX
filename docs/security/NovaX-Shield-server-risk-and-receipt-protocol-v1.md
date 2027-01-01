# NovaX Shield server risk and receipt protocol v1

Status: **SERVER CORE PROTOTYPE — NOT DEPLOYED; NO PRODUCTION RISK PROVIDERS OR KMS KEY ARE CONFIGURED.**

## Implemented in this branch

- `src/server/risk-pipeline.js` hashes the exact unsigned payload bytes (SHA-256), then requires network verification, exact-payload parsing, recipient-risk assessment, contract resolution, and transaction simulation.
- Every assessment provider is mandatory. Missing, mismatched, unknown, reverted, throwing, or incomplete providers produce a blocking assessment.
- Parser and simulator outputs must carry the same canonical transaction digest. The assessment binds chain, network ID, account and digest.
- `src/server/receipt-issuer.js` defines a deterministic positional JSON envelope and accepts an injected Ed25519 signing capability. It never loads or stores a private key.
- Receipt issuance requires a nonce-store capability with atomic durable consume semantics, a short expiry, successful simulation, clear recipient status, verified network and matching chain/network/account/digest.
- Tests use ephemeral Ed25519 keys only. They are test fixtures and must never be copied into an app or production environment.

## Canonical receipt v1

The signed UTF-8 bytes are a JSON array with this exact field order:

1. `NOVAX-SHIELD-RECEIPT-V1`
2. issuer
3. key ID
4. assessment ID
5. one-time nonce
6. chain
7. exact network ID
8. public account address
9. SHA-256 digest of exact canonical unsigned transaction bytes (lowercase hex)
10. decision
11. severity
12. recipient-risk status
13. contract status
14. simulation status
15. policy version
16. issued-at Unix milliseconds
17. expiry Unix milliseconds

The issuer signs these bytes with Ed25519. The returned receipt also contains the detached Base64 signature and SHA-256 receipt hash. The receipt is bound to one exact payload and one chain/account/network tuple.

## Production wiring still required

- A real Ed25519 key in a server-side KMS/HSM. The app must never receive the private key or a private-key export.
- A production key ID mapped to a pinned public key embedded in both Android and iOS builds. No test key may be pinned.
- Durable, atomic nonce storage with replay retention and operational monitoring.
- Real network identity providers and address-risk intelligence providers for all five chains.
- Production ABI/transaction parsers and contract verification sources; parser output must be independently tested against the exact payload.
- Chain-specific simulation providers with deterministic result binding and explicit failure semantics.
- Authenticated API deployment, rate limits, audit logging that excludes secrets, key rotation and revocation policy.
- Kotlin and Swift Ed25519 verification, canonical envelope parsing, expiry/network/account/digest checks, nonce replay handling and fixed-key tests.

## Release rule

The server core is not a production service until all provider adapters, KMS/HSM, durable replay store, authenticated deployment and operational controls are configured and independently tested. The client must reject unknown key IDs, malformed receipts, expired receipts, replayed nonces, network/account mismatch and any digest mismatch. Vault remains disabled and transaction broadcast remains blocked until native verification and signing are complete.
