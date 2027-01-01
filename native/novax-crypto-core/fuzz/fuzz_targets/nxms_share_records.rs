#![no_main]
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    novax_crypto_core::fuzz_nxms_v2_share_records(data);
});
