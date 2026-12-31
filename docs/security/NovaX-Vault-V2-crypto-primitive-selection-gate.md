# NovaX Vault V2 cryptographic primitive selection gate

Status: **NOT APPROVED FOR PRODUCTION / Vault remains disabled**.

## Required construction

- Generate a fresh 256-bit Vault root using the platform CSPRNG (Web Crypto / native OS CSPRNG).
- Never derive the Vault root from BIP-39, wallet seed, user password, device ID, or cloud state.
- Split the opaque root bytes with a reviewed Shamir implementation that accepts and returns Uint8Array.
- Encode each complete share with the frozen NXMS V2 dictionary. The NXMS codec is transport encoding only; it is not entropy and does not provide threshold security.
- Reconstruct only from original shares with the original share-set ID, original threshold, distinct indices, and matching version/dictionary metadata.
- Verify a cryptographic commitment to the reconstructed root before accepting it. This detects transcription/corruption but is not a substitute for share-set metadata or a verifiable secret-sharing protocol.
- Zeroize temporary byte arrays on all success and error paths where the runtime permits. JavaScript cannot promise complete erasure of garbage-collected copies.
- No BIP-39, HMAC capsule, password, identity manifest, cloud backup, or device key may substitute for original shares.

## Candidate investigation

The Privy `shamir-secret-sharing` package (0.0.4, Apache-2.0) is a relevant candidate: it operates on Uint8Array and its repository states that it was independently audited by Cure53 and Zellic. Cure53's 2023 report describes a high-severity threshold-degree defect and says the fix was verified. The report also documents limitations around JavaScript side channels and the need for application-level integrity verification of reconstructed output.

Before adopting any release, engineering must pin the exact package tarball/integrity hash, verify the release source contains the audited fix, verify the CSPRNG implementation and platform behavior, review current advisories and the complete audit scope, and run independent adversarial tests. An audit of an upstream commit is not automatically an audit of every later package release or of NovaX's integration.

## Why this gate exists

The previous WDK `splitMnemonic` / `combineMnemonic` path splits and restores ordinary BIP-39 phrases. It is categorically not a Vault implementation and must remain disabled. The legacy HMAC authentication-key capsule is also an alternate recovery credential and must not be used by Vault.

We will not substitute hand-written GF(256) arithmetic or a locally modified cryptographic library merely to accelerate delivery. If no candidate meets the release gate, the implementation stays disabled until a suitable primitive is selected and independently reviewed.

## Release gates

1. Exact dependency version and source integrity pinned.
2. Independent review confirms the audited fix is present in the selected artifact.
3. Threshold property tests cover arbitrary supported k-of-n profiles (2 <= k <= n <= 255), including every k-subset for bounded profiles.
4. Adversarial tests reject insufficient shares, mixed share sets, duplicate/out-of-range indices, altered thresholds, corrupted words/checksum, wrong dictionary versions, and corrupted reconstruction commitments.
5. Tests prove ordinary BIP-39 and all alternate credentials cannot create, unlock, attach, recreate, or restore any Vault.
6. Android and iOS cross-device restore drills pass using only original NXMS V2 shares.
7. Independent security review signs off the complete end-to-end implementation.

Until every gate passes, Vault remains disabled and no production or mainnet use is permitted.
