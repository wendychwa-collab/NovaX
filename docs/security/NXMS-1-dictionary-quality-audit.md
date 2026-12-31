# NXMS-1 Dictionary Quality Audit

Status: **AUTOMATED SCREEN PASS / LINGUISTIC REVIEW PENDING / NOT PRODUCTION-APPROVED**

## Replacement asset

- Asset: `packages/wallet-core/src/nxms-1-wordlist.js`
- Dictionary ID: `novax-nxms1-en-2048-v2`
- Entries: 2,048
- Token form: seven lowercase ASCII characters, synthetic CVCVCVC pattern.
- Character set: `a c e f g h j k m n r t u v w x z` (17 letters; excludes visually confusable letters `b d i l o p q s y`).
- Exact duplicate count: 0.
- Minimum pairwise Levenshtein distance: 3 (checked across all 2,096,128 unordered pairs).
- Minimum character substitutions: at least 3, implied by the Levenshtein threshold.
- Each token has at least five distinct characters.

## What this improves

The previous six-character onset/nucleus/coda construction had one-character-neighbor pairs and highly repetitive subword patterns. V2 uses a different seven-character synthetic pattern, excludes a set of commonly confused glyphs, and rejects any candidate within edit distance 2 of an accepted token.

## Limits — do not overclaim

- A spelling-distance filter does not prove phonetic dissimilarity in every language or dialect.
- A generated synthetic token can still resemble a name, slang term, or meaningful sound in some language.
- No algorithm can guarantee that words have no associations for all users and cultures.
- Native-speaker review, read-aloud testing, screen-reader testing, and human visual-confusability review remain required.
- The dictionary is not production-approved until those reviews and compatibility tests pass.

## Protocol and migration rules

- The dictionary ID is versioned as `novax-nxms1-en-2048-v2`; its ordering is immutable.
- Never silently replace or reorder a dictionary used by an existing Vault backup.
- Existing v1 backups must continue to decode using the exact v1 dictionary. V2 is for newly created backups only after release approval.
- The wordlist is an encoding vocabulary, not an entropy source. Secret entropy must come from the cryptographic random generator and the unchanged WDK Shamir implementation.
- Do not expose a generated candidate dictionary as proof that the full Vault recovery system is production-ready.
