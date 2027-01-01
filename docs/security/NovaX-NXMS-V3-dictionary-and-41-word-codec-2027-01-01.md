# NovaX NXMS V3 dictionary and 41-word codec

Date: 2027-01-01
Status: **implemented candidate; not yet approved for production issuance**

## Version
- Dictionary ID: `novax-nxms2-en-2048-v3`
- Source: `native/novax-crypto-core/data/nxms-v3-wordlist-candidate.txt`
- Size: exactly 2,048 entries.
- Entry shape: seven lowercase ASCII characters, alternating consonant/vowel, fixed order.
- Rust codec: `native/novax-crypto-core/src/nxms_dictionary.rs`.
- Phrase format: exactly 41 words, one 56-byte NXMS V2 frame.
- The dictionary is public encoding data, not a secret and not an entropy source.

## Current automated checks
- Exactly 2,048 entries.
- No duplicate entries.
- Fixed seven-byte lowercase ASCII shape.
- Every entry maps to a stable 11-bit index.
- Full pairwise Hamming distance is at least 3.
- Fixed synthetic phrase KAT matches the frozen numeric index vector.
- 41-word encode/decode round trip and invalid word/count rejection.
- Frame checksum and header validation are performed after decoding.

## Important limitation
This is a generated synthetic candidate, not a linguistically approved final dictionary. It still requires internal review for pronunciation, handwriting, speech-to-text, visual confusion under common fonts, accessibility, localization and transcription error behavior. The full 2,048-word source is committed and public; no confidentiality claim is made.

Do not enable new share issuance or set `nx_core_is_available() == 1` solely because the candidate codec exists. Production release still requires:
1. Internal dictionary usability/confusion review and immutable fingerprint recording.
2. Independent KAT review and Android/iOS target compilation of the exact same Rust source.
3. Secure native display/recovery UI and memory-lifetime tests.
4. Root/Session lifecycle, mobile FFI integration and the remaining five-chain/signing/security gates.

## Compatibility
Previously disclosed NXMS-1/NXMS-2 wordlists remain decode-only for legacy recovery. The v3 candidate is used only by the new Rust phrase codec. Never reinterpret legacy words as v3 words or silently migrate a phrase without explicit recovery verification.
