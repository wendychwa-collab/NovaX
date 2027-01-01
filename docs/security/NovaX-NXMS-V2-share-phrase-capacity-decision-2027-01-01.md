# NovaX NXMS V2 share phrase capacity decision

Date: 2027-01-01
Status: **product-owner decision resolved — 41-word self-contained format approved; protocol review remains pending**

## Current implementation facts

- The V2 Shamir adapter currently expects one 33-byte share: 32 bytes of share material plus the non-zero Shamir x-coordinate.
- The current phrase codec appends a 4-byte truncated SHA-256 checksum.
- The resulting 37-byte payload needs ceil(37 * 8 / 11) = 27 words from a 2048-entry dictionary.
- The 30-word cap carries at most 330 encoded bits before padding. A 33-byte share consumes 264 bits, leaving only 66 bits for every other item: threshold, total-share count, share-set binding, versioning and corruption/authenticity checks.
- Current code keeps share-set ID, k, n and a 128-bit full share-set commitment in an out-of-band public descriptor. Consequently, the phrase alone is not currently sufficient to restore a Vault.

## Why this cannot be silently "fixed" by truncating metadata

A 256-bit Shamir share must not be weakened to make a phrase shorter. The x-coordinate also has to be represented. A robust self-contained phrase needs enough independent information to identify the original set and threshold and to detect corrupted or mixed shares. A 66-bit residual budget cannot hold a strong 128-bit integrity commitment plus the required public metadata.

Reducing the full share-set commitment to a short checksum, shrinking the root/share entropy, or using a short share-set identifier would weaken recovery integrity and can cause ambiguous or unsafe restoration. None of those changes is approved.

## Product-owner decision (2027-01-01)

The product owner explicitly approved a maximum of 41 words per original Shamir share and selected the self-contained phrase format. The 30-word cap is superseded for NovaX NXMS V2. The approved design baseline is [NovaX NXMS V2 — 41-word self-contained share protocol baseline](NovaX-NXMS-V2-41-word-self-contained-protocol-baseline-2027-01-01.md).

This resolves the product decision only. The 56-byte frame, 128-bit full share-set commitment, exact Shamir construction, wordlist and encoding rules still require independent cryptographic review before implementation or production use.

## Historical options (decision now resolved)

1. **Keep the 8–30 word limit and store a public descriptor alongside each phrase.** The descriptor is not secret and can be printed as text/QR with the phrase, but recovery then requires both. This does not meet a strict interpretation of "phrase alone".
2. **Raise the maximum phrase length** enough to encode the share and authenticated metadata in the phrase itself. Exact length must be computed from the selected descriptor and integrity format, then independently reviewed.
3. **Redesign the share format** only if a cryptographic review demonstrates that all security properties remain intact within 30 words. No such construction is currently established.

Until a decision is made, keep the current descriptor-based implementation explicitly marked as a prototype, do not claim phrase-only recovery, and keep Vault creation/recovery disabled.

## Acceptance tests

- Round-trip phrase and descriptor independently and together.
- Reject missing, altered, mixed-set and wrong-threshold descriptors.
- Reject insufficient shares, duplicate x-coordinates and invalid checksum.
- Demonstrate the full bit budget and collision/security analysis for the chosen format.
- Confirm that no descriptor or phrase is uploaded to cloud, RPC, analytics, crash reports or logs.
