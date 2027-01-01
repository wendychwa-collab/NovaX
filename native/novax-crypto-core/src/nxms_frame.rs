//! NXMS V2 fixed 56-byte / 41-word frame codec.
//!
//! This module only converts a fixed-size public frame to/from 11-bit wordlist
//! indices. It does not implement Shamir, commitment hashing, dictionary lookup,
//! entropy generation, or Vault sessions. The dictionary is supplied by the
//! platform packaging layer and MUST be selected by an explicit version ID.
//! No secret operation is enabled by this codec alone.

use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;
use zeroize::Zeroize;

pub const NXMS_V2_FRAME_BYTES: usize = 56;
pub const NXMS_V2_WORD_BITS: usize = 11;
pub const NXMS_V2_WORD_COUNT: usize = 41;
pub const NXMS_V2_INDEX_LIMIT: u16 = 1 << NXMS_V2_WORD_BITS;
pub const NXMS_V2_SHARE_BYTES: usize = 32;
pub const NXMS_V2_COMMITMENT_BYTES: usize = 16;
pub const NXMS_V2_HEADER_BYTES: usize = 4;

/// Canonical 56-byte frame: 4-byte header, 32-byte share, 16-byte set commitment,
/// and a 4-byte SHA-256 frame checksum over the first 52 bytes.
#[derive(Eq, PartialEq)]
pub struct NxmsV2ShareFrame {
    pub revision: u8,
    pub threshold: u8,
    pub total_shares: u8,
    pub coordinate: u8,
    pub share: [u8; NXMS_V2_SHARE_BYTES],
    pub commitment: [u8; NXMS_V2_COMMITMENT_BYTES],
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum FrameError {
    InvalidRevision,
    InvalidThreshold,
    InvalidCoordinate,
    InvalidChecksum,
    InvalidIndex,
    InvalidPadding,
}

impl core::fmt::Debug for NxmsV2ShareFrame {
    fn fmt(&self, formatter: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        formatter.debug_struct("NxmsV2ShareFrame")
            .field("revision", &self.revision)
            .field("threshold", &self.threshold)
            .field("total_shares", &self.total_shares)
            .field("coordinate", &self.coordinate)
            .field("share", &"<redacted>")
            .field("commitment", &self.commitment)
            .finish()
    }
}

impl Drop for NxmsV2ShareFrame {
    fn drop(&mut self) { self.share.zeroize(); }
}

impl NxmsV2ShareFrame {
    pub fn to_bytes(&self) -> Result<[u8; NXMS_V2_FRAME_BYTES], FrameError> {
        self.validate()?;
        let mut out = [0u8; NXMS_V2_FRAME_BYTES];
        out[0] = self.revision;
        out[1] = self.threshold;
        out[2] = self.total_shares;
        out[3] = self.coordinate;
        out[4..36].copy_from_slice(&self.share);
        out[36..52].copy_from_slice(&self.commitment);
        let digest = Sha256::digest(&out[..52]);
        out[52..56].copy_from_slice(&digest[..4]);
        self.share.zeroize();
        Ok(out)
    }

    pub fn from_bytes(bytes: &[u8; NXMS_V2_FRAME_BYTES]) -> Result<Self, FrameError> {
        let mut share = [0u8; NXMS_V2_SHARE_BYTES];
        let mut commitment = [0u8; NXMS_V2_COMMITMENT_BYTES];
        share.copy_from_slice(&bytes[4..36]);
        commitment.copy_from_slice(&bytes[36..52]);
        let frame = Self {
            revision: bytes[0],
            threshold: bytes[1],
            total_shares: bytes[2],
            coordinate: bytes[3],
            share,
            commitment,
        };
        share.zeroize();
        frame.validate()?;
        let digest = Sha256::digest(&bytes[..52]);
        if !bool::from(digest[..4].ct_eq(&bytes[52..56])) {
            return Err(FrameError::InvalidChecksum);
        }
        Ok(frame)
    }

