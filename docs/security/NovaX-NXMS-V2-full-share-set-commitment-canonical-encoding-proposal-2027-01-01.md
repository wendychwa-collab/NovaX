# NovaX NXMS V2 — full share-set commitment canonical encoding proposal

Date: 2027-01-01
Status: **internal engineering proposal; pending NovaX internal design review and adversarial test acceptance; NOT production normative**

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

## 2. Canonical 56-byte share frame and 41-word packing

The fixed frame is exactly 56 bytes, encoded as 41 big-endian 11-bit dictionary indices (448 payload bits plus three terminal zero-padding bits):

| Offset | Length | Field | Encoding |
|---:|---:|---|---|
| 0 | 1 | frame revision | `0x02` |
| 1 | 1 | threshold k | unsigned byte, 2..n |
| 2 | 1 | total shares n | unsigned byte, k..255 |
| 3 | 1 | share coordinate x | unsigned byte, 1..n |
| 4 | 32 | share value | exactly 32 bytes |
| 36 | 16 | full share-set commitment | first 16 bytes of the SHA-256 digest defined above |

No standalone checksum is included in this 56-byte frame. A share is not accepted as a restored Vault merely because it parses. Recovery must reconstruct the root, verify all supplied shares against the same polynomial, regenerate all canonical shares, and verify the full share-set commitment before session creation. The three terminal padding bits MUST be zero. The 2048-entry dictionary maps each 11-bit index to a word; dictionary ID and fingerprint are separate public version metadata and are not secret entropy.

The Rust implementation added in `native/novax-crypto-core/src/nxms_frame.rs` currently implements only this fixed-size byte/index packing and header validation. It does NOT implement Shamir, commitment hashing, dictionary lookup, recovery or sessions.

## 3. Recovery and mixed-ceremony verification

Given m>=k supplied shares:
1. Decode exactly 41 words using the explicitly selected dictionary version; reject unknown dictionary IDs, malformed indices, non-zero terminal padding, invalid revision, x/k/n and malformed commitment metadata.
2. Require identical k, n and commitment across all supplied frames; reject duplicate x.
3. Reconstruct the degree-(k-1) polynomial and 32-byte root using the independently approved Shamir profile.
4. Verify each supplied (x,y) against the reconstructed polynomial.
5. Evaluate the polynomial at every canonical x=1..n, obtaining exactly n 32-byte share values.
6. Re-encode the preimage above and recompute SHA-256.
7. Constant-time compare the first 16 digest bytes with the commitment carried by the supplied shares.
8. Only after every check succeeds may the implementation create an opaque Vault session. On any failure, wipe temporary root, polynomial, and share buffers and create no session.

For two independent ceremonies using the same root and k/n but different random polynomials, the full ordered share set differs except with negligible collision probability; the commitment therefore distinguishes the ceremonies. This is a design argument, not a substitute for adversarial tests or cryptographic review.

## 4. Security limitations

- 128-bit truncation is a set identifier/binding with 128-bit collision resistance target; reviewer must assess suitability and domain separation.
- SHA-256 commitment is unkeyed. It detects inconsistent share sets but does not authenticate a maliciously substituted entire set.
- The 32-bit frame checksum only detects common transcription errors.
- Correctness depends critically on the Shamir field, polynomial coefficient generation, interpolation, fixed-length byte semantics, RNG and side-channel properties. These remain separate review gates.
- The commitment does not make a weak or biased RNG safe.

## 5. Required internal review and acceptance

Reviewer must independently implement the exact byte encoding and verify:
- at least two distinct split ceremonies for the same root/k/n produce different commitments;
- all k-subsets from one ceremony recover the same root and commitment;
- any cross-ceremony mixture is rejected, including same-root/same-k/n mixtures;
- duplicate, missing, reordered, malformed and mutated shares fail closed;
- all supplied extra shares are checked against the reconstructed polynomial;
- constant-time comparison and zeroization boundaries are acceptable.

No production secret operation may adopt this proposal until the internal security owner freezes the exact byte layout and Shamir profile, two independently written implementations agree on the commitment preimage, adversarial mixed-ceremony tests pass, and Android/iOS KATs match. Internal review is not an external audit and must be recorded with reviewer identities, source commit, test logs and unresolved findings.


## Internal implementation progress

The Rust core now contains:
- `src/nxms_frame.rs`: 56-byte frame validation and 41 x 11-bit index packing, with 3 zero padding bits.
- `src/shamir.rs`: GF(256) byte-wise Shamir split/recovery using polynomial 0x11b, OS random root/coefficient generation, full-set SHA-256 commitment, duplicate-coordinate checks, all-supplied-share polynomial consistency checks, constant-time commitment comparisons and zeroization of temporary secret buffers.

The Shamir module is internal Rust code and is not yet exposed through the FFI/session API. Its unit tests are committed but have not yet been confirmed green by the current CI run. The profile is an internal engineering choice pending source-level review, test-vector validation and mobile target builds; do not treat it as production approved.
