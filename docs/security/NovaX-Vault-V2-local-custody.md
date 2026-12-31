# NovaX Vault V2 local custody and post-backup lock

## Mandatory data boundary

- Vault root bytes, Shamir shares, NXMS share phrases, decoded share bytes, and derived signing keys exist only in volatile process memory during creation, recovery, or signing.
- Never send those values to API routes, databases, object storage, analytics, crash reports, telemetry, logs, remote support, or cloud backup.
- Never persist root bytes or share phrases in AsyncStorage, app preferences, ordinary files, clipboard history, screenshots, notifications, or web storage.
- Device-local OS secure storage may hold device-bound encrypted operational state only. It must not be a substitute recovery credential and must not permit cross-device restoration.
- Cloud may store non-secret public configuration only if product functionality needs it. Cloud storage is never an allowed location for Vault secrets or mnemonic material.

## Creation and lock lifecycle

1. Generate a fresh 256-bit root using the OS-backed CSPRNG on the device.
2. Split the opaque root locally using the approved audited Shamir adapter.
3. Encode each share locally using the fixed NXMS V2 dictionary. No phrase or root leaves the device.
4. Display one share per isolated page; require the user's individual backup confirmation for every share.
5. Only after every share is confirmed, persist a non-secret locked-state marker in iOS Keychain device-only / Android Keystore-backed SecureStore.
6. Immediately drop all phrase and root references from UI/session state, clear mutable byte buffers, mask the screen, and enter the locked state.
7. No completed share phrase can be re-opened, copied, exported, or displayed again from the app. A new restore requires the original share phrases supplied by the user and the original threshold.

## Implementation limitations to disclose

- JavaScript runtimes cannot guarantee erasure of immutable strings, garbage-collected copies, screenshots, OS swap, or crash dumps. The app must minimize lifetime, drop references, mask on background, and use native secure-memory handling where available.
- Expo SecureStore lock markers are device-local controls, not proof that every app code path is local-only. Network, logging, crash-reporting, and backup integrations must be separately audited to prove no secret egress.
- A local lock marker is not an alternate recovery factor. Losing the device does not restore a Vault; only the original threshold of share mnemonics can do that.

## Release gate

Vault remains disabled until code-level network-egress tests, log/telemetry redaction tests, Android/iOS device-only storage verification, memory-lifecycle review, cross-device original-share recovery, and independent security review pass.
