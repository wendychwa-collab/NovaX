# NovaX NXMS V2 — authoritative 41-word fixed-frame baseline

Date: 2027-01-01
Status: **selected product profile; implementation and internal security validation remain incomplete**
Authority: this file supersedes earlier NXMS V2 frame proposals and capacity options where they conflict.

## 1. Product and recovery rules

1. NovaX is Vault-only. No ordinary BIP-39 wallet creation, import, recovery, derivation or signing path is part of the product.
2. Every new Vault share uses NXMS V2 fixed-frame format and exactly 41 words.
3. Recovery requires at least the original k shares from the same original Shamir ceremony, with the original threshold k. No password, HMAC capsule, cloud, device, administrator or alternate recovery path.
4. Root and share material are generated, reconstructed and held only in the native Rust security boundary. No secret bytes or words cross JavaScript, WDK, RPC, analytics, crash reports, logs or cloud storage.
5. The dictionary is an encoding map, not an entropy source. Dictionary secrecy is never a security assumption.
6. Previously disclosed NXMS-1/NXMS-2 dictionary versions are legacy decode-only. They must never issue new shares.

## 2. Canonical 56-byte frame

The implementation baseline is exactly 56 bytes (448 bits):

| Offset | Length | Field |
|---:|---:|---|
| 0 | 1 | revision, exactly 0x02 |
| 1 | 1 | original Shamir threshold k |
| 2 | 1 | original total shares n |
| 3 | 1 | share coordinate x |
| 4–35 | 32 | Shamir share value |
| 36–51 | 16 | full-share-set commitment |
| 52–55 | 4 | frame checksum: first 4 bytes of SHA-256 over bytes 0–51 |

Validation:
- revision must equal 2;
- 2 <= k <= n <= 255;
- 1 <= x <= n;
- share value is exactly 32 bytes;
- commitment is exactly 16 bytes;
- the 4-byte checksum detects frame transcription corruption; it is not an authenticity mechanism.

The 16-byte commitment is the first 16 bytes of SHA-256 over this exact canonical preimage:

`NovaX/NXMS-V2/share-set-commitment\0` || revision(0x02) || k || n || root_length_u16_be(32) || root_32 || for x=1..n: x_u8 || share_value_32

The complete ordered share set is regenerated from the reconstructed polynomial before commitment comparison. All supplied shares must have identical k, n and commitment; coordinates must be unique; every supplied share must lie on the reconstructed polynomial. Commitment comparison is constant-time. A mismatch fails recovery.

This commitment binds the original split ceremony, not merely the root. It is public integrity/set-binding data, not a secret or authorization token. The 4-byte checksum is the first four bytes of SHA-256 over bytes 0–51. It detects transcription corruption only; the 128-bit full-share-set commitment is the set-binding check.

## 3. Exact 41-word encoding

- Dictionary size: 2,048 entries; each word maps to a stable 11-bit index.
- 56 bytes = 448 payload bits.
- 41 indices = 451 encoded bits.
- The final 3 low-order bits are canonical zero padding and MUST be zero.
- Every complete share phrase is exactly 41 words. No 8–30 or variable 8–41 range is permitted for this fixed-frame profile.
- Reject unknown indices, wrong count, non-zero padding, invalid header fields, duplicate coordinates, mixed sets, inconsistent shares and commitment mismatch.
- Word normalization and dictionary ID/fingerprint must be explicit, versioned and covered by cross-platform KATs.

The currently disclosed NXMS-1/NXMS-2 wordlists remain available only to decode legacy shares. A generated 2,048-entry candidate for dictionary ID `novax-nxms2-en-2048-v3` and its Rust phrase codec now exist in `native/novax-crypto-core/data/nxms-v3-wordlist-candidate.txt` and `src/nxms_dictionary.rs`. It has automated uniqueness, fixed-shape, minimum Hamming-distance and synthetic KAT checks, but remains a candidate pending internal pronunciation, accessibility and transcription-confusion review and immutable fingerprint recording. Do not treat the candidate as production-approved. A dictionary is not a cryptographic secret; rotation is a version/compatibility measure, not a source of entropy.

## 4. Shamir profile currently implemented in Rust

- Root: 32 bytes.
- Share value: 32 bytes.
- Field: GF(256), AES irreducible polynomial 0x11b.
- Coordinates: 1..=n.
- Bounds in the current Rust API: 2 <= k <= n <= 255.
- Root and polynomial coefficients: operating-system CSPRNG via getrandom.
- Commitment: domain-separated SHA-256 full-share-set commitment, truncated to 16 bytes.
- Root/share/coefficient and commitment-preimage buffers are zeroized through the current Rust implementation.

These code facts do not yet establish production safety. Internal validation must still cover every supported profile, all k-subsets, independent reference vectors, malformed inputs, compiler/runtime behavior, and mobile target entropy/memory behavior.

## 5. Legacy compatibility and supersession

- `packages/wallet-core/src/nxms-1.js` and `nxms-2.js` are legacy codecs. Their default encoders are disabled; legacy decoders remain for recovery compatibility.
- The legacy NXMS-2 8–30-word format is not this 56-byte frame and must not be relabelled as NXMS V2 fixed-frame.
- `NovaX-NXMS-V2-self-contained-share-frame-proposal-2027-01-01.md` is historical and superseded.
- `NovaX-NXMS-V2-share-phrase-capacity-decision-2027-01-01.md` records the earlier capacity analysis; the product decision is now resolved at exactly 41 words.
- This baseline and the fixed-frame decision document are authoritative for current implementation.

## 6. Required internal release checks

1. Complete internal usability/confusion review and freeze the V3 dictionary fingerprint; the current candidate is not yet approved for issuance.
2. Keep fixed phrase KATs and independent Shamir/frame reference vectors; expected outputs must not be generated solely by the implementation under test.
3. Verify all positive/negative Shamir cases, mixed ceremony rejection, duplicate coordinates, tampering, insufficient shares and every k-subset for supported profiles.
4. Complete Android/iOS target compilation and prove identical Rust frame/word-index behavior.
5. Complete Root/Session expiry, native UI lifecycle, secure memory clearing, interruption and bridge isolation.
6. Complete Android JNI and iOS Swift runtime integration tests, not only static adapter checks.
7. Verify Android and iOS OS randomness, memory handling, logs, network egress and crash paths.
8. Keep `nx_core_is_available() == 0` and the public Expo module fail-closed until all native release gates pass.

## 7. Current implementation boundary

Implemented in Rust: Shamir module; 56-byte/41-index frame codec; generated V3 dictionary candidate; word/index and phrase encode/decode; synthetic phrase KAT; opaque random-handle Root/Session registry with 15-minute idle expiry; C ABI create, original-share restore, native phrase export, phrase restore and disposal. Android JNI C++/Kotlin and iOS Swift C-ABI adapters plus reproducible native target build scripts have been added. They still require target CI and runtime verification.

Not implemented: final V3 dictionary approval/fingerprint; native share-display/recovery UI and memory masking/clearance; five-chain derivation/signing; native Shield/payment authorization; end-to-end mobile runtime tests.

No production Vault issuance, real-asset transfer or Android/iOS rebuild is authorized by this document.