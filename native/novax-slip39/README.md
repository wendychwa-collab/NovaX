# NovaX Slipcore — Rust Native SLIP-0039 Core

Status: **Slipcore naming adopted; initial native primitives implemented; NOT YET ACCEPTED or enabled**.

This directory contains **Slipcore**, NovaX's own Rust-native secret-sharing and recovery core. Slipcore implements the normative SLIP-0039 standard exactly for mnemonic encoding, metadata, Shamir sharing, encryption/decryption, checksum, and recovery. “Slipcore” is the NovaX module name; “SLIP-0039” remains the unmodified interoperability standard. The current source path is retained during this migration to avoid breaking in-flight references; the Cargo package and Rust library identity are `slipcore`.

## Non-negotiable boundaries

- Preserve the normative SLIP-0039 wire/mnemonic format. Do not silently add NovaX fields, change the wordlist, reorder words, or alter the checksum.
- Keep the implementation native Rust. No mnemonic, share, Passphrase, pre-master secret, Master Secret, root secret, private key, or intermediate secret may pass through JavaScript, WDK, RPC, analytics, logs, or crash reporting.
- Use the official specification and official test vectors as conformance references. An upstream reference implementation is a test oracle/reference, not automatically a production dependency.
- Keep NovaX's three-segment credential verifier and transaction authorization separate from SLIP-0039 Passphrase semantics. Never concatenate credentials or silently use them as a Passphrase.
- The first product profile is a single SLIP-0039 group with ordinary member T-of-N recovery. The format/module must preserve standard multi-group capability for a later Vault Group product, but enterprise orchestration is not in this phase.
- Composite two-word/three-word/four-word coordinate research must remain a separate experimental project. It must not alter standard SLIP-0039 mnemonics or claim standard interoperability.
- No production recovery, signing, or mobile release is enabled by the existence of this scaffold.

## Planned implementation areas

1. Normative constants, wordlist provenance, and version/profile validation.
2. Mnemonic encode/decode and RS1024 checksum.
3. SLIP-0039 Shamir split/recover, including group/member thresholds and metadata.
4. Standard secret encryption/decryption and Passphrase handling.
5. Constant-time and memory-hygiene review where applicable, explicit zeroization, and error-path tests.
6. Independent known-answer tests against official vectors and a separately implemented oracle.
7. Fuzzing of mnemonic parsing, checksum, metadata, share mixing, thresholds, and recovery.
8. JNI and Swift FFI boundaries with zero-secret-transit tests.
9. Vault lifecycle integration and five-chain address continuity checks.

## Acceptance

This module is not accepted until normative conformance vectors, independent cryptographic review, Rust test suite, fuzz campaign, Android JNI and iOS Swift FFI tests, memory/zeroization review, cross-device recovery, and five-chain address comparisons all pass.

## Mandatory NovaX authorization boundary

NovaX requires its three-segment credential for every outbound Vault payment/transfer and every protected user-authorized operation. The native Rust verifier checks the credential. This is an authorization factor, **not** the blockchain signature itself and **not** a private key. After successful verification, the native authorization layer must bind a one-time, short-lived approval to the exact reviewed transaction/operation (chain/network, account, destination, asset/contract, amount, fee limits, nonce/replay context, calldata/message, and operation type as applicable). Any post-authorization mutation invalidates approval and must prevent signing. The Vault native signer then creates the actual cryptographic signature using the Vault key.

Never concatenate the three credential segments and use them directly as a SLIP-0039 Passphrase, seed, signing key, or private key. Do not send plaintext credentials or derived secrets to JS, WDK, RPC, analytics, logs, or crash reporting. Read-only actions need not request this authorization factor. Rate limiting and failure handling must not introduce an alternate recovery route.

## Master Secret confidentiality and Passphrase policy

NovaX's product profile uses the standard SLIP-0039 **empty Passphrase**. There is no user-facing Passphrase creation, entry, prompt, reveal, change, or recovery flow. The native module must use the standard empty-string Passphrase for SLIP-0039 encryption/decryption; it must not modify the SLIP-0039 format or invent a proprietary bypass. This profile must be clearly disclosed because a SLIP-0039 backup made with a non-empty Passphrase is not interchangeable with NovaX's empty-Passphrase profile.

