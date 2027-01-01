# NovaX NXMS V2 — full share-set commitment canonical encoding proposal

Date: 2027-01-01
Status: **precise review proposal; NOT independently approved and NOT production normative**

This document removes ambiguity from the previous illustrative commitment expression. It proposes one byte-exact encoding for independent review. It does not choose or validate the Shamir finite field, polynomial implementation, RNG, or wordlist.

## 1. Commitment construction

Algorithm: SHA-256.
Stored commitment: the first 16 bytes (leftmost 128 bits) of the 32-byte SHA-256 digest.
Comparison: constant-time byte comparison.
This commitment is public set-binding/integrity metadata, not a MAC, signature, password verifier, or proof of authenticity.

Define the exact byte string:

| Field | Bytes | Encoding |
|---|---:|---|
| domain | 34 | ASCII bytes of `NovaX/NXMS-V2/share-set-commitment` followed by one 0x00 byte |
| frame revision | 1 | unsigned byte 0x02 |
| threshold k | 1 | unsigned byte, 2..n |
| total shares n | 1 | unsigned byte, k..255 |
| root length | 2 | unsigned 16-bit big-endian, MUST equal 32 (0x00 0x20) |
| root | 32 | exactly 32 root bytes |
| share records | 33*n | ordered records for x=1,2,...,n; each record is x as one unsigned byte followed by exactly 32 share bytes |

There are no separators, padding, terminators, optional fields, JSON encoding, Unicode strings, or variable-width integers beyond the fields above.

Pseudocode:

```text
preimage =
  ASCII("NovaX/NXMS-V2/share-set-commitment") || 0x00 ||
  0x02 || u8(k) || u8(n) ||
  0x00 || 0x20 || root[32] ||
  for x in 1..=n:
    u8(x) || share[x][32]

digest = SHA256(preimage)
commitment = digest[0..16]
```

The implementation MUST reject k<2, n<k, n>255, a root length other than 32, missing coordinates, duplicate coordinates, non-canonical coordinate order, and any share record whose length is not exactly 32 bytes. Coordinates are exactly 1..n. A future encoding change requires a new frame revision and dictionary/protocol compatibility plan.

## 2. Recovery and mixed-ceremony verification

Given m>=k supplied shares:
1. Parse and validate each 41-word frame, checksum, revision, x/k/n and 16-byte commitment.
2. Require identical k, n and commitment across all supplied frames; reject duplicate x.
3. Reconstruct the degree-(k-1) polynomial and 32-byte root using the independently approved Shamir profile.
4. Verify each supplied (x,y) against the reconstructed polynomial.
5. Evaluate the polynomial at every canonical x=1..n, obtaining exactly n 32-byte share values.
6. Re-encode the preimage above and recompute SHA-256.
7. Constant-time compare the first 16 digest bytes with the commitment carried by the supplied shares.
8. Only after every check succeeds may the implementation create an opaque Vault session. On any failure, wipe temporary root, polynomial, and share buffers and create no session.

For two independent ceremonies using the same root and k/n but different random polynomials, the full ordered share set differs except with negligible collision probability; the commitment therefore distinguishes the ceremonies. This is a design argument, not a substitute for adversarial tests or cryptographic review.

## 3. Security limitations

- 128-bit truncation is a set identifier/binding with 128-bit collision resistance target; reviewer must assess suitability and domain separation.
- SHA-256 commitment is unkeyed. It detects inconsistent share sets but does not authenticate a maliciously substituted entire set.
- The 32-bit frame checksum only detects common transcription errors.
- Correctness depends critically on the Shamir field, polynomial coefficient generation, interpolation, fixed-length byte semantics, RNG and side-channel properties. These remain separate review gates.
- The commitment does not make a weak or biased RNG safe.

## 4. Required independent review

Reviewer must independently implement the exact byte encoding and verify:
- at least two distinct split ceremonies for the same root/k/n produce different commitments;
- all k-subsets from one ceremony recover the same root and commitment;
- any cross-ceremony mixture is rejected, including same-root/same-k/n mixtures;
- duplicate, missing, reordered, malformed and mutated shares fail closed;
- all supplied extra shares are checked against the reconstructed polynomial;
- constant-time comparison and zeroization boundaries are acceptable.

No production code may adopt this proposal until an independent reviewer signs off on the exact byte layout and Shamir profile.
