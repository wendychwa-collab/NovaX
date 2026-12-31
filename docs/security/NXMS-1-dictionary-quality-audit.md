# NXMS-1 Dictionary Quality Audit

Status: FAIL — the current fixed 2,048-entry list is unique, but it does not meet the requested non-similarity standard and is not production-approved.

## Current asset checked

- Asset: `packages/wallet-core/src/nxms-1-wordlist.js`
- Dictionary ID: `novax-nxms1-en-2048-v1`
- Entries: 2,048
- Exact duplicate count: 0
- Token format: six lowercase ASCII letters, generated from fixed onset/nucleus/coda tables.

## Repeated checks

The current formula guarantees 2,048 distinct strings, but the list has a minimum pairwise Hamming distance of **1**. Examples include:

- `braand` / `braant`
- `braant` / `braank`
- `braamp` / `braemp`
- `braank` / `braark`

These pairs differ by only one character and are therefore too easy to confuse when reading, copying, hearing, or transcribing. The current structure also repeats the same short onset, vowel and ending patterns across the entire list.

## Conclusion

- Exact uniqueness: PASS.
- Minimum spelling-distance requirement: FAIL.
- Phonetic similarity audit: NOT COMPLETED.
- Visual-confusability audit: NOT COMPLETED.
- Semantic/associative audit by native speakers: NOT COMPLETED.
- Accessibility and screen-reader pronunciation audit: NOT COMPLETED.

Do not ship the current list as a final secure mnemonic dictionary merely because it has 2,048 unique entries or a stable checksum. A replacement must be versioned under a new dictionary ID, reviewed against spelling/phonetic/visual/semantic confusion criteria, and accompanied by compatibility and recovery migration rules. Never silently reorder or replace a dictionary already used to create user backups.

## Candidate generation direction

Generate a larger candidate pool of synthetic, non-semantic tokens; apply automated duplicate, edit-distance, phonetic and visual-confusion filters; then perform human linguistic review. "No associations" cannot be proven by an algorithm alone across languages and dialects.
