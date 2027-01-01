# NXMS V2 fixed-frame word-count constraint

Date: 2027-01-01
Status: engineering constraint documented; product rule reconciliation remains a release blocker

## Fixed frame arithmetic

The current NXMS V2 Rust frame is exactly 56 bytes:

- 4-byte header: revision, threshold k, total n, share coordinate x
- 32-byte Shamir share value
- 16-byte full-share-set commitment

The payload contains 56 × 8 = 448 bits. The dictionary uses 11-bit indices (2048 entries). Therefore:

- 40 words carry 440 bits and cannot encode the full frame.
- 41 words carry 451 bits; the final 3 bits are canonical zero padding.
- A complete fixed-frame share therefore requires exactly 41 words.

This is a protocol capacity constraint, not a UI preference. The current legacy JS NXMS-2 codec (8–30 words plus a 4-byte checksum) is a different format and must remain decode-only for legacy recovery. It must not be changed into the new fixed-frame encoder by changing a constant.

## Consequence for the previously stated 8–41 word range

A requirement that each complete share phrase may contain anywhere from 8 through 41 words is incompatible with the current 56-byte fixed frame and 11-bit dictionary indices. Values below 41 cannot carry the complete frame without a different encoding, different frame size, or splitting/fragmentation format.

No implementation may silently truncate the frame, omit commitment bytes, weaken the commitment, or pad a shorter phrase and claim it is equivalent.

## Safe options requiring an explicit product decision

1. **Fixed-frame profile:** exactly 41 words per share. This preserves the current Rust frame and simple one-share-per-page flow.
2. **Variable-length profile:** redesign the frame/encoding so each phrase can be 8–41 words, with a precisely specified minimum payload and share metadata. This will likely require a versioned protocol and additional frames for information that does not fit in one phrase.

Until the choice is explicit, the Rust codec remains a low-level 41-word fixed-frame codec only. No production NXMS V2 phrase issuance is enabled. Legacy NXMS decoders remain separate for recovery compatibility.

## Required tests after decision

- Independent known-answer vectors for every supported frame/version.
- Reject wrong word count, dictionary ID, frame revision, non-zero padding, invalid k/n/x and commitment mismatch.
- Round-trip exactly across Rust, Android and iOS using the same fixtures.
- Confirm legacy decode-only phrases remain recoverable without enabling legacy issuance.