The Master Secret is a critical root secret. It is never displayed, copied, exported, downloaded, serialized, logged, or returned through any API/FFI/UI. It exists only transiently inside the native Rust security boundary:

- **Vault creation:** generate the Master Secret inside the native module; use it directly to initialize the native Vault root and derive the five-chain keys; create the standard SLIP-0039 backup using the empty Passphrase; then zeroize all temporary root/secret buffers.
- **Vault recovery:** reconstruct EMS from the threshold shares, decrypt it automatically with the standard empty Passphrase inside Rust, feed the recovered Master Secret directly into the native Vault root/derivation initializer, then zeroize temporary buffers. This transient recovery-time reconstruction is necessary to restore the same wallet; it is not exposed to the user or app layer.
- Both flows return only non-secret status and an opaque, scoped Vault-session handle. Public addresses and authorized signatures may be returned as permitted outputs; root secrets and child private keys may not.
- No UI/API operation may return raw Master Secret bytes. Prohibit get/show/copy/export/download/debug methods for Master Secret.
- Do not persist the decrypted Master Secret or derived private keys. Persist only encrypted SLIP-0039 backup material and minimum non-secret metadata required by the product.

### Native type, memory, and FFI requirements

- Use a dedicated secret wrapper with zeroize-on-drop semantics. It must not implement Debug, Display, Clone, Copy, Serialize, or generic byte-export traits. Keep constructors and accessors private to the native module.
- Minimize secret lifetime and copies; wipe owned buffers on success and all error paths, including allocation failure, malformed shares, cancellation, timeout, session close, and applicable panic/unwind paths.
- Keep all secret handling out of JavaScript/WebView, Kotlin/Swift object models, WDK, RPC, analytics, telemetry, logs, crash reports, files, and network calls. The Passphrase is a constant empty value in this product profile, not a user-entered string.
- Public FFI is operation-oriented and opaque-handle based. It must not return Master Secret or private-key bytes. Audit JNI/Swift marshalling, allocator copies, app snapshots, backups, crash dumps, and process termination behavior.
- Evaluate OS-backed memory protections where supported, while documenting platform limits. Zeroization is risk reduction, not proof that every historical memory copy has vanished or that a compromised/rooted device is safe.
- Tests must prove no Master Secret getter/export/display path exists, no secret appears in debug/serialization/error/log output, FFI responses contain no secret bytes, handles expire/invalidate correctly, and owned buffers are wiped on injected failure paths.

These are design requirements only. They are **not evidence that the implementation, FFI boundary, or memory-clearing tests already exist or have passed**.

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


## Five-chain just-in-time signing confirmation

The NovaX three-segment credential is the user's **just-in-time confirmation factor at the moment an outbound transaction is authorized for signing**. This rule applies consistently to all five supported chains: Ethereum (ETH), BNB Chain (BNB), TRON (TRX/TRC-20), Bitcoin (BTC), and Solana (SOL).

- After the user reviews the transaction details, require the user to enter all three credential segments as the final authorization step immediately before native signing. Do not treat an earlier login, Vault unlock, share-view challenge, or session authentication as transaction-signing approval.
- The native Rust verifier validates the three segments and creates a one-time, short-lived authorization bound to the exact transaction digest and its full security-relevant context: chain/network, account, destination, asset or contract, amount, fee/fee limits, nonce or UTXO inputs/blockhash as applicable, calldata/message, and operation type.
- The native signer may sign only that exact authorized transaction. Any change to transaction bytes or security-relevant fields after credential verification invalidates authorization and requires the user to review and confirm again.
- Consume authorization once; reject replay, duplicate submission, stale approvals, chain/network switching, account switching, and post-authorization mutation. Do not cache the credential or reuse one confirmation for multiple transactions.
- The three-segment credential is not itself a blockchain signature, private key, seed, SLIP-0039 Passphrase, or Master Secret. The native Vault signer creates the chain-specific cryptographic signature using the Vault key after the just-in-time confirmation succeeds.
- This is a signing-confirmation requirement for outbound transactions across the five chains. Read-only queries do not require it. Other protected operations must have their own explicitly defined authorization policy rather than inheriting transaction approval implicitly.

This requirement is an approved product rule; it is not evidence that all five chain signing paths currently implement or pass it.


## Credential mode clarification — only three-segment or five-segment

This section is the controlling clarification for all earlier references to a fixed three-segment credential in this document.

