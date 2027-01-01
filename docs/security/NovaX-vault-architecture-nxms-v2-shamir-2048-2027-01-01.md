# NovaX Vault-only architecture and NXMS V2 2048-word Shamir design

Date: 2027-01-01
Branch: `feat/nxms-1-vault-mnemonic`

## Product boundary
NovaX is a Vault-only self-custody wallet. No ordinary BIP-39 wallet creation, import, restore, seed storage, derivation or signing is in product scope. Vault recovery is exclusively the original NXMS V2 Shamir k-of-n share set. No password, HMAC capsule, cloud copy, device identity, ordinary mnemonic or administrator override can recover a Vault.

## Required 2048-word dictionary
The protocol dictionary must be a NovaX-owned, versioned, immutable 2048-entry list, not the BIP-39 list and not an alias of NXMS-1. The current source `nxms-1-wordlist.js` contains 2048 unique synthetic seven-character CVCVCVC tokens, but its own header says linguistic review is outstanding; NXMS-2 currently imports this NXMS-1 file. Therefore it is a candidate dictionary, not yet a production-approved dictionary.

Before freezing a production NXMS V2 wordlist:
- independently review all 2048 entries for uniqueness after normalization, spelling collisions, visual/phonetic confusion, transcription ambiguity, accidental real-word associations and undesirable meanings across target languages;
- measure nearest-neighbour edit distance and phonetic similarity; reject confusable pairs, not merely exact duplicates;
- keep a fixed index order, publish wordlist ID and SHA-256 fingerprint, and never reorder an existing version;
- add automated tests for exactly 2048 entries, unique normalized tokens, allowed character set, length policy, stable fingerprint and representative ambiguity checks;
- a dictionary change creates a new wordlist ID/version; never silently replace an existing list.

## Shamir and share encoding
- Secret: independently generated 256-bit Vault root, never derived from BIP-39, device identifiers or passwords.
- Scheme: reviewed, native Rust Shamir implementation over a precisely specified finite field; document field polynomial, share coordinate convention, byte layout, randomness and test vectors. The current JS `shamir-secret-sharing@0.0.4` is not approved as production Vault cryptography and must not be a fallback.
- Policy: support general `2 <= k <= n <= 255`, subject to approved implementation limits and exhaustive/bounded tests. Each restore uses at least the original k shares from one original set, with unique coordinates and unchanged threshold.
- Each share is encoded as NovaX words (11-bit indices). Current implementation encodes 33 bytes (32-byte share plus x coordinate) + 4-byte truncated SHA-256 checksum, which yields 27 words. Current 8–30 word bounds therefore fit this particular payload, not arbitrary future metadata.
- Current NXMS-2 codec requires an out-of-band descriptor (scheme/version, wordlist ID, byteLength, wordCount); Shamir restore additionally requires shareSetId, k, n, shareIndex and root commitment. The phrase by itself is not currently sufficient to restore. This must be resolved explicitly before product acceptance.

## Critical recovery-format decision
The product requirement is “original share mnemonics only” and must not silently become “mnemonic plus an undisclosed database/sidecar.” Choose and formally specify one of:
1. Embed all mandatory recovery metadata in each 8–30 word share phrase with a rigorously budgeted bit layout; prove that 256-bit share entropy, coordinate, original threshold, share-set binding and transcription integrity fit without weakening security; or
2. Treat a printed public descriptor as part of each share backup artifact (not a recovery secret), display/export it together with that share, and make the UI clearly say the complete share backup consists of the phrase plus descriptor. Do not rely on cloud/device storage for this descriptor.

Do not claim “phrase alone restores” unless option 1 is implemented and tested. Do not lower root entropy, integrity, or share-set binding merely to fit 30 words.

## Vault architecture layers
1. Vault lifecycle: create, back up each share separately, verify backup, lock, restore from original k-of-n shares, dispose.
2. NXMS V2 codec: canonical word normalization, immutable 2048-word list, bit packing, versioning and corruption detection.
3. Shamir engine: native Rust only, CSPRNG coefficients, constant-time/side-channel review appropriate to platform, zeroization, robust input validation and independent test vectors.
4. Root and derivation: independent 256-bit root; domain-separated five-chain derivation for Ethereum, BNB, TRON, Bitcoin and Solana; no key export.
5. Signer boundary: per-chain signing adapters remain inside native protected boundary; WDK handles public chain data and unsigned transaction construction only.
6. Native bridge: one Rust implementation; Kotlin and Swift pass opaque session handles/public transaction data and invoke the same ABI. No JS crypto fallback.
7. Storage: local protected storage only for non-recovery state and opaque handles; no share phrase/root/private key in cloud, RPC, analytics, crash reports or logs.
8. Shield: advisory risk explanation; only invalid authorization/integrity may prevent signing, never generic risk advice.
9. Release gate: `isAvailable=false` until reviewed Rust core, NXMS/Shamir tests, five-chain KAT, Android and iOS bridge tests, memory/egress tests and recovery address equality all pass.

## Five-chain acceptance
One versioned public JSON KAT corpus must be consumed by Rust unit/integration tests and both native bridge test suites. Include known-answer derivation, public key, address, transaction digest/signature and signature verification for ETH, BNB, TRON, BTC and SOL; test network/serialization edge cases and negative vectors. Verify the Android and iOS apps load the same Rust source version/build identity and produce byte-identical public outputs. Testnet transfer checks precede any real assets.

## UI / backup safety
- Show one share per page; never display all shares together.
- Default mask; reveal only by explicit action; remask on navigation, background, idle and capture where platform controls permit.
- Require independent backup confirmation for every share; never assume one confirmation covers all.
- After backup completion, disable phrase/key export and do not provide mnemonic reveal as an everyday signing method.
- Daily signing occurs in native Vault session; no phrase/private-key export.
- Recovery must verify all five derived public addresses against the original Vault record before enabling signing.

## Current source findings
- `nxms-2.js` imports `NXMS_1_WORDLIST` from `nxms-1-wordlist.js`; wordlist header states linguistic review is outstanding.
- `nxms-2.js` uses 4-byte SHA-256 checksum and needs byteLength/wordCount descriptor metadata.
- `vault-shamir-v2.js` imports JavaScript `shamir-secret-sharing`; current dependency is explicitly not approved for production.
- `vault-shamir-v2.js` stores threshold, totalShares, shareIndex, shareSetId and rootCommitment in a separate descriptor object.
- `vault-root-v2.js` correctly describes an independent 32-byte root and forbids root export, but current implementation is JavaScript and is not the final native security boundary.
- `vault-runtime.js` remains release-disabled and signer operations are not implemented.
- Current native Rust core is an ABI scaffold; key generation, restore, derive and signing remain NotImplemented.
- Existing native fixture contains synthetic HKDF outputs only; it is not a five-chain address/signature KAT corpus.

## Acceptance checklist
- [ ] Production-approved NovaX-only 2048-word dictionary, independent linguistic/confusability review and frozen fingerprint.
- [ ] Explicit phrase-alone vs phrase-plus-public-descriptor recovery decision and format specification.
- [ ] Native Rust Shamir implementation independently reviewed; no JS fallback.
- [ ] NXMS V2 codec property/fuzz/negative tests and cross-language vectors.
- [ ] Vault root lifecycle and five-chain derivation/signing in Rust.
- [ ] Rust/Kotlin/Swift consume the same versioned KAT corpus.
- [ ] Android and iOS prove same Rust engine identity and pass identical vectors.
- [ ] Negative tests prove BIP-39 cannot create, unlock, attach to or recover Vault.
- [ ] Storage/egress/memory tests pass; Vault remains fail-closed until all gates pass.
