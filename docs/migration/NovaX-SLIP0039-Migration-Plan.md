# NovaX Full SLIP-0039 Migration Plan

Status: **approved direction; implementation and security acceptance pending**.

## Decision

NovaX Vault is to transition from the custom NXMS V2 share/mnemonic format to the unmodified normative SLIP-0039 format. NovaX will own and harden the native Rust integration. This is not a proposal to invent an SLIP-0039-inspired variant: standard mnemonic encoding, wordlist, metadata, checksum, sharing, encryption, and recovery semantics must remain interoperable with conforming SLIP-0039 implementations.

For a 256-bit secret, use the standard SLIP-0039 mnemonic representation (33 words per share). Do not preserve the old 41-word NXMS V2 format by modifying the standard.

## Phase 1 — isolate and implement the standard module

- Implement under `native/novax-slip39/`.
- Pin and document the normative specification revision, official wordlist provenance, licensing, source provenance, and test-vector version.
- Build a native Rust implementation; do not make a third-party JavaScript or Python implementation part of the production secret path.
- Initially expose ordinary single-group T-of-N recovery. Keep standard multi-group data model and conformance support in the core where required by SLIP-0039, but defer the enterprise Vault Group product workflow.
- Use the standard **empty Passphrase** profile for NovaX-created Vault backups. Do not expose a user-facing Passphrase input or recovery prompt. Recovery automatically decrypts EMS with the empty Passphrase inside the native module. Do not silently accept a non-empty-Passphrase backup as though it were a NovaX empty-Passphrase backup; clearly identify profile mismatch/failure without leaking secret data.

## Phase 2 — conformance and security

- Official vectors: mnemonic generation, parsing, checksum, identifier, iteration exponent, group/member thresholds, share index, encryption/decryption, and recovery.
- Negative vectors: malformed words, checksum errors, invalid metadata, mixed identifiers, mixed sets, insufficient thresholds, non-empty Passphrase profile mismatch, and invalid group/member combinations.
- Independent implementation cross-check and byte-for-byte KATs.
- Property tests and fuzz targets for all parsers and recovery boundaries.
- Review entropy, random number generation, side channels, allocation failures, panic paths, secret copies, zeroization, and FFI behavior.
- Verify licenses, dependency versions, package integrity, and provenance.

## Phase 3 — NovaX Vault integration

- At Vault creation, generate the Master Secret inside the native Rust security boundary, derive the root and five-chain keys directly from it, generate the SLIP-0039 backup with the standard empty Passphrase, and wipe temporary secret buffers.
- At Vault recovery, reconstruct EMS from the threshold shares, automatically decrypt with the standard empty Passphrase inside Rust, and immediately feed the recovered Master Secret into the native root/derivation initializer. This transient recovery-time reconstruction is essential to restore the same wallet; it is never shown or returned.
- Master Secret must never be displayed, copied, exported, downloaded, serialized, logged, or returned through UI/API/FFI. No getter/export/debug method may exist.
- Return only non-secret status and an opaque, scoped Vault-session handle. Public addresses and final authorized signatures are permitted outputs; root secrets and child private keys are not.
- Do not persist decrypted Master Secret or derived private keys. Keep secret handling out of JS, Kotlin/Swift object models, WDK, RPC, analytics, telemetry, logs, crash reports, files, and network calls.
- Keep the three-segment credential verifier and transaction authorization independent from SLIP-0039 and from the empty Passphrase profile.
- Verify the same five-chain addresses before and after controlled migration/recovery: ETH, BNB, TRON, BTC, SOL.
- Validate cross-device recovery on Android and iOS through native interfaces.

## Phase 4 — legacy preservation and controlled migration

- Preserve all NXMS V2 source, wordlist, fixtures, tests, and existing share/recovery knowledge. Do not delete, overwrite, convert in place, or silently reinterpret any V2 share.
- Mark V2 creation/import/recovery unavailable in the new product path only after the SLIP-0039 path is fully integrated and a separately reviewed migration/rollback plan exists.
- Existing V2 shares remain V2 shares. They can only be used by the preserved V2 recovery implementation. A migration must first recover the original V2 secret, then create and verify a new SLIP-0039 backup, compare five-chain addresses, and obtain explicit user confirmation before any retirement of the old backup.
- Never claim V2-to-SLIP conversion without the original threshold shares and a verified recovery.

## Deferred work

- Enterprise Vault Group user experience, administrator/guardian workflows, and policy management are deferred. The core must not invent a proprietary second sharing layer.
- Composite coordinate encoding (two-word, three-word, four-word units) is a separate research track. It must not change the standard mnemonic or reduce its interoperability.