- NovaX supports **exactly two credential input modes**: three-segment mode and five-segment mode. No two-, four-, six-, eight-segment, or other variable-length mode is permitted.
- The selected Vault security profile determines which of the two supported modes applies. The mapping between each Vault threshold/profile and the selected three- or five-segment mode must be explicit, versioned, and fixed for that Vault; do not infer additional modes from the share count. A 5-of-8 Vault uses five-segment mode. Other profiles use only the explicitly configured three- or five-segment mode.
- This credential is required immediately before **each individual outbound payment, external authorization, or other asset-related confirmation/protected action** that can cause assets to move, be committed, approved, delegated, locked, or otherwise affected. It is not limited to conventional transfers. The operation must be shown to the user before credential entry.
- Each successful credential entry authorizes **one action on one selected chain only** among ETH, BNB, TRON, BTC, and SOL. It does not authorize actions on all five chains at once, multiple transactions, batches, or later actions. A separate fresh confirmation is required for every action.
- Native authorization must bind to the exact reviewed action and its chain/network, account, destination/beneficiary, asset/contract, amount/allowance/value, fee limits, nonce or chain-specific replay context, calldata/message/instruction, and operation type as applicable. Any change invalidates authorization and requires fresh review and credential entry.
- Authorization is one-time, short-lived, non-replayable, and consumed by the native signer/authorizer. The credential itself is never the blockchain signature or private key. The native Vault signing boundary performs the actual chain-specific signature after validation.
- Read-only queries do not require this credential. Do not silently classify an asset-affecting authorization as read-only. Protected operations must be included in the operation policy and tested on the relevant chain.

This rule supersedes any earlier wording that implied NovaX supports only three segments or that the credential applies only to ordinary outbound transfers. It is a product requirement; implementation and five-chain acceptance remain pending.


## Controlling SLIP-0039 Vault threshold tiers and Pro entitlement

NovaX exposes exactly these six supported single-group SLIP-0039 member-threshold profiles, written as threshold/total shares: **2/3, 3/3, 3/5, 5/5, 5/8, and 8/8**. No other threshold/total combination is available in the product UI or creation API unless a future version explicitly changes this policy. The SLIP-0039 core must still preserve normative standard interoperability; this product allowlist is a NovaX policy layer, not a change to the SLIP-0039 format.

- **2/3 and 3/3** are available without NovaX Pro.
- **3/5, 5/5, 5/8, and 8/8** require an active NovaX Pro entitlement to create or configure.
- Entitlement must be checked by the trusted native/product authorization boundary at Vault creation or security-profile change. Do not rely solely on hiding UI controls. Define offline entitlement behavior, expiry, restore, and downgrade handling so an existing user's backup is never invalidated or made unrecoverable because a subscription lapses. Subscription status must never be required to perform standards-compliant recovery of an already-created Vault.
- The threshold means the minimum number of valid shares required for recovery; the total is the number of shares generated. Explain this distinction clearly to users before they create a backup.
- These six choices are a NovaX product allowlist; do not silently map other SLIP-0039 threshold combinations to them or alter standard share encoding.

This policy is approved as a product requirement. UI, entitlement enforcement, migration compatibility, and tests are pending.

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


## Implemented primitives (initial, not yet full SLIP-0039)

The current branch vendors the normative 1,024-entry English SLIP-0039 wordlist and includes native Rust word/index lookup, RS1024 checksum creation/verification, 256-bit single-share metadata/word encoding, and an initial GF(256) Shamir split/recovery implementation. The Shamir primitive uses the SLIP-0039 x=254 digest/random-data point and x=255 secret point, HMAC-SHA256 digest verification, OS CSPRNG, and zeroize-on-drop raw-share buffers. Initial tests cover GF(256) field identities, every threshold-sized subset for the six NovaX product profiles, duplicate indices, mixed share lengths, insufficient shares, corruption, and mixed backup sets. These are implementation claims only; CI and independent vector acceptance are still pending.

Source provenance:
- Normative specification: https://github.com/satoshilabs/slips/blob/master/slip-0039.md
- Reference wordlist: https://github.com/trezor/python-shamir-mnemonic/blob/master/shamir_mnemonic/wordlist.txt
- Reference vectors: https://github.com/trezor/python-shamir-mnemonic/blob/master/vectors.json
- Reference RS1024 implementation: https://github.com/trezor/python-shamir-mnemonic/blob/master/shamir_mnemonic/rs1024.py

