# Slipcore fuzz targets

This is a separate cargo-fuzz workspace. Fuzzing dependencies do not enter the
production slipcore dependency graph.

Targets:
- fuzz_ems: product EMS encrypt/decrypt with bounded fuzz exponents 0..=2.
- fuzz_share: strict 33-word share parse and encode.
- fuzz_rs1024: checksum creation, verification and polymod boundary inputs.
- fuzz_shamir: threshold split/recovery parameter and byte-input exploration.
- fuzz_group: malformed/mixed mnemonic sets and nested Group/Member recovery.

Run locally with a nightly Rust toolchain from the native/novax-slip39 directory:

    cargo install cargo-fuzz --locked
    cargo fuzz run fuzz_ems -- -max_total_time=60 -max_len=8192
    cargo fuzz run fuzz_share -- -max_total_time=60 -max_len=8192
    cargo fuzz run fuzz_rs1024 -- -max_total_time=60 -max_len=8192
    cargo fuzz run fuzz_shamir -- -max_total_time=60 -max_len=8192
    cargo fuzz run fuzz_group -- -max_total_time=60 -max_len=16384

The CI workflow runs bounded smoke campaigns only. Passing smoke is not a
substitute for sustained fuzzing, corpus review, sanitizer runs, or a security
audit. Every crash must be minimized, retained as a regression fixture, and
fixed before acceptance. The EMS fuzz exponent is intentionally capped so
fuzz throughput remains useful; high-exponent cost is tested separately.