    fn validate(&self) -> Result<(), FrameError> {
        if self.revision != 2 {
            return Err(FrameError::InvalidRevision);
        }
        if self.threshold < 2 || self.total_shares < self.threshold {
            return Err(FrameError::InvalidThreshold);
        }
        if self.coordinate == 0 || self.coordinate > self.total_shares {
            return Err(FrameError::InvalidCoordinate);
        }
        Ok(())
    }
}

/// Pack exactly 448 frame bits into 41 big-endian 11-bit indices.
/// The final three low-order bits are canonical zero padding.
pub fn encode_41_words(frame: &[u8; NXMS_V2_FRAME_BYTES]) -> [u16; NXMS_V2_WORD_COUNT] {
    let mut words = [0u16; NXMS_V2_WORD_COUNT];
    for bit_index in 0..(NXMS_V2_FRAME_BYTES * 8) {
        let bit = (frame[bit_index / 8] >> (7 - (bit_index % 8))) & 1;
        let word_index = bit_index / NXMS_V2_WORD_BITS;
        let bit_in_word = bit_index % NXMS_V2_WORD_BITS;
        words[word_index] |= (bit as u16) << (NXMS_V2_WORD_BITS - 1 - bit_in_word);
    }
    words
}

/// Decode 41 big-endian 11-bit indices into exactly 56 bytes.
/// Rejects out-of-range indices and non-zero three-bit terminal padding.
pub fn decode_41_words(words: &[u16; NXMS_V2_WORD_COUNT]) -> Result<[u8; NXMS_V2_FRAME_BYTES], FrameError> {
    if words.iter().any(|&word| word >= NXMS_V2_INDEX_LIMIT) {
        return Err(FrameError::InvalidIndex);
    }
    if (words[NXMS_V2_WORD_COUNT - 1] & 0b111) != 0 {
        return Err(FrameError::InvalidPadding);
    }
    let mut bytes = [0u8; NXMS_V2_FRAME_BYTES];
    for bit_index in 0..(NXMS_V2_FRAME_BYTES * 8) {
        let word_index = bit_index / NXMS_V2_WORD_BITS;
        let bit_in_word = bit_index % NXMS_V2_WORD_BITS;
        let bit = (words[word_index] >> (NXMS_V2_WORD_BITS - 1 - bit_in_word)) & 1;
        bytes[bit_index / 8] |= (bit as u8) << (7 - (bit_index % 8));
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample_frame() -> [u8; NXMS_V2_FRAME_BYTES] {
        let mut share = [0u8; NXMS_V2_SHARE_BYTES];
        let mut commitment = [0u8; NXMS_V2_COMMITMENT_BYTES];
        for (i, byte) in share.iter_mut().enumerate() {
            *byte = (i as u8).wrapping_mul(37).wrapping_add(11);
        }
        for (i, byte) in commitment.iter_mut().enumerate() {
            *byte = ((i + NXMS_V2_SHARE_BYTES) as u8).wrapping_mul(37).wrapping_add(11);
        }
        NxmsV2ShareFrame { revision: 2, threshold: 2, total_shares: 3, coordinate: 1, share, commitment }.to_bytes().unwrap()
    }

    #[test]
    fn fixed_frame_is_exactly_56_bytes_and_41_indices() {
        let frame = sample_frame();
        let words = encode_41_words(&frame);
        assert_eq!(words.len(), 41);
        assert_eq!(words, [
            16, 128, 1538, 179, 42, 1514, 1016, 1257, 113, 1238,
            251, 556, 1014, 68, 1739, 896, 1326, 699, 1576, 917,
            1857, 1699, 446, 535, 483, 97, 1367, 1295, 653, 253,
            1169, 430, 1695, 1543, 644, 1656, 1624, 1880, 1150, 18, 1904
        ]);
        assert_eq!(decode_41_words(&words).unwrap(), frame);
        assert_eq!(words[40] & 0b111, 0);
    }

    #[test]
    fn rejects_nonzero_terminal_padding() {
        let mut words = encode_41_words(&sample_frame());
        words[40] |= 1;
        assert_eq!(decode_41_words(&words), Err(FrameError::InvalidPadding));
    }

    #[test]
    fn rejects_indices_outside_2048_word_dictionary() {
        let mut words = encode_41_words(&sample_frame());
        words[7] = 2048;
        assert_eq!(decode_41_words(&words), Err(FrameError::InvalidIndex));
    }

    #[test]
    fn frame_header_and_share_coordinates_are_validated() {
        let mut bytes = sample_frame();
        assert!(NxmsV2ShareFrame::from_bytes(&bytes).is_ok());
        bytes[0] = 1;
        assert_eq!(NxmsV2ShareFrame::from_bytes(&bytes), Err(FrameError::InvalidRevision));
        bytes[0] = 2;
        bytes[3] = 0;
        assert_eq!(NxmsV2ShareFrame::from_bytes(&bytes), Err(FrameError::InvalidCoordinate));
    }

    #[test]
    fn rejects_mutated_frame_checksum() {
        let mut bytes = sample_frame();
        bytes[52] ^= 1;
        assert_eq!(NxmsV2ShareFrame::from_bytes(&bytes), Err(FrameError::InvalidChecksum));
    }

    #[test]
    fn frame_round_trip_preserves_share_and_commitment_bytes() {
        let mut share = [0u8; NXMS_V2_SHARE_BYTES];
        let mut commitment = [0u8; NXMS_V2_COMMITMENT_BYTES];
        for i in 0..share.len() { share[i] = i as u8; }
        for i in 0..commitment.len() { commitment[i] = (255 - i) as u8; }
        let frame = NxmsV2ShareFrame {
            revision: 2, threshold: 3, total_shares: 5, coordinate: 4, share, commitment,
        };
        let bytes = frame.to_bytes().unwrap();
        assert_eq!(NxmsV2ShareFrame::from_bytes(&bytes).unwrap(), frame);
        let words = encode_41_words(&bytes);
        assert_eq!(decode_41_words(&words).unwrap(), bytes);
    }
}
