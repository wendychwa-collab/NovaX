# NovaX Shamir / NXMS fuzzing

Run from this directory with cargo-fuzz installed:

```sh
cargo fuzz run nxms_frame -- -max_len=56
cargo fuzz run nxms_share_records -- -max_len=14280
```

The frame target covers revision, k/n metadata, coordinate, checksum, fixed
56-byte parsing, 41-word packing boundaries indirectly through the frame
codec tests, and arbitrary byte mutations.

The share-record target covers concatenated original NXMS V2 frames, duplicate
coordinates, mixed ceremonies/commitments, inconsistent extra shares,
threshold boundaries, malformed checksums and recovery validation. Its
fuzz-only entry point creates no Vault session and returns no root/share bytes.
Any reconstructed root is dropped through the normal zeroizing type.

For longer campaigns, use a persistent corpus and run both targets under
ASan/UBSan where supported. Preserve minimized crashers as regression fixtures.
