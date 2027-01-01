# NovaX native vectors and production Shield KMS rollout

Status: **shared deterministic vectors and an AWS KMS signer adapter are implemented; native cryptography, KMS deployment, and mobile pinned-key verification are not yet production-ready. Vault remains fail-closed.**

## Shared vectors

The repository now contains `test-vectors/fixtures/novax-native-vectors-v1.json` and a test executed by the root `npm test` script.

- HKDF-SHA-512 vectors cover Ethereum testnet, BNB testnet, TRON Shasta, Bitcoin testnet and Solana devnet, account index 0.
- The fixture uses synthetic IKM bytes 00..1f only. It is a public known-answer input, not a wallet root and must never be used to create accounts.
- The receipt vector freezes the positional JSON field order, UTF-8 bytes, base64 encoding and SHA-256 digest used by the server issuer.
- These vectors prove HKDF and receipt canonicalization only. They are not yet BIP-32/SLIP-0010 address vectors or chain-signature vectors. Those require vetted, pinned native primitives and independent cross-platform verification.

## AWS KMS adapter

`packages/novax-shield/src/server/aws-kms-ed25519-signer.js` adds an injected AWS SDK v3 adapter:

- Uses `SignCommand`, `MessageType=RAW`, `SigningAlgorithm=ED25519_SHA_512`.
- Requires an immutable KMS key ARN; aliases are rejected.
- Confirms KMS returned the exact configured key ARN and a 64-byte Ed25519 signature.
- Does not load, store, or accept private key bytes. The SDK client and command class are injected by deployment code.
- Unit tests use a mock client; they do not prove a live AWS account/key is provisioned.

Production setup still requires an AWS KMS asymmetric `ECC_NIST_EDWARDS25519` key with `SIGN_VERIFY` usage, a tightly scoped workload identity allowed only `kms:Sign`, a durable atomic nonce store, deployment configuration for the immutable key ARN, and an independently verified public key export.

## Fixed public key verification

No production KMS key has been provisioned in this repository, and no production public key is pinned in Android or iOS. Never pin the test-vector ARN, test Ed25519 key, or a generated development key.

Before activation:
1. Provision the production KMS key in the deployment account.
2. Export its public key and verify its fingerprint independently against the KMS key ARN and key spec.
3. Pin the exact raw Ed25519 public key and key ID in Android and iOS release resources.
4. Implement native receipt parsing and Ed25519 verification against the frozen canonical byte vector.
5. Reject unknown key IDs, malformed canonical fields, expired receipts, nonce replay, wrong chain/network/account, digest mismatch, and any signature failure.
6. Verify the pinned key and KMS ARN mapping in release CI. Rotation requires a versioned keyset and overlap window; do not silently replace a pinned key.

## Native Kotlin / Swift status

The Kotlin and Swift Expo module registrations remain fail-closed. A recent Android build exposed a Kotlin lambda type-inference failure in the throw-only scaffold; concrete typed rejection helpers have now been added. The previous TypeScript typecheck also exposed a Bitcoin union-narrowing issue; the public transaction gateway has been corrected using an explicit structural guard. CI must pass after these fixes before the module shell is considered buildable.

This does not implement Shamir, native share display/recovery, cross-device restore, HKDF derivation, addresses, or signing. Native operations remain unavailable until the audited primitive selection gate, native-only UI, shared vectors, adversarial tests, physical Android/iOS recovery drills, and independent review are complete.

## Release gate

- Keep `isAvailable=false`.
- Keep `NOVAX_VAULT_SIGNING_RELEASE_ENABLED=false`.
- Do not use ordinary BIP-39 recovery for any Vault.
- Do not export Vault shares, roots, private keys, or password segments to JavaScript, WDK, cloud storage, logs, analytics, or telemetry.
- Do not claim production KMS signing or fixed-key mobile verification until a live KMS integration and both native verifiers pass.
\n\n## AWS KMS compatibility constraints\n\nAWS KMS Ed25519 uses key spec `ECC_NIST_EDWARDS25519`, key usage `SIGN_VERIFY`, algorithm `ED25519_SHA_512`, and `MessageType=RAW`. The AWS KMS Sign API accepts at most 4096 message bytes; the adapter enforces that limit. The current positional receipt vector is 402 bytes. See the [AWS KMS key spec documentation](https://docs.aws.amazon.com/kms/latest/developerguide/symm-asymm-choose-key-spec.html) and [Sign API](https://docs.aws.amazon.com/kms/latest/APIReference/API_Sign.html).\n