## Release gates

No production signing, real-asset transfer, Vault activation, or new Android/iOS installation packages until standard conformance, independent security review, native FFI, zero-leak, cross-device recovery, and five-chain address continuity gates pass. Existing mobile packages are not reusable acceptance artifacts.

## Mandatory NovaX three-segment credential authorization

- NovaX's three-segment credential is a mandatory native authorization factor for every outbound Vault payment/transfer and every protected operation that requires user authorization. It is not optional for these actions and is not replaced by possession of SLIP-0039 shares.
- The three segments are verified only by the NovaX native Rust credential verifier. Plaintext credential material must never enter JavaScript, WDK, RPC, analytics, logs, or crash reporting.
- Successful credential verification is an authorization prerequisite, not a cryptographic transaction signature and not a private key. The actual blockchain signature must still be produced by the Vault's native signer using the Vault key after authorization succeeds.
- Bind the authorization to the exact reviewed operation: chain/network and chain ID, account, destination, asset/contract, amount/value, fee limits, nonce or equivalent replay context, calldata/message, and operation type as applicable. Any mutation after authorization must invalidate authorization and prevent signing.
- Use one-time, short-lived, operation-bound authorization state; reject replay, stale authorization, partial credentials, wrong ordering, malformed input, and failed verification. Define rate limiting and secure failure handling without creating a recovery bypass.
- Do not use the three segments as a SLIP-0039 Passphrase, signing key, seed, or private key. The NovaX backup profile uses the standard empty Passphrase.
- This requirement applies to external payments and other protected authorizations. Read-only operations that do not authorize a protected action need not prompt for the credential.

## Critical Master Secret protection

The Master Secret is the highest-sensitivity root secret in NovaX Vault. It exists only transiently inside the native Rust security boundary during **both creation and recovery**. Creation-time-only handling is insufficient: restoring an existing wallet requires reconstructing the same Master Secret transiently from the SLIP-0039 shares so that the same five-chain keys and addresses can be derived.

There is no user-facing Passphrase flow. NovaX uses the standard empty Passphrase profile, and the native module automatically performs the standard SLIP-0039 encryption/decryption with the empty Passphrase. This is not a custom SLIP-0039 variant. Backups made with a non-empty Passphrase are a different profile and must not be silently treated as NovaX backups.

No Master Secret display/getter/export/copy/download/debug/API/FFI path is allowed. Use a non-exportable zeroize-on-drop secret type without Debug, Display, Clone, Copy, Serialize, or generic raw-byte export. Wipe owned secret buffers on success and all error paths, including allocation failure, malformed shares, cancellation, timeout, session close, and applicable panic/unwind paths. Return only non-secret status and opaque scoped session handles. Do not persist decrypted Master Secret or derived private keys.

Audit JNI/Swift marshalling, native/platform input buffers, allocator copies, background snapshots, backups, crash dumps, and process termination. Evaluate OS-backed memory protections where supported, but document platform limitations: zeroization is risk reduction, not a guarantee that every historical copy is erased or that compromised/rooted devices are safe. Tests must prove no secret getter/export/display path, no secret in debug/serialization/error/log output, no secret bytes in FFI responses, correct session invalidation, and wiping on injected failure paths.

These are requirements for future implementation and acceptance. They do not imply that the current scaffold implements this flow or that any test has passed.

## Mandatory offline secret-domain / no-network rule

The SLIP-0039 secret domain is **network-isolated by design**. The Master Secret, mnemonic-generation/recovery engine, and local mnemonic/share vault must never be connected to the network or exposed to network-capable components.

- SLIP-0039 share generation, mnemonic encoding/decoding, share validation, threshold recovery, EMS decryption, Master Secret handling, Vault-root initialization, and private-key derivation must execute locally inside the native Rust security boundary without network access.
- The secret domain must not open or use sockets, DNS, HTTP(S), WebSocket, RPC, remote procedure calls, cloud APIs, remote storage, network file systems, telemetry, analytics, crash-upload, or any other network transport. No secret-domain module may import or call a network client.
- Do not transmit Master Secret, EMS, shares, mnemonic words, share metadata that could identify a backup, Passphrase material, Vault root, private keys, or intermediate secret values to any server, peer, remote service, or network-connected process.
- Keep public-chain networking in a separate, least-privilege subsystem. It may receive only the minimum public information needed for chain queries/broadcast (for example public addresses and already-authorized signed transactions); it must never receive secrets or call into secret memory to extract them.
- Displaying or entering share mnemonics is permitted only through a local trusted UI boundary with explicit, narrow native interfaces. This local UI handoff is not permission to log, persist in general app storage, copy to clipboard by default, synchronize, back up to cloud, or send the words over a network.
- Enforce the boundary technically, not only by policy: separate module/process capability where feasible, deny network permissions/capabilities to the secret component, prohibit network dependencies in its dependency graph, and add static dependency checks plus runtime tests that fail if network APIs are reached.
- Verify with instrumentation that creation, backup display, recovery, Master Secret reconstruction, and key derivation succeed with networking disabled and produce zero outbound network events. Include negative tests for attempted socket, DNS, RPC, telemetry, crash-report, and cloud-sync access.
- This rule does not require the entire NovaX application to be offline: public blockchain data and broadcasting may use a separate network-enabled component under the transaction authorization boundary. The secret domain itself remains offline and cannot be bridged to that network component with secret material.

