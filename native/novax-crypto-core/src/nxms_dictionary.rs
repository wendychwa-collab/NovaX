//! NXMS V3 dictionary candidate and canonical 41-word phrase codec.
//! This generated list is protocol data, not a secret. Linguistic confusion,
//! accessibility and native cross-platform review remain release gates.

use std::sync::OnceLock;

use crate::nxms_frame::{
    decode_41_words, encode_41_words, FrameError, NxmsV2ShareFrame,
    NXMS_V2_FRAME_BYTES, NXMS_V2_WORD_COUNT,
};

pub const NXMS_V3_DICTIONARY_ID: &str = "novax-nxms2-en-2048-v3";
pub const NXMS_V3_DICTIONARY_SIZE: usize = 2048;
pub const NXMS_V3_WORD_LENGTH: usize = 7;

static WORDS: OnceLock<Vec<&'static str>> = OnceLock::new();

pub fn dictionary_words() -> &'static [&'static str] {
    WORDS.get_or_init(|| {
        include_str!("../data/nxms-v3-wordlist-candidate.txt")
            .lines()
            .collect()
    })
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum DictionaryError {
    InvalidDictionary,
    WrongWordCount,
    UnknownWord,
    InvalidFrame,
}

fn validate_dictionary() -> bool {
    let words = dictionary_words();
    if words.len() != NXMS_V3_DICTIONARY_SIZE { return false; }
    let mut sorted = words.to_vec();
    sorted.sort_unstable();
    if sorted.windows(2).any(|pair| pair[0] == pair[1]) { return false; }
    words.iter().all(|word| {
        word.len() == NXMS_V3_WORD_LENGTH &&
        word.bytes().enumerate().all(|(i, b)| {
            if i % 2 == 0 { b"bcdfghjklmnprstvwxz".contains(&b) }
            else { b"aeiou".contains(&b) }
        })
    })
}

pub fn word_to_index(word: &str) -> Result<u16, DictionaryError> {
    if !validate_dictionary() { return Err(DictionaryError::InvalidDictionary); }
    dictionary_words().iter().position(|candidate| *candidate == word)
        .map(|index| index as u16)
        .ok_or(DictionaryError::UnknownWord)
}

pub fn index_to_word(index: u16) -> Result<&'static str, DictionaryError> {
    if !validate_dictionary() { return Err(DictionaryError::InvalidDictionary); }
    dictionary_words().get(index as usize).copied()
        .ok_or(DictionaryError::UnknownWord)
}

/// Encodes a canonical 56-byte frame into exactly 41 words.
pub fn encode_phrase(frame: &[u8; NXMS_V2_FRAME_BYTES])
    -> Result<[&'static str; NXMS_V2_WORD_COUNT], DictionaryError>
{
    if !validate_dictionary() { return Err(DictionaryError::InvalidDictionary); }
    NxmsV2ShareFrame::from_bytes(frame).map_err(|_| DictionaryError::InvalidFrame)?;
    let indices = encode_41_words(frame);
    let mut words = [""; NXMS_V2_WORD_COUNT];
    for (slot, index) in words.iter_mut().zip(indices) {
        *slot = index_to_word(index)?;
    }
    Ok(words)
}

/// Decodes exactly 41 V3 words into a validated canonical frame.
pub fn decode_phrase(words: &[&str]) -> Result<[u8; NXMS_V2_FRAME_BYTES], DictionaryError> {
    if words.len() != NXMS_V2_WORD_COUNT { return Err(DictionaryError::WrongWordCount); }
    if !validate_dictionary() { return Err(DictionaryError::InvalidDictionary); }
    let mut indices = [0u16; NXMS_V2_WORD_COUNT];
    for (slot, word) in indices.iter_mut().zip(words.iter()) {
        *slot = word_to_index(word)?;
    }
    let frame = decode_41_words(&indices).map_err(|_| DictionaryError::InvalidFrame)?;
    NxmsV2ShareFrame::from_bytes(&frame).map_err(|_| DictionaryError::InvalidFrame)?;
    Ok(frame)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn v3_dictionary_has_2048_unique_fixed_shape_entries() {
        assert!(validate_dictionary());
        assert_eq!(dictionary_words().len(), 2048);
        assert_eq!(dictionary_words()[0], "TODO_FIRST");
        assert_eq!(dictionary_words()[2047], "TODO_LAST");
    }

    #[test]
    fn every_dictionary_word_round_trips_to_its_stable_index() {
        for (index, word) in dictionary_words().iter().enumerate() {
            assert_eq!(word_to_index(word), Ok(index as u16));
            assert_eq!(index_to_word(index as u16), Ok(*word));
        }
    }

    #[test]
    fn phrase_codec_round_trips_exactly_41_words_and_rejects_bad_inputs() {
        let share = [0x5au8; 32];
        let commitment = [0xc3u8; 16];
        let frame = NxmsV2ShareFrame {
            revision: 2, threshold: 2, total_shares: 3, coordinate: 1, share, commitment,
        }.to_bytes().unwrap();
        let phrase = encode_phrase(&frame).unwrap();
        assert_eq!(phrase.len(), 41);
        assert_eq!(decode_phrase(&phrase).unwrap(), frame);
        assert_eq!(decode_phrase(&phrase[..40]), Err(DictionaryError::WrongWordCount));
        let mut bad = phrase;
        bad[3] = "notaword";
        assert_eq!(decode_phrase(&bad), Err(DictionaryError::UnknownWord));
    }
}
