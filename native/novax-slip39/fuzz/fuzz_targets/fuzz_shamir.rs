#![no_main]

use libfuzzer_sys::fuzz_target;
use nova_slip39_core::shamir::{recover_secret, split_secret};
use zeroize::Zeroize;

fuzz_target!(|data: &[u8]| {
    let mut secret = [0u8; 32];
    let copy_len = data.len().min(secret.len());
    secret[..copy_len].copy_from_slice(&data[..copy_len]);

    let threshold = data.first().copied().unwrap_or(0) % 18;
    let count = data.get(1).copied().unwrap_or(0) % 18;
    if let Ok(shares) = split_secret(threshold, count, &secret) {
        let _ = recover_secret(threshold, &shares);
    }
    secret.zeroize();
});
