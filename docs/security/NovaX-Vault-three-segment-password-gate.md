# NovaX Vault optional three-segment password gate

Status: **SECURITY REQUIREMENT / DESIGN ONLY — NOT IMPLEMENTED; Vault remains disabled.**

## User-facing option

Vault may offer two complementary ways to keep the original recovery material:
1. The user independently stores each original Shamir share mnemonic, one share per separate page/record, with the existing three-stage non-returnable confirmation ceremony.
2. The user may additionally enable a three-segment password entry gate for local Vault-session authorization.

The three password fields are UI segmentation of one password, not three independent passwords and not a 3-of-3 recovery scheme. Concatenate the three segments in their displayed order as the password value. The combined password must contain at least 8 characters. Do not silently trim, normalize, lowercase, or otherwise transform it. Enforce a documented maximum length and Unicode handling consistently on Android and iOS before implementation.

## Non-negotiable recovery boundary

- This password is **not** a Vault recovery credential.
- It must never create, restore, unlock after loss of the original shares, recreate, attach, or recover any Vault on a new device.
- It cannot replace any original Shamir share or reduce the original k-of-n threshold.
- It cannot be used as an alternate input to Shamir combine, root reconstruction, or root commitment verification.
- Forgetting or losing the password must not create a password-reset backdoor. Cross-device recovery remains possible only with the original same-set share mnemonics meeting the original threshold.
- Ordinary BIP-39 remains completely unrelated and prohibited for Vault recovery.

## Local authorization boundary

Until a reviewed native design exists, the password feature must not persist the Vault root, share phrases, private keys, or a reversible/encrypted copy of them. The password may only authorize an already-live native Vault session; it is not a means to recover a root after process termination, device loss, app reinstall, or session disposal.

Password processing must occur in the native security boundary. Do not send the password or derived verifier through JavaScript bridge, analytics, telemetry, crash reporting, logs, clipboard, cloud sync, or backend. Never store plaintext password. Native implementation must use a reviewed password KDF with per-install random salt and calibrated cost, constant-time verification, bounded attempts/backoff, secure input clearing, and platform-specific secure memory handling. These controls are not yet implemented or independently reviewed.

## UI requirements

- Three separate secure text-entry fields, clearly labeled Segment 1, Segment 2, Segment 3.
- Combined length at least 8 characters; show a clear validation message without revealing the password.
- Mask input by default; optional brief reveal only if approved by UX/security review.
- Disable copy, cut, paste, autofill, keyboard suggestions, and screenshots where platform support permits; do not claim perfect screenshot prevention.
- Clear each field on success, failure, cancellation, app background, and navigation away.
- Do not provide password hints, recovery questions, or reset-by-email/cloud.
- Explain plainly: “This password only protects the current local Vault session. It cannot replace or recover your original Vault share mnemonics.”

## Release gates

No password feature may be enabled until native-only implementation, Android/iOS parity tests, brute-force/rate-limit tests, memory/lifecycle tests, no-egress tests, and independent security review pass. Vault remains disabled until the wider Vault release gates also pass.
