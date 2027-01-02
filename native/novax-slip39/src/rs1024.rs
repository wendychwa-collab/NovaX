//! RS1024 checksum as specified by SLIP-0039.

use zeroize::Zeroizing;
#![allow(clippy::needless_range_loop)]

const GENERATORS: [u32; 10] = [
    0xE0E040, 0x1C1C080, 0x3838100, 0x7070200, 0xE0E0009,
    0x1C0C2412, 0x38086C24, 0x3090FC48, 0x21B1F890, 0x3F3F120,
];

/// Calculate the RS1024 polymod value.
pub fn polymod(values: &[u16]) -> Option<u32> {
    let mut chk = 1u32;
    for &value in values {
        if value > 1023 { return None; }
        let b = chk >> 20;
        chk = ((chk & 0xFFFFF) << 10) ^ u32::from(value);
        for i in 0..10 {
            if ((b >> i) & 1) != 0 { chk ^= GENERATORS[i]; }
        }
    }
    Some(chk)
}

/// Create the three RS1024 checksum words.
pub fn create_checksum(data: &[u16], customization: &[u8]) -> Option<[u16; 3]> {
    if data.iter().any(|&v| v > 1023) { return None; }
    let mut values = Zeroizing::new(customization.iter().map(|&v| u16::from(v)).collect::<Vec<u16>>());
    values.extend_from_slice(data);
    values.extend_from_slice(&[0, 0, 0]);
    let value = polymod(&values)? ^ 1;
    Some([
        ((value >> 20) & 1023) as u16,
        ((value >> 10) & 1023) as u16,
        (value & 1023) as u16,
    ])
}

/// Verify data plus its three checksum words.
pub fn verify_checksum(data_and_checksum: &[u16], customization: &[u8]) -> bool {
    if data_and_checksum.len() < 3 { return false; }
    let mut values: Vec<u16> = customization.iter().map(|&v| u16::from(v)).collect();
    values.extend_from_slice(data_and_checksum);
    polymod(&values) == Some(1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn official_trezor_vector_checksum_is_valid() {
        let phrase = "duckling enlarge academic academic agency result length solution fridge kidney coal piece deal husband erode duke ajar critical decision keyboard";
        let indices = crate::mnemonic::words_to_indices(phrase, 20).unwrap();
        assert!(verify_checksum(&indices, b"shamir"));
    }

    #[test]
    fn single_word_corruption_is_rejected() {
        let phrase = "duckling enlarge academic academic agency result length solution fridge kidney coal piece deal husband erode duke ajar critical decision keyboard";
        let mut indices = crate::mnemonic::words_to_indices(phrase, 20).unwrap();
        indices[5] ^= 1;
        assert!(!verify_checksum(&indices, b"shamir"));
    }

    #[test]
    fn customization_string_is_part_of_checksum() {
        let phrase = "duckling enlarge academic academic agency result length solution fridge kidney coal piece deal husband erode duke ajar critical decision keyboard";
        let indices = crate::mnemonic::words_to_indices(phrase, 20).unwrap();
        assert!(verify_checksum(&indices, b"shamir"));
        assert!(!verify_checksum(&indices, b"shamir_extendable"));
    }
}