This is a mandatory architecture and acceptance requirement, not a claim that the current scaffold already enforces it.


## Mandatory share-warning, masked-display, and timed mnemonic-vault re-lock rules

These NovaX product-security rules apply to the SLIP-0039 share/mnemonic UX without changing the normative SLIP-0039 phrase format or word order.

1. **Separated warning sequence:** Before displaying any share phrase, show the required warning pages as a multi-step sequence with clear separation between pages. Each warning page is forward-only: disable Back navigation, swipe-back, back-button return, and any route that reveals a previous warning or skips ahead. The user must complete the warning sequence before a share can be viewed. Leaving or backgrounding the flow must return it to a safe masked/locked state.
2. **Mask by default:** Every share phrase page must initially show a mask (for example, 33 asterisks for a standard 256-bit SLIP-0039 share). No word is visible until the user deliberately taps an explicit reveal control for that share page. Re-mask on leaving the page, app background, idle timeout, screen lock, or loss of focus. Do not reveal all shares together.
3. **One-week lock after threshold Vault opening:** Once a Vault has successfully been opened/recovered using its configured threshold (including profiles such as 2-of-3 or 3-of-5), the mnemonic/share vault automatically enters a locked state for seven full days. During this lock period, share phrases cannot be re-opened for viewing. After the seven-day period expires, re-opening the mnemonic vault requires successful verification of the user's NovaX three-segment credential. The three-segment credential is an authorization gate only; it is not a SLIP-0039 Passphrase, share, Master Secret, or signing key. Do not provide an administrative, remote, or alternate bypass.
4. **Per-share re-verification:** After the mnemonic vault is re-opened, each share remains independently locked. For a selected share (for example A, B, or C), display only its fixed-position word-index challenge with masked placeholders; do not reveal the phrase first. The user must correctly enter at least three words at distinct, predetermined word positions for that specific share before that share's complete phrase can be viewed. The positions must be selected by a deterministic, versioned challenge policy that is bound to the share/session, and must not be disclosed in logs or analytics. Validate the words locally in the native security boundary. A successful challenge unlocks only that one share page; other shares remain masked and require their own independent challenge. For a 256-bit SLIP-0039 share, the masked page represents its 33 standard words; the challenge does not add, remove, reorder, or alter any SLIP-0039 words.
5. **Failure and session handling:** Wrong words, incomplete challenges, replayed challenges, expired sessions, app backgrounding, navigation away, or repeated failures must keep the share masked/locked and clear entered word buffers. Apply rate limits and escalating delays without creating a bypass or permanently destroying the user's backup. Never log entered words or challenge answers.
6. **Recovery separation:** The per-share viewing challenge is a local backup-viewing safeguard, not a substitute for SLIP-0039 threshold recovery. Actual Vault recovery still requires the standard threshold of valid SLIP-0039 shares and the NovaX empty-Passphrase profile. The three-segment credential does not replace shares for recovery.

Implementation must define how the seven-day lock is anchored and persisted securely across device restart, clock rollback, reinstall, and device migration. Do not rely solely on a mutable wall clock; use a tamper-resistant time source where available and fail safely if time integrity cannot be established. Provide a reviewed recovery/support policy for device loss and clock failure without weakening the lock through a hidden bypass. These are mandatory design/acceptance requirements; the current documentation scaffold does not mean they are implemented or tested.


## Five-chain just-in-time signing confirmation (mandatory)

The NovaX three-segment credential is the user's **just-in-time confirmation factor at the moment an outbound transaction is authorized for signing**. It applies to all five supported chains: ETH, BNB, TRON (including TRC-20), BTC, and SOL.

