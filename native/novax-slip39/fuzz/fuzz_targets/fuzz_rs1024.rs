#![no_main]

use libfuzzer_sys::fuzz_target;
use nova_slip39_core::rs1024::{create_checksum, polymod, verify_checksum};

fuzz_target!(|data: &[u8]| {
    let bounded = &data[..data.len().min(512)];
    let mut words = Vec::with_capacity((bounded.len() + 1) / 2);
    for chunk in bounded.chunks(2) {
        let low = chunk[0];
        let high = *chunk.get(1).unwrap_or(&0);
        words.push(u16::from_le_bytes([low, high]));
    }
    let customization = if data.first().copied().unwrap_or(0) & 1 == 0 {
        b"shamir".as_slice()
    } else {
        b"shamir_extendable".as_slice()
    };
    let _ = polymod(&words);
    let _ = create_checksum(&words, customization);
    let _ = verify_checksum(&words, customization);
});
