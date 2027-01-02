#![no_main]

use libfuzzer_sys::fuzz_target;
use nova_slip39_core::ems::{decrypt_product_master_secret, encrypt_product_master_secret};
use nova_slip39_core::share::ShareMetadata;
use zeroize::Zeroize;

fuzz_target!(|data: &[u8]| {
    if data.len() < 36 {
        return;
    }
    let mut secret = [0u8; 32];
    secret.copy_from_slice(&data[..32]);
    let metadata = ShareMetadata {
        identifier: u16::from_le_bytes([data[0], data[1]]) & 0x7fff,
        extendable: data[2] & 1 == 1,
        // Keep fuzz smoke bounded. Exponents 10 and 15 are exercised by
        // the dedicated performance/stress acceptance harness, not fuzz loops.
        iteration_exponent: data[3] % 3,
    };
    let _encrypted = encrypt_product_master_secret(&secret, metadata);
    let _decrypted = decrypt_product_master_secret(&data[4..36], metadata);
    secret.zeroize();
});
