#![no_main]

use libfuzzer_sys::fuzz_target;
use nova_slip39_core::share::Share;

fuzz_target!(|data: &[u8]| {
    let bounded = &data[..data.len().min(8192)];
    let phrase = String::from_utf8_lossy(bounded);
    if let Ok(share) = Share::from_mnemonic(&phrase) {
        let _encoded = share.to_mnemonic();
    }
});
