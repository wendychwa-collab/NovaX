# NovaX NXMS V2 — 41-word self-contained share protocol baseline

Date: 2027-01-01
Product-owner decision: **APPROVED — maximum 41 words per original Shamir share**
Protocol status: **frozen design baseline pending independent cryptographic review; not production-approved**
Implementation status: **not implemented; Vault remains fail-closed**

## 1. Normative product requirements

1. NovaX is Vault-only. NXMS V2 is the only Vault share mnemonic format.
2. Each original Shamir share is represented by one self-contained phrase of exactly 41 words (therefore within the approved maximum of 41).
3. A phrase contains all public parameters required to parse and validate that share. No sidecar descriptor, database, device, cloud record, account password, HMAC capsule, administrator or BIP39 recovery path may be required.
4. Recovery requires at least the original k shares from the same original Shamir set, using the original threshold k. No alternate recovery route is allowed.
5. The Shamir share value remains 256 bits. Do not truncate or compress the secret share material.
6. Root, share material, and phrase generation happen only in the reviewed native Rust security boundary. No secret bytes or words cross into JavaScript, WDK, RPC, analytics, crash reports or logs.
7. This document freezes the proposed wire-format baseline only. It does not approve any cryptographic implementation, dependency, wordlist, or production release.

## 2. Fixed 56-byte frame

All multi-byte fields are encoded in network byte order. The frame is exactly 56 bytes (448 bits).

| Byte offset | Length | Field | Required interpretation |
|---:|---:|---|---|
| 0 | 1 | magic_version | Fixed discriminator for this exact NXMS V2 frame revision; all other values rejected |
| 1 | 1 | x | Shamir coordinate; 1..255 |
| 2 | 1 | k | Original threshold; 2..n |
| 3 | 1 | n | Original total shares; k..255 |
| 4..35 | 32 | share_value | Exactly 256 bits of Shamir share material |
| 36..51 | 16 | share_set_commitment | First 128 bits of SHA-256 over the domain-separated root, k/n and complete canonical Shamir share set |
| 52..55 | 4 | frame_checksum | First 32 bits of SHA-256 over bytes 0..51 |

The frame discriminator byte value is reserved until the independent reviewer approves the final domain/version allocation. Do not guess or ship a magic byte based solely on this document.

### Full share-set commitment

A commitment over the root alone is insufficient to distinguish two independent Shamir split ceremonies that happen to use the same root and k/n parameters. The 128-bit field is therefore a **full share-set commitment**, not a root-only commitment.

After splitting, the native implementation evaluates the complete canonical Shamir polynomial at every coordinate x=1..n and computes a domain-separated digest over the root, k, n and the ordered complete share set. Illustrative construction (exact byte encoding remains a review gate):

`SHA256("NovaX/NXMS-V2/share-set-commitment" || 0x00 || k || n || root || (x=1 || y1) || ... || (x=n || yn))[0..16]`

The exact byte string, coordinate assignment, share ordering, field encoding, truncation convention and constant-time comparison must be independently reviewed before code is enabled. The initial canonical profile assigns x coordinates 1..n; any alternative mapping requires a new reviewed protocol revision.

All shares from the same split ceremony carry the same commitment, k and n. During recovery:
- reject any phrase with invalid checksum, x, k, n, format discriminator, or padding;
- reject duplicate x values;
- reject shares with differing k, n or share-set commitments;
- require at least k distinct shares;
- reconstruct the polynomial and root only in native memory;
- verify every supplied share lies on the reconstructed polynomial;
- evaluate the reconstructed polynomial at all canonical coordinates 1..n and recompute the full share-set commitment;
- compare in constant time and create no session or release no derived key if verification fails.

This binds the original split polynomial as well as the reconstructed root, so shares from a different split ceremony cannot be mixed merely because the root and k/n happen to match. The commitment is public integrity/set-binding data, not a secret, authentication credential or authorization token. The 32-bit checksum detects accidental transcription errors only and is not a cryptographic authenticity mechanism.

## 3. Word encoding

- The frozen NXMS V2 dictionary has 2,048 entries; each entry maps to one stable 11-bit index.
- Encode the 448 frame bits in the specified bit order into 41 consecutive 11-bit indices.
- 41 indices provide 451 bits. The final 3 padding bits MUST be zero.
- The parser rejects any non-zero padding bit, unknown word, duplicate/ambiguous normalized word, wrong count, or wrong dictionary fingerprint.
- The phrase is exactly 41 words; the format revision, byte length, word count and wordlist identifier are intrinsic to this fixed format and must not be supplied from external metadata.
- Word normalization, Unicode normalization, case handling, whitespace, punctuation and language rules must be frozen in a separate codec appendix and covered by cross-platform vectors.

