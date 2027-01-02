# SLIP-0039 archive integrity manifest

Archive branch: `vendor/trezor-slip39-reference`

## Pinned upstream revisions

- Specification repository: `satoshilabs/slips`
- Specification commit: `7823506b1f38ced95670f63b92f30896954fa06f`
- Specification file: `slip-0039.md`
- Upstream Git blob SHA-1: `8ab8202150435fd5ca6ca788b2f4eecd671757de`
- NovaX archived file Git blob SHA-1: `8ab8202150435fd5ca6ca788b2f4eecd671757de`
- Reference repository: `trezor/python-shamir-mnemonic`
- Reference commit: `4c63da0a50696e58b48f300737c4b540928d134c`
- Reference commit signature status at import: unsigned/unverified.
- All 24 tracked upstream files in the reference repository tree were compared by Git blob SHA-1 against NovaX's vendored copies; **24/24 matched exactly** at archive verification.

## Reference file Git blob SHA-1 values

| Upstream path | Git blob SHA-1 |
|---|---|
| .github/workflows/lint.yml | 3fddbdd91500d834426d479b966ff71c24edd7f3 |
| .github/workflows/test.yml | b1e935ed0db5a5f46d2764ffbc877eeff61fc1f4 |
| .gitignore | 181bcd4746532f5ecdc8d9a06724e7f6d5b515e9 |
| CHANGELOG.rst | 1cbe077a55e57adbf6eb004744f7d32a6d133e79 |
| LICENSE | 68565b6cbcb05ad4c77f723db19251e11a292b0d |
| Makefile | 3d08a14734ad8ddbb1632e443ecb829f55b612d1 |
| README.rst | 633a9a3cb33007d31bc7a1eb25635991740e8c50 |
| generate_vectors.py | 4e3261b50fb19437f70171ca077763a6fd6a7f6b |
| pyproject.toml | 35a24d821dc99b92de404540c8562246be462d19 |
| shamir_mnemonic/__init__.py | e8ce4ebd668b9a7ae87b7eb7ac9c0c04a2355283 |
| shamir_mnemonic/cipher.py | 83ecda0e35073fd3531adc8b2e39b897f91f3f63 |
| shamir_mnemonic/cli.py | fec2d123e20227bb1c785bb0b6451ad1caf1e4e3 |
| shamir_mnemonic/constants.py | bb05b46f7c422009e22c8eeeebb177bf6d08b3df |
| shamir_mnemonic/recovery.py | 349b4eb67cc2a87770e54879a31eb92f5547587b |
| shamir_mnemonic/rs1024.py | 7ccd6f18b16f1241559f29bfaf5457082436ef48 |
| shamir_mnemonic/shamir.py | 8f186f26e5c869d1eda00bb96081f3d4f0447497 |
| shamir_mnemonic/share.py | 84432511097c67de24ed8bdc847aa1711a02ca82 |
| shamir_mnemonic/utils.py | 5af42565e541d8fc3ff9aa33365e3c7bfb17bb2d |
| shamir_mnemonic/wordlist.py | 43d669875071557ac6c95a8460c3b1568694780c |
| shamir_mnemonic/wordlist.txt | 5673e7ca7f20ed7a5e70b3a7fa5e6df277ee29ab |
| test_cli.py | 10b64f6b0b7389014ea63f332e5fba0b2a6ff9bc |
| test_shamir.py | b27a2965983e124d04716bffc39be900ced56ca2 |
| uv.lock | 76019a25735c1d93b223cc312d3b78fdce674e0b |
| vectors.json | d98c387aa1feb32ca9e6e4410cff870dfc6fb358 |

These are Git object blob hashes (SHA-1), not SHA-256 package checksums. The manifest records provenance and byte-level Git object identity; it is not a security audit or build attestation.
