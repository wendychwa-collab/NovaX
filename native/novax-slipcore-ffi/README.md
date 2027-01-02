# Slipcore native FFI boundary

This crate is a narrow C ABI adapter over the separate normative SLIP-0039
implementation in `native/novax-slip39`. It owns opaque session handles and
never returns Master Secret, EMS, share-value bytes, or private-key bytes.

Current ABI operations:
- create a 256-bit SLIP-0039 Vault session using an allowlisted threshold;
- restore from original 33-word shares supplied as newline-separated bytes;
- report the share count;
- export one unacknowledged share phrase into caller-owned native memory;
- acknowledge a share backup, then permanently disable re-export in that session;
- lock one/all sessions or dispose a session.

The caller must keep phrase buffers inside trusted native Kotlin/Swift UI memory.
Never route phrase buffers, the handle registry, or this ABI through React Native,
JavaScript, analytics, crash reporting, clipboard, or network code.

The complete Vault capability remains fail-closed. Address derivation, native
three/five-segment authorization, transaction signing, platform linkage and
cross-platform fixture parity are not enabled by this initial FFI slice.

The registry uses random 64-bit opaque handles, rejects unknown/stale handles,
and expires idle sessions after 15 minutes. Android/iOS lifecycle wrappers must
call the lock-all function synchronously on app backgrounding. A handle is not
a secret and does not encode a pointer or a memory address.