## 4. Threshold and coordinate bounds

For the initial format:
- 2 <= k <= n <= 255;
- 1 <= x <= 255;
- x values must be unique within one set;
- each phrase encodes its own x, k and n;
- recovery accepts exactly one coherent set identity, represented by the same full share-set commitment plus identical k and n.

The maximum mathematical bounds are not a promise that every n/k combination will be exposed in the product UI. The supported product profiles and Shamir field implementation require separate cryptographic review and explicit tests.

## 5. Security decisions still requiring independent approval

The following are open review gates, not silently approved facts:

1. Whether a 128-bit truncated SHA-256 full share-set commitment is sufficient for the product's threat model; reviewer must analyze collision/preimage properties, maliciously mixed shares, and chosen-share scenarios.
2. The exact Shamir finite field, polynomial evaluation, coefficient distribution, CSPRNG requirements, coordinate handling and interpolation algorithm.
3. Whether a single-byte magic/version and the specified checksum framing provide adequate downgrade and format-confusion resistance.
4. Exact wordlist source, 2,048-word uniqueness, phonetic/linguistic/handwriting confusion, accessibility and checksum/fingerprint.
5. Exact domain-separation bytes, bit ordering, endianness and checksum conventions.
6. Parser resource bounds, malformed input behavior, constant-time commitment comparison and zeroization on every failure path.
7. Independent implementation and test vectors from an oracle not derived solely from NovaX implementation code.

The reviewer must be independent of the implementation author and record report URL or signed review artifact, reviewed commit, test evidence, findings, remediations and approval decision. Until that exists, this is a design baseline only.

## 6. Required KAT and negative-test coverage

Use public synthetic test-only inputs. Never place production shares or user secrets in fixtures.

Positive:
- exact 56-byte frame and 41-word phrase round trip;
- deterministic 3-bit zero padding;
- multiple k-of-n profiles;
- successful reconstruction from every tested subset of at least k shares;
- same full share-set commitment and identical k/n across a share set;
- Rust, Kotlin and Swift consume identical fixture bytes and produce identical public frame/word indices.

Negative:
- each invalid header/version, x=0, k<2, k>n, n=0;
- duplicate x, fewer than k shares, mixed commitments, mixed k/n; additionally reject mixed split-ceremony shares even when the underlying root and k/n are equal;
- one-bit corruption in share, commitment, header or checksum;
- non-zero final padding bit;
- unknown word, normalization ambiguity, wrong wordlist fingerprint, 40/42 words;
- wrong reconstructed full share-set commitment;
- malformed length, oversized input and buffer errors;
- no session creation after any failure;
- no secret bytes/words in logs, analytics, crash reports, RPC, Worklet or JS bridge.

Expected outputs must come from published normative specifications or independently reviewed reference implementations. NovaX code under test must not be the sole source of expected values.

## 7. Implementation and release gates

1. Independent protocol review approves or returns this exact baseline.
2. Exact Rust dependency versions and their source/release/audit/platform evidence are approved; no unreviewed crate is added to Cargo.lock.
3. Rust implements the frame codec, native CSPRNG, Shamir, root lifecycle, session lifecycle and zeroization behind tests.
4. Independently sourced KATs pass on Rust host targets.
5. The same Rust core is cross-compiled and linked into Android JNI and iOS static framework/XCFramework; Kotlin instrumentation and Swift XCTest run the same fixtures.
6. Five-chain derivation and transaction signing KATs pass independently.
7. Zero-leak, lifecycle, negative and recovery-isolation audits pass.
8. Only after all gates pass may native availability change from false. Testnet-only acceptance follows; no real assets or mainnet signing before explicit later approval.

## 8. Explicit current status

- 41-word maximum: **product owner approved**.
- Fixed 56-byte / 41-word frame: **design baseline frozen for independent review**.
- Independent protocol approval: **pending**.
- Rust crypto dependencies: **not approved**.
- Rust Shamir / Root / Session / five-chain signing: **not implemented**.
- Android JNI / iOS Rust linking: **not implemented**.
- Cross-platform KAT: **not passed**.
- Vault availability: **false; must remain fail-closed**.
