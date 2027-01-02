#![no_main]

use libfuzzer_sys::fuzz_target;
use nova_slip39_core::group::recover_ems_from_mnemonics;
use nova_slip39_core::share::Share;

fuzz_target!(|data: &[u8]| {
    let bounded = &data[..data.len().min(16 * 1024)];
    let text = String::from_utf8_lossy(bounded);
    let phrases: Vec<&str> = text.lines().take(257).collect();

    for phrase in &phrases {
        let _ = Share::from_mnemonic(phrase);
    }
    let _ = recover_ems_from_mnemonics(&phrases);
});
