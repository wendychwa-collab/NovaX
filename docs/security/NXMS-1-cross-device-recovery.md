# NXMS-1 Secure Storage and Cross-Device Recovery

Status: implementation validation; Shared Vault remains disabled.

## Backup sequence

1. Generate WDK Shamir shares using only 2-of-3 or 3-of-5.
2. Encode each complete WDK share with the fixed NXMS-1 dictionary. The original WDK Shamir algorithm and share bytes are unchanged.
3. Generate an independent 256-bit HMAC key using the platform CSPRNG.
4. HMAC each exact share phrase and its decoding metadata.
5. Store the HMAC key locally using Expo SecureStore. On iOS, use the device-only Keychain accessibility class; Android uses SecureStore's Android Keystore-backed encrypted storage.
6. Encrypt a portable copy of the HMAC key with the WDK Utils AES-256-GCM/scrypt helper and the user's separate recovery passphrase.
7. HMAC-sign the full original public address manifest for Bitcoin Testnet, Ethereum Sepolia, BNB Chain Testnet, TRON Shasta and Solana Devnet.
8. Display one share per independent forward-only page. The full share JSON is available only during the eight-second reveal. Confirm each share separately.
9. Display the encrypted HMAC-key capsule and signed address manifest only after all share pages are confirmed. Keep this recovery object separate from every share.

## Cross-device restore sequence

1. Import the encrypted HMAC-key capsule, signed five-chain address manifest and recovery passphrase.
2. Enter each share record separately. The UI clears the input after accepting one share and never displays several phrases together.
3. Authenticate the manifest and each exact share record with HMAC-SHA256.
4. Decode NXMS-1 back to the original WDK share bytes; WDK performs Shamir combine.
5. Re-derive the five complete public addresses from the recovered BIP-39 phrase using the pinned WDK managers.
6. Require exact string equality for BTC, ETH, BNB, TRON and SOL against the independently signed original address manifest.
7. Save the recovered HMAC key to the new device's SecureStore only after every check succeeds.

## Separation and limitations

- The local SecureStore key is device-bound and is not expected to migrate through device backup.
- The portable HMAC-key capsule is encrypted separately; it is not embedded in or displayed with the share phrases.
- The recovery passphrase is never stored by NovaX.
- The HMAC key, passphrase, share phrases and BIP-39 phrase must never be logged or sent to a server.
- Public address strings and the signed address manifest are public identity metadata, not private keys.
- BIP-39 passphrase support must be explicitly preserved in wallet metadata before enabling Vault for wallets created with a non-empty BIP-39 passphrase.
- Expo SecureStore source-level configuration is not proof of actual hardware-backed behaviour. Confirm Keychain and Android Keystore behaviour on physical devices.

## Release gates still required

- Real iOS and Android devices: Keychain/Keystore write, read, app restart, device lock/unlock, biometric changes, OS backup/restore and uninstall/reinstall behaviour.
- Physical cross-device restore using only independently stored shares, encrypted auth capsule, recovery passphrase and signed address manifest.
- Positive and negative recovery matrix: every valid threshold subset; insufficient threshold; duplicate index; mixed share sets; wrong capsule password; altered HMAC; changed address manifest; corrupted word; wrong order; wrong dictionary ID.
- Five-chain full-address equality against the original device and a second device.
- Security review of key lifecycle, memory retention, backup UX and platform storage.
- Keep the production release gate closed until every gate passes.
