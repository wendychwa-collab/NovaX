# NXMS V2 self-contained share frame — bit budget and approval gate

Date: 2027-01-01
Status: **superseded historical proposal; use the approved 41-word baseline for current review**

## Supersession notice

The product owner has since approved a maximum of 41 words per share. The current review baseline is [NovaX NXMS V2 — 41-word self-contained share protocol baseline](NovaX-NXMS-V2-41-word-self-contained-protocol-baseline-2027-01-01.md). That newer baseline strengthens set binding by requiring a full share-set commitment rather than relying on a root-only commitment. This document is retained only as historical design context and must not be used as the current implementation specification.

## Objective

A single original share mnemonic must carry every public parameter needed to parse and validate that share. Restore must not depend on a database, device, cloud record, separately typed descriptor, or hidden metadata. The only recovery material remains at least the original k shares from the same original Shamir set.

The current implementation does not meet this objective: `nxms-2.js` requires `scheme/version/wordlistId/byteLength/wordCount` as a separate metadata object, and the Shamir restore boundary separately expects share-set identity, k, n, share index and a root commitment.

## Proposed fixed-size frame

The following is a candidate wire format. It is intentionally fixed-size so that word count and byte length are intrinsic rather than descriptor fields.

| Field | Bits | Meaning |
|---|---:|---|
| format magic + version | 8 | Fixed NXMS V2 discriminator; unknown values rejected |
| share coordinate x | 8 | Non-zero unique Shamir coordinate |
| threshold k | 8 | Original reconstruction threshold |
| total shares n | 8 | Original share count; require 2 <= k <= n <= 255 |
| share value | 256 | Exactly one 32-byte Shamir share |
| root commitment | 128 | First 128 bits of domain-separated SHA-256 over the reconstructed 32-byte root |
| frame checksum | 32 | First 32 bits of SHA-256 over all preceding frame bytes |
| **Total** | **448** | **56 bytes** |

Encoding uses 11-bit word indices from the immutable 2048-entry NXMS V2 wordlist:

- 448 / 11 = 40 remainder 8, therefore **41 words** are required.
- 41 words encode 451 bits; the final 3 padding bits must be zero.
- The phrase is exactly 41 words. Word count, byte length, wordlist identity and protocol version are determined by the fixed format, not by an external descriptor.
- A parser rejects unknown magic/version, invalid x/k/n, non-zero padding, wrong checksum, unknown words, wrong word count, duplicate coordinates, mismatched k/n, and inconsistent root commitments.
- A share set is bound by the 128-bit root commitment repeated in each share. On restore, all supplied shares must carry the same commitment and same k/n; after interpolation, the native engine recomputes the commitment and compares it in constant time.
- The root commitment is a public verifier, not a recovery secret. It must be domain-separated (for example, `NovaX/NXMS-V2/root-commitment`) and must never be treated as an authorization token.
- The 32-bit checksum detects transcription corruption only; it is not an authenticity mechanism. Authenticity/set consistency comes from the root commitment and successful native reconstruction.

## Security and protocol caveats

1. A 128-bit commitment gives a 128-bit generic collision/preimage target for the truncated digest. Security review must explicitly approve this tradeoff. If the review requires a 256-bit commitment, the phrase becomes longer.
2. The checksum is deliberately not counted as cryptographic authentication.
3. The root must be generated from an approved CSPRNG in native Rust. No phrase, password, device ID, or ordinary mnemonic may influence root generation.
4. The Shamir field, polynomial, coordinate rules, RNG use, interpolation, and test vectors must be independently specified and reviewed. This document does not approve an implementation or dependency.
5. The frame must be encoded/decoded only in the native Vault engine in production. JavaScript may display public progress state but must not receive share bytes or root material.
6. Human linguistic/phonetic review of all 2048 words remains a separate release gate. The current synthetic candidate list is not production approved.
7. Recovery must accept only the original share set and original threshold. No password, sidecar, cloud metadata, device state, admin path, or BIP39 fallback is allowed.

## Compatibility and migration

This proposal is not byte-compatible with the current descriptor-based NXMS V2 codec. Do not silently reinterpret existing phrases. Since no production Vault shares have been approved or issued, the safest route is to keep Vault creation/recovery disabled, finalize the protocol before any production share issuance, and assign a distinct format discriminator if the existing V2 framing has already been used in any test fixture.

## Acceptance vectors required before implementation

- Frame round-trip with fixed synthetic test-only root/share fixtures.
- Exact 41-word count and deterministic zero-padding.
- Every single-bit mutation in header, x, k, n, share, commitment and checksum rejected as appropriate.
- Unknown word, duplicate word/index, wrong normalization, wrong wordlist fingerprint and non-zero padding rejected.
- Mixed-set shares rejected before root session creation.
- Duplicate x-coordinate and inconsistent k/n rejected.
- k-of-n reconstruction succeeds for every supported k/n test profile; fewer than k shares fail.
- Reconstructed root commitment mismatch fails and leaves no session.
- Cross-language Rust/Kotlin/Swift known-answer vectors produce identical public phrase/index/frame bytes.
- No share bytes, root bytes, or mnemonic words appear in logs, analytics, crash reports, Worklet messages, RPC payloads or JS bridge return values.

## Decision required

The existing product requirement says each share phrase must be at most 30 words. The proposed self-contained frame requires 41 words with the current 256-bit share, 128-bit root commitment and 32-bit checksum. These constraints cannot all be met by this layout.

**Do not change the production cap or enable this format without explicit product approval.** The options are:
- approve a 41-word fixed phrase (recommended for the stated self-contained recovery requirement); or
- retain the 30-word cap and explicitly redesign/review the security parameters and recovery guarantees. Do not silently drop root binding, share entropy, threshold metadata or integrity checks to fit.

Until the decision and independent protocol review are complete, `nx_core_is_available()` remains 0 and Vault creation, restore and signing remain fail-closed.
