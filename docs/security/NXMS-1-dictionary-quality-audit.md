# NXMS-1 Dictionary Quality Audit

Status: **AUTOMATED SCREEN PASS / LINGUISTIC REVIEW PENDING / NOT PRODUCTION-APPROVED**

## Replacement asset

- Asset: `packages/wallet-core/src/nxms-1-wordlist.js`
- Dictionary ID: `novax-nxms1-en-2048-v2`
- Entries: 2,048
- Token form: seven lowercase ASCII characters, synthetic CVCVCVC pattern.
- Character set: `a c e f g h j k m n r t u v w x z` (17 letters; excludes visually confusable letters `b d i l o p q s y`).
- Exact duplicate count: 0.
- Minimum pairwise Levenshtein distance: 3 across all 2,096,128 unordered pairs.
- Every token contains at least five distinct characters.
- SHA-256 of the ordered newline-terminated list: `8e85da62a38e85585b0b5e674036709f90c7db788243686d7ed8a074c54eb954`.

## What this improves

The previous six-character onset/nucleus/coda construction had one-character-neighbor pairs and highly repetitive subword patterns. V2 uses a different seven-character synthetic pattern, excludes a set of commonly confused glyphs, and rejects any candidate within edit distance 2 of an accepted token.

## Limits — do not overclaim

- The edit-distance result is a spelling-distance screen, not proof of phonetic dissimilarity.
- Tokens can still sound alike in some languages or dialects.
- A generated synthetic token can still resemble a name, slang term, or meaningful sound in some language.
- No algorithm can guarantee that words have no associations for all users and cultures.
- Native-speaker review, read-aloud testing, screen-reader testing, and human visual-confusability review remain required.
- The dictionary is not production-approved until those reviews and compatibility tests pass.

## Protocol and migration rules

- The dictionary ID is versioned as `novax-nxms1-en-2048-v2`; its ordering is immutable.
- Never silently replace or reorder a dictionary used to create an existing Vault backup.
- The current NXMS default decoder now uses v2. A version-aware v1 compatibility decoder/migration path must be implemented and tested before any v1 backup is treated as recoverable on this branch. Vault remains disabled and no production Vault rollout is approved.
- V2 must be used only for newly created backups after release approval.
- The wordlist is an encoding vocabulary, not an entropy source. Secret entropy must come from the cryptographic random generator and the unchanged WDK Shamir implementation.
- Do not expose a generated candidate dictionary as proof that the full Vault recovery system is production-ready.