1. The user first reviews the complete transaction details. Immediately before native signing, the user must enter all three credential segments. Login, Vault unlock, share-view challenge, or earlier session authentication does not count as approval for a transaction.
2. The native Rust verifier validates the credential and issues a one-time, short-lived authorization bound to the exact transaction digest and all security-relevant context: chain/network, account, destination, asset/contract, amount, fee limits, nonce or UTXO inputs/blockhash as applicable, calldata/message, and operation type.
3. The native Vault signer may sign only the exact authorized transaction using the Vault key. Any byte or security-relevant field mutation after credential verification invalidates authorization; the user must review and confirm again.
4. Consume authorization once. Reject replay, duplicate submission, stale approval, chain/network or account switching, and post-authorization mutation. Never cache or reuse the credential for another transaction.
5. The three-segment credential is not a blockchain signature, private key, seed, SLIP-0039 Passphrase, or Master Secret. The native signer creates the chain-specific blockchain signature only after just-in-time confirmation succeeds.
6. This rule covers outbound transactions on ETH, BNB, TRON, BTC, and SOL. Read-only queries do not require it. Other protected operations need their own explicitly specified authorization policy.

This is an approved product requirement, not evidence that all five signing paths already implement or pass it.


## Controlling credential rule — two supported modes and per-action confirmation

This clarification supersedes earlier wording in this plan that described only a three-segment credential.

- NovaX permits exactly **three-segment mode** or **five-segment mode**. No other segment count is supported. The Vault's explicitly configured, versioned security profile selects one of these two modes; a 5-of-8 Vault uses five-segment mode. Do not assume a universal mathematical mapping from every SLIP-0039 threshold to credential segment count.
- The credential is mandatory immediately before every individual outbound payment, external authorization, and asset-affecting confirmation/protected action, including actions that can transfer, approve, delegate, lock, commit, or otherwise change control/value of assets.
- Every credential confirmation authorizes one reviewed action on one selected chain only (ETH, BNB, TRON, BTC, or SOL). It never authorizes all five chains, multiple actions, a batch, or a future transaction. Require fresh entry for each action.
- Before entry, show the complete action details. The native Rust verifier must bind a one-time, short-lived authorization to the exact action digest and security context (chain/network, account, destination/beneficiary, asset/contract, amount/value/allowance, fee limits, nonce or chain-specific replay context, calldata/message/instructions, and operation type as applicable).
- Any post-authorization change, replay, duplicate use, expiry, account/chain switch, or context mismatch must reject signing/authorization and require the user to review and enter the credential again.
- The credential is an authorization factor only. It is not a SLIP-0039 share or Passphrase, Master Secret, seed, private key, or blockchain signature. The native Vault signing boundary creates the actual chain-specific signature after successful validation.
- Read-only queries are excluded. Do not treat asset-affecting approvals or other external authorizations as read-only.

This is the controlling product rule. Implementation, operation coverage, and acceptance tests on all five chains are still pending.


## Controlling SLIP-0039 profile allowlist and Pro subscription gate

NovaX supports exactly six member threshold/total-share profiles: **2/3, 3/3, 3/5, 5/5, 5/8, and 8/8**. Do not expose other combinations in the product unless a future policy version explicitly adds them. This is a NovaX product allowlist layered over unmodified SLIP-0039; it must not alter the standard format or interoperability.

- **2/3 and 3/3** are available to users without NovaX Pro.
- **3/5, 5/5, 5/8, and 8/8** are Pro-only profiles and require active NovaX Pro entitlement to create or configure.
- Enforce entitlement at a trusted native/product authorization boundary, not only by hiding UI. Specify offline entitlement, expiry, restore, and downgrade behavior. Subscription expiry must never invalidate an existing backup or prevent standards-compliant recovery of an already-created Vault; recovery must not depend on an active subscription.
- Clearly explain that the first number is the minimum number of shares required to recover, and the second number is the total number of shares created.
- This list is a NovaX product policy, not a modification of SLIP-0039. Do not silently substitute a different threshold profile.

The allowlist and Pro gate are approved product requirements; implementation, entitlement tests, and lifecycle acceptance remain pending.

**Updated membership boundary:** Pro starts at **3/5**. Therefore 2/3 and 3/3 are non-Pro; 3/5, 5/5, 5/8, and 8/8 are Pro-only. This supersedes any earlier statement that 3/3 requires Pro.



## Strict air-gapped local-device rule — including Bluetooth

This is a stricter, controlling clarification of the offline secret-domain rule above. It applies to the complete mnemonic/secret lifecycle, not merely to the Rust cryptographic functions.

