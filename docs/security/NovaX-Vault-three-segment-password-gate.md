# NovaX Vault three-segment payment-signing confirmation

Status: **SECURITY REQUIREMENT / DESIGN ONLY — NOT IMPLEMENTED; Vault remains disabled.**

## Exclusive purpose

The optional three-segment password is used **only to confirm and authorize an outgoing payment signature** initiated by the user in an already active Vault session. It is not a general Vault password, login password, unlock password, recovery password, or device-migration credential.

The three fields are UI segments of one password, concatenated in displayed order. The combined password must contain at least 8 characters. Define a documented maximum length and consistent Unicode handling across Android and iOS. Do not silently trim, lowercase, normalize, or otherwise transform the password.

## Strictly prohibited uses

The password must never:
- create, unlock, open, or generally authorize access to a Vault;
- restore, recreate, attach, recover, or reconstruct any Vault or Vault root;
- replace, supplement, or reduce the original same-set Shamir share threshold;
- recover a lost share, authorize cross-device recovery, or migrate a Vault;
- authorize private-key export, mnemonic display/export, or any secret extraction;
- serve as a password-reset or alternate recovery mechanism.

Vault recovery remains possible only with the original same-Vault-set Shamir share mnemonics meeting that Vault's original k-of-n threshold. Ordinary BIP-39 and all alternative credentials remain prohibited.

## Payment signing flow

1. User constructs/reviews an outgoing transaction in the active Vault.
2. App displays chain, network, destination, amount, fee and other material transaction fields for review.
3. User explicitly initiates payment signing.
4. The three password segments are entered in a secure native UI. Their ordered concatenation is verified inside the native security boundary.
5. On successful verification, the native engine authorizes **only that specific pending transaction digest/signing request**. Authorization must be bound to the transaction digest, chain, network, account and a short expiry; it must not be reusable for another transaction.
6. Native code signs locally and returns only the signed transaction artifact needed for user-authorized broadcast. No private key, seed, root, share phrase or derivation intermediate crosses the native boundary.
7. Clear all password input and authorization state after success, failure, cancellation, timeout, app background or transaction mutation. Any material transaction change requires fresh user review and fresh password confirmation.

The password must not be sent through the React Native bridge, analytics, telemetry, crash reporting, logs, clipboard, cloud sync or backend. Prefer native secure input and native verification so plaintext never enters JavaScript. Never store plaintext password. Use a reviewed password KDF with per-install random salt, calibrated cost, constant-time verification, bounded attempts/backoff and secure input clearing. These controls are not yet implemented or independently reviewed.

## UI requirements

- Three separate secure text-entry fields, labeled Segment 1, Segment 2 and Segment 3.
- Combined length at least 8 characters.
- Mask by default; no copy/cut/paste, autofill, keyboard suggestions or clipboard persistence.
- Clear each field on every exit path.
- Explain: “此密碼只用於確認本次對外支付簽名，不可用於 Vault 解鎖、恢復或跨設備恢復。”
- Do not provide password hints, recovery questions, reset-by-email/cloud or any recovery UX.

## Release gates

No password feature may be enabled until native-only implementation, transaction-digest binding, replay/mutation/timeout tests, Android/iOS parity, brute-force/rate-limit tests, memory/lifecycle tests, no-egress tests and independent security review pass. Vault remains disabled until all wider Vault release gates pass.
