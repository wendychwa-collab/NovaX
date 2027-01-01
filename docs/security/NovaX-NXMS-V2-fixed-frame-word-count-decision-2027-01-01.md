# NXMS V2 fixed-frame word-count constraint

Date: 2027-01-01
Status: fixed-frame 41-word profile selected; product rule is now authoritative

## Fixed frame arithmetic

The current NXMS V2 Rust frame is exactly 56 bytes:

- 4-byte header: revision, threshold k, total n, share coordinate x
- 32-byte Shamir share value
- 16-byte full-share-set commitment
- 4-byte frame checksum (first four bytes of SHA-256 over the preceding 52 bytes)

The complete frame contains 56 × 8 = 448 bits. The dictionary uses 11-bit indices (2048 entries). Therefore:

- 40 words carry 440 bits and cannot encode the full frame.
- 41 words carry 451 bits; the final 3 bits are canonical zero padding.
- A complete fixed-frame share therefore requires exactly 41 words.

This is a protocol capacity constraint, not a UI preference. The current legacy JS NXMS-2 codec (8–30 words plus a 4-byte checksum) is a different format and must remain decode-only for legacy recovery. It must not be changed into the new fixed-frame encoder by changing a constant.

## Consequence for the previously stated 8–41 word range

A requirement that each complete share phrase may contain anywhere from 8 through 41 words is incompatible with the current 56-byte fixed frame and 11-bit dictionary indices. Values below 41 cannot carry the complete frame without a different encoding, different frame size, or splitting/fragmentation format.

No implementation may silently truncate the frame, omit commitment/checksum bytes, weaken the commitment, or pad a shorter phrase and claim it is equivalent.

## Product decision — fixed 41-word profile selected

The selected product profile is **exactly 41 words per complete share**. The 56-byte frame remains unchanged. The earlier 8–30-word legacy phrase format is decode-only and must never issue new shares. No variable-length 8–41-word profile is part of NXMS V2 fixed-frame issuance.

This decision resolves the word-count ambiguity only. It does not by itself enable production phrase issuance: the NXMS V2 dictionary, dictionary/version identifiers, canonical word-index mapping, cross-platform codec tests, and native Vault release gates must still pass before issuance is enabled.

Legacy NXMS decoders remain separate and read-only for recovery compatibility.

## Required tests after decision

- Independent known-answer vectors for every supported frame/version.
- Reject wrong word count, dictionary ID, frame revision, non-zero padding, invalid k/n/x and commitment mismatch.
- Round-trip exactly across Rust, Android and iOS using the same fixtures.
- Confirm legacy decode-only phrases remain recoverable without enabling legacy issuance.
