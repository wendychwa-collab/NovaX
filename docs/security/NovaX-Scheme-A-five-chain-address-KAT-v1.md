# NovaX Scheme A five-chain address KAT v1

Status: **candidate cross-implementation KAT; pending Rust CI and independent second-implementation review.**

## Input

- Vault root test bytes: `000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f`
- Account index: `0`
- Address index: `0`
- Profile: `novax-vault-derivation-v1`
- Paths and network policy: see `NovaX-Vault-derivation-profile-v1-SCHEME-A-FROZEN.md`.

## Expected public addresses

| Chain | Expected address |
|---|---|
| Ethereum Sepolia | `0x919538116b4F25f1CE01429fd9Ed7964556bf565` |
| BNB Smart Chain testnet | `0x919538116b4F25f1CE01429fd9Ed7964556bf565` |
| TRON Shasta | `TWDz8ZY4KGNzqp8sskaZUKKNkymW3TfU53` |
| Bitcoin testnet P2WPKH | `tb1q05fktjrqrr5ze7ntzukj0g0wrj5he0xmdk7a5j` |
| Solana Devnet | `CuzTwnSW4kZrTz6hGmLgfdmNDwq18nJpmJvAgDizacU1` |

ETH and BNB equality is intentional under Scheme A's shared coin-type-60 path. It does not imply transaction-domain equality: EVM chain IDs remain mandatory and distinct.

## Reference calculation

The values were calculated with a separate Python reference implementation using:
- HMAC-SHA512 and secp256k1 point arithmetic for BIP-32;
- Keccak-256 (checked against the published empty-input Keccak-256 digest);
- SHA-256 + RIPEMD-160 and BIP-173 Bech32 encoding for Bitcoin;
- HMAC-SHA512 SLIP-0010 hardened child derivation and the platform Ed25519 implementation for Solana.

This is an independently coded reference from the Rust implementation, not a third-party security audit. Before release, a second independent implementation or published chain-specific vectors must confirm every expected address and intermediate public key. Keep private-key material out of committed vectors.

## Required tests

- Rust test must match all five strings exactly.
- Android JNI and iOS Swift FFI must return the same strings for the same public fixture session.
- Negative vectors must reject wrong network selector, account index >= 2^31, malformed root length, invalid key material, bad address checksum and unsupported network/chain combinations.
- The C ABI must return only public address bytes; it must never return the root, chain code or child private key.
