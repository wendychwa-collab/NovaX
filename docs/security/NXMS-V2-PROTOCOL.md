# NovaX NXMS V2 Protocol Freeze
Status: frozen candidate specification for implementation and test-vector alignment
Protocol revision: NXMS V2
Dictionary ID: novax-nxms2-en-2048-v3
Phrase length: 41 words
Frame length: 56 bytes

## 1. Security and versioning principles

The wordlist is public protocol data, not a secret. Knowledge of the wordlist does not reveal a share. The share phrase itself is secret material and must never be logged, transmitted, copied to analytics/crash systems, or exposed to JavaScript/WDK.

The NXMS frame revision and dictionary version are separate identifiers:
- Frame revision 2 defines the binary frame and bit packing.
- Dictionary ID novax-nxms2-en-2048-v3 defines the exact ordered 2048-word mapping used to turn 11-bit indices into words.
- The V3 suffix is the dictionary generation; it does not change the NXMS V2 frame revision.

Dictionary order is immutable. Never sort, regenerate, normalize, or replace entries in-place after release. Any changed word, order, normalization rule, or index mapping requires a new dictionary ID. A phrase must always be decoded with the exact dictionary ID that created it. Unknown or retired IDs fail closed; there is no fallback dictionary guessing.

Previously exposed dictionary versions remain public and may be decoded only for explicitly supported legacy recovery. They must not be used to create new shares after retirement. A dictionary rotation does not revoke or invalidate an existing share set and is not a substitute for rotating a potentially exposed Vault root/share set. If share contents may have leaked, create a new Vault root and a new share set, then verify the new recovery set before retiring the old one.

## 2. Canonical 56-byte frame

All multibyte values are byte strings; there are no host-endian integer fields.

| Byte range | Length | Field | Rule |
|---|---:|---|---|
| 0 | 1 | frame_revision | Must equal 0x02 |
| 1 | 1 | threshold_k | 2 <= k <= n |
| 2 | 1 | total_n | k <= n <= 255 |
| 3 | 1 | coordinate_x | 1 <= x <= n; unique within set |
| 4..35 | 32 | share_value | 32-byte Shamir share; secret |
| 36..51 | 16 | set_commitment | First 16 bytes of SHA-256 commitment described below |
| 52..55 | 4 | frame_checksum | First 4 bytes of SHA-256(frame[0..51]) |

The checksum detects accidental corruption only. It is not authentication and must not be used as a substitute for the share-set commitment.

## 3. Share-set commitment

Commitment preimage is the exact concatenation:
1. ASCII domain string NovaX/NXMS-V2/share-set-commitment followed by one NUL byte;
2. byte 0x02 (commitment format revision);
3. threshold k as one byte;
4. total n as one byte;
5. share length 32 encoded as unsigned big-endian u16;
6. the 32-byte Vault root;
7. for x from 1 through n, one coordinate byte x followed by that coordinate's 32-byte share value.

The commitment is the first 16 bytes of SHA-256(preimage). Comparison must be constant-time. Recovery must reject mismatched k/n, duplicate or out-of-range coordinates, mixed commitments, inconsistent supplied shares, insufficient shares, and any recomputed commitment mismatch. The commitment is a consistency check, not a substitute for secure storage or a MAC keyed by an independent secret.

## 4. Word encoding

- Dictionary size: exactly 2048 entries, indexed 0..2047.
- Each index is an unsigned 11-bit integer.
- Frame bits are read most-significant-bit first and packed into 41 consecutive 11-bit indices, most-significant bit first within each index.
- 56 bytes contain 448 bits. 41 words contain 451 bits. The final three least-significant bits of word index 40 MUST be zero.
- Phrase length is exactly 41 words. Reject unknown words, wrong word count, indices outside 0..2047, non-zero terminal padding, invalid frame header, invalid checksum, or invalid frame fields.
- Word normalization is exact lowercase ASCII. No trimming, case folding, Unicode normalization, transliteration, or fuzzy matching is permitted at the cryptographic boundary. UI may provide an explicit, deterministic input normalization layer only if it cannot map two distinct dictionary entries to the same token.

The currently checked-in candidate list must pass all dictionary invariants and its committed index KATs before this ID is considered release-approved: exactly 2048 unique entries, fixed seven-character shape, required pairwise confusion-distance test, and full index round-trip.

### 4.1 Non-secret dictionary descriptor

The 41-word payload does not contain enough spare bits to identify an arbitrary dictionary generation. Therefore every backup/display record MUST carry a separate, non-secret format descriptor immediately adjacent to the 41 words:

`NXMS2/novax-nxms2-en-2048-v3`

This descriptor is metadata, not an additional recovery secret and not one of the 41 mnemonic words. Native UI must display it with every share and include it in backup instructions. Recovery must require the exact descriptor or an explicit user selection of a supported legacy dictionary ID. It must never guess, silently fall back, or try multiple dictionaries and accept the first parse. A backup containing only 41 words without its descriptor requires the user to select the original dictionary version before decoding.

## 5. Share creation and recovery

- Generate a fresh 32-byte root using the operating-system CSPRNG. Any RNG failure aborts and wipes temporary buffers.
- Use Shamir GF(256) with the documented irreducible polynomial 0x11B and independently generated random coefficients for each root byte.
- Supported threshold: 2 <= k <= n <= 255.
- Each share phrase represents one coordinate from exactly one share set. Never combine phrases from different share sets.
- Recovery requires at least the original k shares from the same set. There is no password, HMAC capsule, cloud, administrator, device escrow, support override, or alternative recovery route.
- The recovered root is accepted only after all supplied shares are checked for polynomial consistency and the full canonical set commitment is recomputed and matched.
- No phrase, share, root, coefficient, derived private key, or recovery intermediate may be exported to JS/WDK, logs, analytics, crash reports, RPC/API, clipboard, or cloud storage.

## 6. Version retirement and migration

- New share creation uses only the currently active dictionary ID.
- Legacy dictionary IDs are immutable and decode-only after retirement, solely to recover their original share phrases.
- Never silently rewrite an old phrase using a new dictionary. Migration is an explicit user-authorized operation: recover the old Vault root using its original k-of-n shares, create a new root/share set under the active protocol, verify a fresh k-of-n recovery round-trip, and only then allow the user to retire old shares.
- If compromise of root/share material is suspected, do not merely re-encode the same shares. Generate a new root and share set.
- Record protocol revision and dictionary ID in public metadata only; do not record secret share material.

## 7. Release gates

This specification does not enable signing or release. Before acceptance, implementation must provide:
- independent known-answer vectors for frame bytes, all 41 indices, dictionary words, Shamir split/recovery, commitment, and five-chain addresses;
- Rust positive and negative tests, including malformed phrases and cross-set recovery;
- identical Android JNI and iOS Swift FFI behavior over the same Rust implementation;
- lifecycle, zeroization, background lock, process-death, and no-secret-leak tests;
- fail-closed behavior until all Vault and transaction acceptance gates pass.

No real-asset tests and no new mobile release packages before all acceptance gates pass.
