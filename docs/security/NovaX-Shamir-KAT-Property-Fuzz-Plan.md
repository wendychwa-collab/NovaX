# NovaX Shamir / NXMS V2 validation plan

## Independent known-answer test

The canonical KAT is implemented independently in
`shamir_reference_kat.py`. It uses Python integer arithmetic and polynomial
long division for GF(256), rather than the Rust byte-mask multiplication loop.

Fixed inputs:
- GF(256) irreducible polynomial: `0x11B` (`x^8+x^4+x^3+x+1`).
- Root: bytes `00..1f`.
- Threshold / total: `k=3, n=5`.
- Coefficient layout: for each root byte, the next `k-1` bytes in the
  coefficient stream are ascending polynomial coefficients, evaluated by
  Horner's method.
- Coordinates: `1,2,3,4,5`.
- Commitment preimage: domain string including NUL, revision 2, k, n,
  big-endian u16 root length, root, then each coordinate and its 32-byte
  share in ascending coordinate order.
- Commitment: first 16 bytes of SHA-256.
- NXMS V2 frame: revision, k, n, coordinate, 32-byte share, 16-byte
  commitment, then first four SHA-256 bytes over the preceding 52 bytes.
- Word packing: 56-byte frame as 448 big-endian bits, split into 41
  big-endian 11-bit indices with three terminal zero padding bits.

The Rust unit test pins every share byte, the commitment, the first 56-byte
frame, and all 41 word indices. Run the independent oracle with:

```sh
python3 docs/security/shamir_reference_kat.py
cargo test --manifest-path native/novax-crypto-core/Cargo.toml independent_python_reference_kat
```

This KAT validates deterministic implementation agreement; it is not an
external security audit and does not prove constant-time behavior.

## Property / boundary coverage

- Validate every mathematically valid `2 <= k <= n <= 255` parameter pair
  and invalid threshold neighbors.
- Exhaust every k-subset for all `2 <= n <= 8` in the existing exhaustive
  recovery test.
- Exercise all k/n pairs through n=16, plus explicit large/boundary pairs
  through n=255; recover from first-k, last-k, and all-share inputs.
- Keep mutation, duplicate coordinate, mixed ceremony, malformed threshold,
  and inconsistent extra-share negative cases.

The complete set of all subsets for n=255 is combinatorially infeasible; the
suite explicitly separates exhaustive small-n subset enumeration from
large-n representative subset properties.

## Fuzz targets

The dedicated cargo-fuzz package contains:
- `nxms_frame`: fixed-size frame parsing, header/coordinate/threshold,
  checksum and arbitrary byte mutations.
- `nxms_words`: all 41 big-endian 11-bit word indices, out-of-range values,
  terminal padding and decoded-frame validation.
- `nxms_share_records`: concatenated frame parsing, duplicate coordinates,
  mixed commitments, inconsistent extra shares, threshold and recovery logic.

The fuzz-only library entry points are feature-gated and side-effect-free:
they do not create Vault sessions, export key material, or invoke the signer.
Any reconstructed root is dropped through the normal zeroizing type.

Run:

```sh
cd native/novax-crypto-core/fuzz
cargo fuzz run nxms_frame -- -max_len=56
cargo fuzz run nxms_words -- -max_len=82
cargo fuzz run nxms_share_records -- -max_len=14280
```

CI has not yet run these targets. A sustained fuzz campaign, corpus retention,
sanitizer runs and triage of minimized crashers remain acceptance requirements.
