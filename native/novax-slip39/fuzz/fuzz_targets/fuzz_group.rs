#![no_main]

use libfuzzer_sys::fuzz_target;
use slipcore::group::recover_ems_from_mnemonics;
use slipcore::share::Share;

fuzz_target!(|data: &[u8]| {
    let bounded = &data[..data.len().min(16 * 1024)];
    let text = String::from_utf8_lossy(bounded);
    let phrases: Vec<&str> = text.lines().take(257).collect();

    for phrase in &phrases {
        let _ = Share::from_mnemonic(phrase);
    }
    let _ = recover_ems_from_mnemonics(&phrases);
});
