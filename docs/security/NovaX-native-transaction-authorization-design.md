# NovaX native transaction authorization design

**Decision: retain three visible input segments, but treat them as one transaction-authorization passphrase.** This is a UI segmentation only. It is not three independent factors, not Shamir shares, not a threshold scheme, and not a Vault recovery credential.

## Purpose boundary

The passphrase authorizes exactly one pending outgoing transaction signature. It must never unlock the Vault generally, open a Vault session, create or restore a Vault, reconstruct the root, recover shares, migrate a Vault, or restore access on another device.

Original same-set Vault share mnemonics meeting the original k-of-n rule remain the only Vault recovery method.

## Recommended interaction

1. Native transaction parser constructs a canonical review object and digest.
2. Native UI displays chain/network, account, recipient/program, asset and amount, fees, decoded action, warnings, and the final transaction digest.
3. User confirms the reviewed transaction.
4. Native secure input presents three ordered fields. The fields are concatenated exactly in displayed order to form one passphrase. The existing absolute minimum combined length of 8 characters is retained; the product should encourage a longer passphrase (12+ characters) and reject empty segments. Do not silently normalize, trim, lowercase, or reorder the input.
5. Native code verifies the passphrase using a password-hardening KDF (Argon2id preferred; choose parameters by benchmarking supported target devices) and a unique random salt. Never use a fast hash or store plaintext.
6. On success, native code creates a one-shot authorization bound to: transaction digest, chain, network, account, session, nonce, and short expiry.
7. Native signer signs only the exact canonical payload that produced the reviewed digest.
8. Authorization is consumed once and destroyed. Any material transaction mutation requires a new review and fresh passphrase entry.

## Multi-part vs multi-factor

Do not turn the three segments into three separate passwords or three sequential authorization steps. Splitting one secret across boxes does not add entropy. Requiring several independently chosen secrets would increase user error and recovery burden without improving the core transaction-binding guarantee unless they are genuinely independent factors with separate protected storage and threat models.

If a future product tier needs stronger authentication, add an optional independent factor such as device biometric authentication or a hardware-backed authenticator, while keeping the passphrase and Vault recovery model separate. Biometrics must not become a substitute for original share mnemonics.

## Native implementation requirements

- Collect and verify all three segments inside native secure UI; never send segment text or concatenated passphrase through the React Native bridge.
- Never store plaintext, hints, recovery questions, cloud reset tokens, or server-verifiable password material.
- Derive a verifier using Argon2id with per-Vault/device salt and reviewed, benchmarked memory/time parameters. Keep the verifier local; it is not a recovery mechanism.
- Apply bounded attempts, progressive delay, secure state reset, and lockout policy that does not create a remote denial-of-service vector.
- Clear buffers and authorization state on success, failure, cancellation, timeout, app background, session disposal, or any transaction mutation.
- Bind the authorization to the exact transaction digest and chain context. A successful password check alone must never authorize a later transaction.
- No logs, telemetry, crash reports, clipboard, cloud, or backend may receive password input or verifier.
- Prefer hardware-backed native key protection where supported, but do not assume Android Keystore or Apple Secure Enclave can directly hold every required chain key algorithm. Apple Secure Enclave's documented signing key support is P-256, not secp256k1 or Ed25519; use native cryptographic libraries for those chain keys and use platform hardware facilities only for compatible wrapping/authentication operations.

## Platform constraints

Android Keystore can make supported key material non-exportable and enforce key-use authentication. iOS Secure Enclave has algorithm constraints and cannot import arbitrary pre-existing Vault-derived chain keys. Therefore the design must not promise that all five chain private keys live inside the Secure Enclave/Android hardware keystore. The actual guarantee is that root and derived chain secrets remain within the native engine process boundary, protected by reviewed memory handling and platform-specific controls, never exposed to JS/WDK or network.

## Acceptance tests

- Different segment arrangements produce different combined passphrases; no trimming or normalization ambiguity.
- Empty segment, short total length, wrong password, cancellation and timeout all fail closed.
- A valid authorization signs only the exact reviewed digest once.
- Reusing authorization, changing recipient/amount/fee/calldata/network/account, replaying nonce, or signing after expiry is rejected.
- Password input never appears in bridge traces, logs, analytics, crash reports, clipboard, backend requests or network captures.
- Test on physical Android and iOS devices, including background/foreground interruption.