- **The device performing SLIP-0039 creation, mnemonic generation, share display/backup, validation, threshold recovery, and Vault-root initialization must operate as a local air-gapped device for the entire sensitive operation.** These operations must remain functional with all network and radio interfaces disabled.
- Explicitly prohibit Wi-Fi, cellular/mobile data, Ethernet, Bluetooth (including BLE), NFC, UWB, Wi-Fi Direct, hotspot/tethering, nearby-device discovery, peer-to-peer transports, and any other wired or wireless network/communication channel from the secret domain. Bluetooth is expressly prohibited; it is not an allowed second-device backup or recovery transport.
- The mnemonic/share vault is local-device-only. Do not sync it, replicate it, upload it, remotely back it up, expose it to cloud keychains, or make it available to another device through a network or radio channel.
- Second-device restoration is performed locally on the receiving device by entering the original SLIP-0039 shares through its trusted local input path. No Bluetooth, QR-over-network, cloud relay, messaging, email, shared clipboard, or remote session may transport shares. Any future offline physical-transfer workflow requires a separate threat model and explicit approval; it is not part of this implementation.
- Network isolation must be enforced at OS permission/capability level and in native architecture. The secret process/module must have no network entitlement, no radio permissions, no network-capable dependency, and no callable bridge to the public-chain networking subsystem. UI and platform wrappers must not silently re-enable a transport.
- Tests must run on Android and iOS with Wi-Fi, cellular, Bluetooth/BLE, NFC, UWB, hotspot/tethering, and Ethernet/network adapters disabled or denied where applicable. Instrument OS/network APIs and verify zero socket, DNS, packet, radio, peer-discovery, cloud-sync, telemetry, crash-upload, or background-transfer events throughout creation, backup, verification, recovery, and Vault-root initialization.
- Add negative tests proving attempted access to each prohibited transport is denied. A successful local operation must not require connectivity, device pairing, account login, cloud entitlement refresh, or a remote service.
- Public blockchain connectivity is a separate application capability. It must not be co-resident with or reachable from the mnemonic/secret vault. If NovaX later needs online chain queries or broadcasts, that separate subsystem may handle public data and already-authorized signed transactions only; it must never receive mnemonic words, shares, EMS, Master Secret, Vault root, private keys, or handles capable of reading them.

This rule is mandatory for product architecture and release acceptance. The current native crate is only a profile-policy scaffold; it does not yet technically enforce OS-level air-gapping, Bluetooth denial, or zero-communication behavior.

## Controlling non-negotiable rules — standard integrity and air-gapped secret lifecycle

These two rules are mandatory and override any conflicting implementation note, optimization proposal, product customization, or earlier wording in this document:

1. **Unmodified SLIP-0039 standard:** The normative SLIP-0039 wordlist, word-to-index mapping, mnemonic/share format and field layout, bit packing, padding, metadata semantics, RS1024 customization string and checksum algorithm, Shamir/GF(256) behavior, EMS encryption/decryption, and all other normative cryptographic parameters and algorithms must remain exactly standard-conformant. NovaX product requirements may add policy gates around the standard (for example the six-profile allowlist and fixed empty-Passphrase product profile), but must never fork, alter, truncate, reorder, replace, or reinterpret standard data or algorithms. Any incompatible custom encoding or algorithm is prohibited from the interoperable SLIP-0039 path.
2. **Local air-gapped mnemonic/secret lifecycle:** Generation, backup/display, validation, storage, recovery, temporary handling of mnemonic shares and Master Secret, EMS decryption, Vault-root initialization, and private-key derivation must take place only on the local device inside the native Rust security boundary, with all network and wireless communication disabled or technically denied. This expressly prohibits Wi-Fi, cellular/mobile data, Bluetooth/BLE, NFC, UWB, Wi-Fi Direct, hotspot/tethering, cloud sync/backup, remote storage, messaging, email, shared-clipboard transfer, remote sessions, and any other wired or wireless communication/transport. No secret or share material may leave the local device. Cross-device recovery must be performed by locally entering the original shares on the receiving device; no electronic transfer channel is permitted. Any future physical/offline transfer proposal requires a separate threat model and explicit approval.

**Enforcement and acceptance:** Treat both as architecture invariants, not UI promises. Add source/dependency and platform permission checks, negative tests for prohibited transport access, and Android/iOS instrumentation demonstrating successful local lifecycle operations with all radios/network adapters disabled and zero communication events. Public-chain networking, if present elsewhere in NovaX, must remain a separate least-privilege subsystem with no access to mnemonic/secret storage or secret-bearing handles. These rules do not claim that current code already enforces or passes these requirements.