Important limits: the share codec and Shamir primitive are an initial implementation slice, not complete SLIP-0039. The 256-bit share codec still needs comprehensive malformed-metadata and published sharing-vector tests. The Shamir implementation still needs compiler/Clippy/test CI confirmation, cross-validation against official 256-bit sharing vectors, broader error-path and memory-hygiene review, and fuzzing. Two-level Group/Member Threshold orchestration, EMS PBKDF2-HMAC-SHA256 four-round Feistel encryption/decryption, full zeroization audit, Android JNI/iOS Swift FFI isolation, and Vault-root integration are not implemented yet. Keep the module fail-closed and do not use it to create or recover a production Vault.

## Controlling non-negotiable rules — standard integrity and air-gapped secret lifecycle

These two rules are mandatory and override any conflicting implementation note, optimization proposal, product customization, or earlier wording in this document:

1. **Unmodified SLIP-0039 standard:** The normative SLIP-0039 wordlist, word-to-index mapping, mnemonic/share format and field layout, bit packing, padding, metadata semantics, RS1024 customization string and checksum algorithm, Shamir/GF(256) behavior, EMS encryption/decryption, and all other normative cryptographic parameters and algorithms must remain exactly standard-conformant. NovaX product requirements may add policy gates around the standard (for example the six-profile allowlist and fixed empty-Passphrase product profile), but must never fork, alter, truncate, reorder, replace, or reinterpret standard data or algorithms. Any incompatible custom encoding or algorithm is prohibited from the interoperable SLIP-0039 path.
2. **Local air-gapped mnemonic/secret lifecycle:** Generation, backup/display, validation, storage, recovery, temporary handling of mnemonic shares and Master Secret, EMS decryption, Vault-root initialization, and private-key derivation must take place only on the local device inside the native Rust security boundary, with all network and wireless communication disabled or technically denied. This expressly prohibits Wi-Fi, cellular/mobile data, Bluetooth/BLE, NFC, UWB, Wi-Fi Direct, hotspot/tethering, cloud sync/backup, remote storage, messaging, email, shared-clipboard transfer, remote sessions, and any other wired or wireless communication/transport. No secret or share material may leave the local device. Cross-device recovery must be performed by locally entering the original shares on the receiving device; no electronic transfer channel is permitted. Any future physical/offline transfer proposal requires a separate threat model and explicit approval.

**Enforcement and acceptance:** Treat both as architecture invariants, not UI promises. Add source/dependency and platform permission checks, negative tests for prohibited transport access, and Android/iOS instrumentation demonstrating successful local lifecycle operations with all radios/network adapters disabled and zero communication events. Public-chain networking, if present elsewhere in NovaX, must remain a separate least-privilege subsystem with no access to mnemonic/secret storage or secret-bearing handles. These rules do not claim that current code already enforces or passes these requirements.


## EMS / Shamir implementation status (2027-01-02)

- Native `ems.rs` implements PBKDF2-HMAC-SHA256 and the normative four-round Feistel EMS encrypt/decrypt, including the round-index password byte, standard salt prefix and two-byte big-endian identifier for non-extendable backups, empty salt prefix for extendable backups, and `2500 << iteration_exponent` PBKDF2 iterations per round.
- Product entry points fix the passphrase to the empty byte string but still execute all four EMS rounds. The generic passphrase path is confined to in-module conformance tests.
- `group.rs` recovery rejects extra as well as insufficient group/member shares to match the pinned Trezor reference's exact recovery cardinality behavior.
- Pinned official vector source commit: `4c63da0a50696e58b48f300737c4b540928d134c`. The current Rust 256-bit conformance harness covers 13 applicable cases (7 valid, 6 invalid); 128-bit cases are outside NovaX's fixed 256-bit product profile and are not counted as passed.
- CI includes a separate Python oracle job that installs the Trezor reference implementation at the same fixed commit and independently checks the 13 applicable vectors, EMS ciphertext, encrypt/decrypt, and the fixed-empty-passphrase known-answer test.
- This is implementation progress, not final acceptance. Fuzzing, full memory-hygiene review, JNI, Swift FFI, and independent security review remain outstanding. PR stays Draft and signing/recovery production gates remain fail-closed.
