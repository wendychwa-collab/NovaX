# NovaX public NXMS wordlist exposure — containment and rotation plan

Date: 2027-01-01
Status: **mandatory security migration plan; legacy encoders now default to decode-only; no new NXMS production issuance authorized**

## 1. Exposure finding

The repository is public and the current branch contains dictionary assets in:
- `docs/security/NXMS-1-wordlist.csv`
- `packages/wallet-core/src/nxms-1-wordlist.js`
- `packages/wallet-core/src/nxms-2-wordlist.js`

The NXMS-1 and NXMS-2 JS codecs import and embed their dictionaries in client-side source. Treat these exact dictionary versions as publicly disclosed legacy protocol data. Removing the files from the current branch cannot retract prior Git history, clones, forks, caches, package downloads or built applications.

A wordlist is an encoding map, not an entropy source. Secrecy of the 2048 entries MUST NOT be a security assumption. An attacker who knows the dictionary must still be unable to guess a uniformly random 256-bit share/root. Do not add a server-held secret, hidden HMAC key or remote dictionary lookup as a Vault recovery dependency.

## 2. Immediate containment

- Freeze production issuance of new Vault shares using either disclosed dictionary.
- Keep exact legacy dictionary bytes, order, fingerprint and decoder available for recovery of any already-issued shares. Do not silently rotate the decoder's mapping.
- Keep Rust Shamir/root/session and native secret operations fail-closed until the approved NXMS V2 implementation exists.
- Do not delete the old dictionary from Git history until a migration and recovery compatibility plan is reviewed. History rewrite is not a guarantee of erasure.
- Mark every old dictionary ID as disclosed/legacy in source metadata and release documentation.
- CI must fail if a production create-share path can emit a share using a disclosed legacy dictionary.

## 3. New protocol and dictionary version

The product-approved 41-word capacity does not mean the existing NXMS-2 codec is already a 41-word codec. Current source inspection found:
- `NXMS_2_MAX_WORDS = 30`;
- the codec encodes arbitrary share bytes plus a 4-byte checksum;
- it does not implement the proposed 56-byte self-contained frame with all required fields.

Do not change only the max-word constant. Implement the exact 56-byte frame, 41 x 11-bit indices and 3 zero padding bits as a new, explicitly versioned protocol after independent review. The dictionary ID/fingerprint and frame revision must be unambiguous.

A new dictionary may be held in a private source/build-input system to protect IP and reduce casual source exposure. However, if the dictionary is embedded in an APK/IPA, it can be extracted by a determined reverse engineer. Therefore its confidentiality is not cryptographic security. No secret entropy or root material may be derived from dictionary obscurity.

## 4. Recovery compatibility

- Every issued share must carry enough public version metadata to select the exact historical decoder.
- New shares must never be decoded with the legacy dictionary or vice versa.
- A dictionary rotation must not make old same-set Shamir shares unrecoverable.
- No migration may reconstruct or re-share a Vault automatically, and no new split ceremony may be silently substituted for the original shares.
- If an existing Vault needs re-sharing, that must be an explicit, separately authorized operation after the original Vault is safely restored and independently tested.

## 5. Required implementation tests

1. Legacy decoder exact round-trip using frozen public fixtures.
2. New 41-word frame encoder/decoder round-trip from independently approved fixtures.
3. Wrong dictionary ID/fingerprint and wrong frame revision rejected.
4. Mixed dictionary versions rejected.
5. Existing old shares remain recoverable with the exact legacy decoder.
6. No new share issuance through legacy NXMS-1/NXMS-2 code.
7. No dictionary bytes in public source packages, source maps, logs, analytics or telemetry after private-input migration (where technically enforceable).
8. Confirm the application still does not rely on dictionary secrecy for share entropy or root security.

## 6. Release gates

No production shares may be issued until:
- NXMS V2 exact encoding and Shamir profile receive independent written approval;
- legacy/new version compatibility tests pass;
- private build-input and artifact exposure risks are documented;
- all Rust/native/KAT gates pass.

This plan does not itself rotate a dictionary or remove exposed history. Those are coordinated changes requiring recovery-compatible implementation and review.


## 7. Code-level issuance freeze progress

The default encoder paths in both `nxms-1.js` and `nxms-2.js` now reject new share issuance. Their old encoders require an explicit `allowLegacyEncodingForMigrationTest: true` option for controlled migration tests only. Legacy decoders remain available for recovery compatibility. This is a code-level default-off guard, not a complete release/build policy: production callers, native code and release packaging still need a CI assertion that the opt-in flag cannot enter production bundles.

The Rust fixed 56-byte frame codec is separate from the disclosed legacy dictionary encoders. It currently maps bytes to numeric 11-bit indices; a new dictionary ID/version and private source/build-input delivery have not yet been created. The dictionary itself is not a cryptographic secret.
