//! Strict SLIP-0039 word/index conversion. This module does not yet parse share metadata.
use crate::SHARE_MNEMONIC_WORDS;
use zeroize::Zeroizing;

const WORDLIST: &str = include_str!("../data/slip39-wordlist.txt");

/// Return the normative SLIP-0039 word at an index.
pub fn word_at(index: u16) -> Option<&'static str> {
    WORDLIST.lines().nth(usize::from(index))
}

/// Resolve a normative word to its 10-bit index.
pub fn index_of(word: &str) -> Option<u16> {
    WORDLIST.lines().position(|candidate| candidate == word).map(|i| i as u16)
}

/// Convert a whitespace-separated mnemonic to indices, requiring the expected length.
pub fn words_to_indices(phrase: &str, expected_words: usize) -> Result<Vec<u16>, MnemonicError> {
    let mut words = phrase.split_whitespace();
    let mut indices = Zeroizing::new(Vec::with_capacity(expected_words));
    for _ in 0..expected_words {
        let word = words.next().ok_or(MnemonicError::WrongWordCount)?;
        match index_of(word) {
            Some(index) => indices.push(index),
            None => return Err(MnemonicError::UnknownWord),
        }
    }
    if words.next().is_some() {
        return Err(MnemonicError::WrongWordCount);
    }
    Ok(core::mem::take(&mut *indices))
}

/// Convert indices to a space-separated mnemonic.
pub fn indices_to_words(indices: &[u16]) -> Result<String, MnemonicError> {
    let mut phrase = String::new();
    for (position, &index) in indices.iter().enumerate() {
        let word = word_at(index).ok_or(MnemonicError::InvalidIndex)?;
        if position != 0 {
            phrase.push(' ');
        }
        phrase.push_str(word);
    }
    Ok(phrase)
}

/// Convert a complete 256-bit share phrase to its normative 10-bit word indices.
pub fn parse_256_bit_share(phrase: &str) -> Result<Vec<u16>, MnemonicError> {
    words_to_indices(phrase, SHARE_MNEMONIC_WORDS)
}

/// Parsing and word-index errors.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum MnemonicError {
    /// The phrase does not contain the expected number of words.
    WrongWordCount,
    /// A word is not in the normative SLIP-0039 list.
    UnknownWord,
    /// An index is outside the 1024-word list.
    InvalidIndex,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normative_wordlist_has_exactly_1024_sorted_entries() {
        let words: Vec<&str> = WORDLIST.lines().collect();
        assert_eq!(words.len(), 1024);
        assert!(words.windows(2).all(|pair| pair[0] < pair[1]));
        assert_eq!(word_at(0), Some("academic"));
        assert_eq!(word_at(1023), Some("zero"));
    }

    #[test]
    fn index_round_trip_for_all_words() {
        for index in 0..1024 {
            let word = word_at(index).unwrap();
            assert_eq!(index_of(word), Some(index));
        }
    }

    #[test]
    fn strict_word_count_and_unknown_word_rejected() {
        assert_eq!(words_to_indices("academic acid", 3), Err(MnemonicError::WrongWordCount));
        assert_eq!(words_to_indices("notaword", 1), Err(MnemonicError::UnknownWord));
    }
}
