
## Master Secret confidentiality and Passphrase decryption boundary

The recovered Master Secret is a **critical root secret**. It is never a user-displayable value and must never be exposed through any UI, debug surface, export, clipboard, accessibility tree, notification, screenshot-oriented preview, file, backup download, or diagnostic interface. The product must not provide a "show Master Secret" or "copy Master Secret" operation.

The Passphrase flow must be redesigned as an internal native operation, not as an API that returns secret bytes:

1. Collect the SLIP-0039 Passphrase through a protected native input path. Do not route it through JavaScript, WebView, WDK, analytics, telemetry, crash reporting, or application logs. Minimize platform string/buffer copies and clear the input control and temporary input buffers immediately after the native call completes or fails.
2. Reconstruct the Encrypted Master Secret from the threshold shares inside the native SLIP-0039 implementation.
3. Decrypt it inside Rust into a non-exportable secret container. The decryption function must not return Vec<u8>, a byte array, a string, a serializable object, or any FFI-visible Master Secret value.
4. Immediately validate the secret length/profile and pass it directly to the native Vault root/derivation initializer. No intermediate UI, JS, Kotlin, Swift, WDK, RPC, file, database, or network hop is permitted.
5. Return only a non-secret result (success/failure and a narrowly scoped opaque Vault-session handle). All subsequent address derivation and signing operations use native methods on that handle; no root secret or child private key is returned to the application layer.
6. On any failure, cancellation, timeout, app backgrounding, session close, or panic boundary, wipe owned secret buffers and invalidate the session. Use explicit zeroization for every owned secret buffer and error path.

### Type and API restrictions

- Use a dedicated secret wrapper with zeroize-on-drop semantics. It must not implement Debug, Display, Clone, Copy, Serialize, or generic byte-export traits. Keep constructors and accessors private to the native module.
- Avoid APIs such as get_master_secret, export_master_secret, show_master_secret, copy_master_secret, or FFI functions that return raw secret bytes.
- The public FFI should expose operation-oriented methods only, such as vault_recover_and_open_session(...) -> opaque_handle/result, vault_get_public_address(handle, chain), and vault_sign_authorized_operation(handle, authorization). Public addresses and signatures are outputs; root secrets and private keys are not.
- Do not persist the decrypted Master Secret. Persist only encrypted SLIP-0039 backup material and the minimum non-secret metadata required by the product. Do not upload shares, passphrases, EMS, Master Secret, derived private keys, or intermediate secrets.
- Do not use the three-segment transaction credential as the SLIP-0039 Passphrase. They remain independent factors with separate input, verification, lifecycle, and threat models.

### Memory, diagnostics, and platform limits

- Minimize secret lifetime and copies; zeroize Rust-owned buffers on success and every failure path, including allocation failure, parser error, wrong passphrase, cancellation, and panic/unwind paths where unwind is enabled.
- Ensure secret-bearing types cannot be formatted into logs or included in error messages. Errors must be coarse and non-secret; never log user-entered passphrases or secret-derived bytes.
- Audit JNI/Swift FFI marshalling, temporary native/platform buffers, allocator behavior, background snapshots, crash dumps, backups, and process termination. Clear native input buffers after use and test that no secret bytes cross the FFI response boundary.
- Where supported, evaluate OS-backed memory protections/locking, but document their platform limitations; do not claim perfect memory erasure or immunity from a compromised/rooted device. Treat zeroization as risk reduction, not proof that every historical memory copy has vanished.
- Add tests proving no Master Secret getter/export path exists, no secret appears in serialized/debug/error/log output, FFI responses contain no secret bytes, session handles become unusable after close/timeout, and all owned buffers are wiped on injected failure paths.

This section is a mandatory design requirement only. It is **not evidence that the implementation, FFI boundary, or memory-clearing tests already exist or have passed**.
