
## Critical Master Secret protection and native-only decryption

The Master Secret is the highest-sensitivity root secret in NovaX Vault. It is **never displayed to the user** and must never be available through show/reveal, copy, export, download, debug, accessibility, notification, analytics, crash-report, or diagnostic paths. There must be no product/API operation that returns raw Master Secret bytes.

Replace any conceptual "enter Passphrase and return Master Secret" flow with an atomic native operation:

1. Capture the SLIP-0039 Passphrase through a protected native input route. Keep it out of JavaScript/WebView, WDK, telemetry, logs, analytics, crash reporting, and network calls. Minimize copies made by platform text-input APIs and clear the input and temporary buffers immediately after use.
2. Reconstruct the Encrypted Master Secret (EMS) from the required SLIP-0039 shares inside the native Rust module.
3. Decrypt EMS inside Rust into a dedicated non-exportable secret type. Never return it as a Vec<u8>, string, JSON value, serializable object, Kotlin/Swift byte array, or FFI return payload.
4. In the same native call/session boundary, validate the configured secret profile and feed the Master Secret directly into the native Vault root/chain-derivation initializer. Do not insert UI, JS, WDK, RPC, storage, file, or network boundaries between decryption and derivation.
5. Return only a non-secret status and an opaque, scoped Vault-session handle. Public-address retrieval and authorized signing are subsequent native operations against that handle. Neither Master Secret nor child private keys may be returned to the app layer.
6. Wipe owned secret buffers on success, wrong Passphrase, malformed shares, allocation failure, cancellation, timeout, session close, and applicable panic/unwind paths. Invalidate the session on close, timeout, or failed security state.

### Required implementation controls

- Master Secret wrapper must zeroize on drop and must not implement Debug, Display, Clone, Copy, Serialize, or generic raw-byte export. Keep raw accessors private and narrowly scoped.
- No get_master_secret, export_master_secret, show_master_secret, copy_master_secret, or equivalent endpoint, UI action, bridge method, or debug command.
- FFI/API surface is operation-oriented and opaque-handle based. Allowed non-secret outputs include success/failure, public addresses, transaction review data, and final transaction signatures. Root secrets and child private keys are never returned.
- Do not persist decrypted Master Secret or derived private keys. Persist only encrypted backup material and the minimum non-secret metadata required for recovery and operation.
- Keep SLIP-0039 Passphrase, NovaX three-segment transaction credential, and blockchain signing keys as three distinct concepts. Never reuse or concatenate them.
- Ensure error messages are coarse and non-secret. Secret-bearing types must not be printable or serializable, and no secret material may enter logs, analytics, telemetry, crash reports, or RPC requests.

### Required security tests and realistic platform assumptions

- Static/API audit confirms no Master Secret display/export/getter path exists.
- Unit tests prove secret wrappers cannot be cloned/formatted/serialized and that owned buffers are zeroized on normal and injected error paths.
- JNI and Swift FFI tests verify that no Master Secret or private-key bytes cross the bridge in either direction except the narrowly required Passphrase input; native responses contain only opaque handles/status or permitted public outputs.
- Instrumented tests cover wrong Passphrase, malformed/mixed shares, allocation failure, cancellation, app backgrounding, timeout, session close, panic/unwind behavior, and repeated recovery attempts.
- Inspect platform input buffers, native allocator copies, app snapshots, OS backups, crash dumps, and process termination behavior. Evaluate OS memory locking/protection where available, while documenting that mobile OSes and compromised/rooted devices prevent an absolute guarantee that every memory copy can be erased.
- Treat zeroization and memory locking as layered risk reduction, not a claim of mathematically perfect erasure. No production acceptance until independent review and platform evidence pass.

These are requirements for future implementation and acceptance. They do not imply that the current scaffold already implements the secure flow or that any test has passed.
