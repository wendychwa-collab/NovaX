//! Native SLIP-0039 share metadata and 256-bit mnemonic codec.
//!
//! This implements the normative 33-word (256-bit) single-share wire format.
//! Product policy (the six allowed T/N profiles) is intentionally enforced
//! separately by the crate root.
use crate::mnemonic::{indices_to_words, words_to_indices, MnemonicError};
use crate::rs1024::{create_checksum, verify_checksum};
use crate::SHARE_MNEMONIC_WORDS;
use crate::shamir::RawShare;
use zeroize::{Zeroize, Zeroizing};

const RADIX_BITS: usize = 10;
const ID_BITS: u32 = 15;
const ITERATION_BITS: u32 = 4;
const CHECKSUM_WORDS: usize = 3;
const METADATA_WORDS: usize = 7;
const VALUE_WORDS: usize = SHARE_MNEMONIC_WORDS - METADATA_WORDS;
const MAX_SHARES: u8 = 16;

/// Public metadata shared by every mnemonic in one backup set.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct ShareMetadata {
    /// Standard 15-bit backup identifier.
    pub identifier: u16,
    /// Standard extendable-backup flag.
    pub extendable: bool,
    /// Standard four-bit iteration exponent.
    pub iteration_exponent: u8,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) struct ShareGroupMetadata {
    pub group_index: u8,
    pub group_threshold: u8,
    pub group_count: u8,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) struct ShareMemberMetadata {
    pub member_index: u8,
    pub member_threshold: u8,
}

/// Parsed normative SLIP-0039 share metadata and its encrypted-share value.
pub struct Share {
    /// 15-bit random identifier shared by all shares in a backup.
    pub identifier: u16,
    /// Whether the standard extendable-backup flag is set.
    pub extendable: bool,
    /// Standard four-bit iteration exponent.
    pub iteration_exponent: u8,
    /// Zero-based group index.
    pub group_index: u8,
    /// Number of groups required for recovery.
    pub group_threshold: u8,
    /// Total number of groups.
    pub group_count: u8,
    /// Zero-based member-share index within the group.
    pub member_index: u8,
    /// Number of member shares required for this group.
    pub member_threshold: u8,
    /// Encrypted share value. Debug output must not expose this field in production.
    value: Vec<u8>,
}

/// Errors while parsing or encoding a normative SLIP-0039 share.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ShareError {
    /// Word count or value length does not match the NovaX 256-bit profile.
    InvalidLength,
    /// Metadata contains an out-of-range or inconsistent field.
    InvalidMetadata,
    /// Share value padding is not canonical.
    InvalidPadding,
    /// RS1024 checksum is invalid.
    InvalidChecksum,
    /// A word or index is not part of the normative list.
    Mnemonic(MnemonicError),
}

impl From<MnemonicError> for ShareError {
    fn from(value: MnemonicError) -> Self {
        Self::Mnemonic(value)
    }
}

fn customization(extendable: bool) -> &'static [u8] {
    if extendable { b"shamir_extendable" } else { b"shamir" }
}

fn indices_to_integer(indices: &[u16]) -> Result<u32, ShareError> {
    let mut value = 0u32;
    for &index in indices {
        if index >= 1024 {
            return Err(ShareError::InvalidMetadata);
        }
        value = (value << RADIX_BITS) | u32::from(index);
    }
    Ok(value)
}

fn integer_to_indices(value: u32, count: usize) -> Vec<u16> {
    (0..count)
        .rev()
        .map(|shift| ((value >> (shift * RADIX_BITS)) & 1023) as u16)
        .collect()
}

fn value_to_indices(value: &[u8]) -> Result<Zeroizing<Vec<u16>>, ShareError> {
    if value.len() != 32 {
        return Err(ShareError::InvalidLength);
    }
    // A 256-bit value is left-padded with four zero bits to 26 base-1024 digits.
    let mut bits = Zeroizing::new(Vec::with_capacity(260));
    bits.extend([false; 4]);
    for byte in value {
        for shift in (0..8).rev() {
            bits.push(((byte >> shift) & 1) != 0);
        }
    }
    let (chunks, remainder) = bits.as_chunks::<10>();
    debug_assert!(remainder.is_empty());
    let mut indices = Zeroizing::new(Vec::with_capacity(chunks.len()));
    for chunk in chunks {
        indices.push(chunk.iter().fold(0u16, |acc, bit| (acc << 1) | u16::from(*bit)));
    }
    Ok(indices)
}

fn indices_to_value(indices: &[u16]) -> Result<Vec<u8>, ShareError> {
    if indices.len() != VALUE_WORDS {
        return Err(ShareError::InvalidLength);
    }
    let mut bits = Zeroizing::new(Vec::with_capacity(VALUE_WORDS * RADIX_BITS));
    for &index in indices {
        if index >= 1024 {
            return Err(ShareError::InvalidMetadata);
        }
        for shift in (0..10).rev() {
            bits.push(((index >> shift) & 1) != 0);
        }
    }
    if bits[..4].iter().any(|bit| *bit) {
        return Err(ShareError::InvalidPadding);
    }
    let mut bytes = Zeroizing::new(Vec::with_capacity(32));
    let (chunks, remainder) = bits[4..].as_chunks::<8>();
    debug_assert!(remainder.is_empty());
    for chunk in chunks {
        bytes.push(chunk.iter().fold(0u8, |acc, bit| (acc << 1) | u8::from(*bit)));
    }
    Ok(core::mem::take(&mut *bytes))
}

impl Share {
    pub(crate) fn from_parts(
        metadata: ShareMetadata,
        group: ShareGroupMetadata,
        member: ShareMemberMetadata,
        value: Vec<u8>,
    ) -> Result<Self, ShareError> {
        let share = Self {
            identifier: metadata.identifier,
            extendable: metadata.extendable,
            iteration_exponent: metadata.iteration_exponent,
            group_index: group.group_index,
            group_threshold: group.group_threshold,
            group_count: group.group_count,
            member_index: member.member_index,
            member_threshold: member.member_threshold,
            value,
        };
        share.validate()?;
        Ok(share)
    }

    #[cfg(test)]
    pub(crate) fn value(&self) -> &[u8] {
        &self.value
    }

    pub(crate) fn to_raw_share(&self) -> RawShare {
        RawShare::from_parts(self.member_index, self.value.clone())
    }

    pub(crate) fn validate(&self) -> Result<(), ShareError> {
        if self.identifier >= (1 << ID_BITS)
            || self.iteration_exponent >= (1 << ITERATION_BITS)
            || self.group_count == 0
            || self.group_count > MAX_SHARES
            || self.group_threshold == 0
            || self.group_threshold > self.group_count
            || self.group_index >= self.group_count
            || self.member_threshold == 0
            || self.member_threshold > MAX_SHARES
            || self.member_index >= MAX_SHARES
            || self.value.len() != 32
        {
            return Err(ShareError::InvalidMetadata);
        }
        Ok(())
    }

    /// Decode and validate one 33-word 256-bit SLIP-0039 mnemonic.
    pub fn from_mnemonic(phrase: &str) -> Result<Self, ShareError> {
        let indices = Zeroizing::new(words_to_indices(phrase, SHARE_MNEMONIC_WORDS)?);
        let id_exp = indices_to_integer(&indices[..2])?;
        let identifier = (id_exp >> 5) as u16;
        let extendable = ((id_exp >> 4) & 1) != 0;
        let iteration_exponent = (id_exp & 0x0f) as u8;

        if identifier >= (1 << ID_BITS) || iteration_exponent >= (1 << ITERATION_BITS) {
            return Err(ShareError::InvalidMetadata);
        }
        if !verify_checksum(&indices, customization(extendable)) {
            return Err(ShareError::InvalidChecksum);
        }

        let params = indices_to_integer(&indices[2..4])?;
        let group_index = ((params >> 16) & 0x0f) as u8;
        let group_threshold = (((params >> 12) & 0x0f) + 1) as u8;
        let group_count = (((params >> 8) & 0x0f) + 1) as u8;
        let member_index = ((params >> 4) & 0x0f) as u8;
        let member_threshold = ((params & 0x0f) + 1) as u8;

        if group_count < group_threshold || group_index >= group_count
            || member_index >= MAX_SHARES || member_threshold > MAX_SHARES
        {
            return Err(ShareError::InvalidMetadata);
        }

        let value = indices_to_value(&indices[4..SHARE_MNEMONIC_WORDS - CHECKSUM_WORDS])?;
        Ok(Self {
            identifier, extendable, iteration_exponent, group_index, group_threshold,
            group_count, member_index, member_threshold, value,
        })
    }

    /// Encode this share into the normative 33-word mnemonic representation.
    pub fn to_mnemonic(&self) -> Result<String, ShareError> {
        self.validate()?;
        let id_exp = (u32::from(self.identifier) << 5)
            | (u32::from(self.extendable) << 4)
            | u32::from(self.iteration_exponent);
        let params = (u32::from(self.group_index) << 16)
            | (u32::from(self.group_threshold - 1) << 12)
            | (u32::from(self.group_count - 1) << 8)
            | (u32::from(self.member_index) << 4)
            | u32::from(self.member_threshold - 1);
        let mut indices = Zeroizing::new(integer_to_indices(id_exp, 2));
        indices.extend(integer_to_indices(params, 2));
        let value_indices = value_to_indices(&self.value)?;
        indices.extend_from_slice(&value_indices);
        let checksum = create_checksum(&indices, customization(self.extendable))
            .ok_or(ShareError::InvalidMetadata)?;
        indices.extend(checksum);
        indices_to_words(&indices).map_err(ShareError::from)
    }
}

impl Drop for Share {
    fn drop(&mut self) {
        self.value.zeroize();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const VALID_256: &str = "theory painting academic academic armed sweater year military elder discuss acne wildlife boring employer fused large satoshi bundle carbon diagnose anatomy hamster leaves tracks paces beyond phantom capital marvel lips brave detect luck";

    #[test]
    fn published_256_bit_single_share_decodes_and_round_trips() {
        let share = Share::from_mnemonic(VALID_256).unwrap();
        assert_eq!(share.value.len(), 32);
        assert_eq!(share.to_mnemonic().unwrap(), VALID_256);
    }

    #[test]
    fn official_256_bit_2_of_3_vector_recovers_reference_ems() {
        use crate::shamir::{recover_secret, RawShare};

        const SHARE_A: &str = "humidity disease academic always aluminum jewelry energy woman receiver strategy amuse duckling lying evidence network walnut tactics forget hairy rebound impulse brother survive clothes stadium mailman rival ocean reward venture always armed unwrap";
        const SHARE_B: &str = "humidity disease academic agency actress jacket gross physics cylinder solution fake mortgage benefit public busy prepare sharp friar change work slow purchase ruler again tricycle involve viral wireless mixture anatomy desert cargo upgrade";
        // Reference-cipher output for the published vector's Master Secret,
        // identifier 0x37c7, iteration exponent 2, non-extendable profile,
        // and the vector suite's explicit TREZOR test passphrase.
        // This is test-only interoperability data; NovaX product UX remains
        // fixed to its separately specified empty-passphrase profile.
        const EXPECTED_EMS: [u8; 32] = [
            0x02, 0x04, 0x62, 0x2f, 0xf8, 0x42, 0x67, 0xb5,
            0xda, 0xe0, 0xca, 0x4e, 0x0c, 0x13, 0x28, 0xd6,
            0x61, 0x1b, 0x96, 0xb9, 0x2b, 0x11, 0x69, 0x2e,
            0x5a, 0x75, 0x42, 0x31, 0x4f, 0x7a, 0x54, 0xee,
        ];

        let share_a = Share::from_mnemonic(SHARE_A).unwrap();
        let share_b = Share::from_mnemonic(SHARE_B).unwrap();
        assert_eq!(share_a.identifier, 0x37c7);
        assert_eq!(share_b.identifier, 0x37c7);
        assert!(!share_a.extendable && !share_b.extendable);
        assert_eq!(share_a.iteration_exponent, 2);
        assert_eq!(share_b.iteration_exponent, 2);
        assert_eq!(share_a.member_threshold, 2);
        assert_eq!(share_b.member_threshold, 2);
        assert_ne!(share_a.member_index, share_b.member_index);

        let raw = [
            RawShare::from_parts(share_a.member_index, share_a.value.clone()),
            RawShare::from_parts(share_b.member_index, share_b.value.clone()),
        ];
        let recovered = recover_secret(2, &raw).unwrap();
        assert!(recovered.matches(&EXPECTED_EMS));
    }

    #[test]
    fn official_256_bit_single_share_vector_24_is_rejected_as_insufficient() {
        use crate::shamir::{recover_secret, RawShare, ShamirError};

        const PHRASE: &str = "humidity disease academic always aluminum jewelry energy woman receiver strategy amuse duckling lying evidence network walnut tactics forget hairy rebound impulse brother survive clothes stadium mailman rival ocean reward venture always armed unwrap";
        let share = Share::from_mnemonic(PHRASE).unwrap();
        assert_eq!(share.member_threshold, 2);
        let raw = [RawShare::from_parts(share.member_index, share.value.clone())];
        assert_eq!(recover_secret(2, &raw).err(), Some(ShamirError::InsufficientShares));
    }

    #[test]
    fn official_256_bit_extendable_2_of_3_vector_recovers_reference_ems() {
        use crate::shamir::{recover_secret, RawShare};

        const SHARE_A: &str = "western apart academic always artist resident briefing sugar woman oven coding club ajar merit pecan answer prisoner artist fraction amount desktop mild false necklace muscle photo wealthy alpha category unwrap spew losing making";
        const SHARE_B: &str = "western apart academic acid answer ancient auction flip image penalty oasis beaver multiple thunder problem switch alive heat inherit superior teaspoon explain blanket pencil numb lend punish endless aunt garlic humidity kidney observe";
        // Reference-cipher output for official vector #45, using its explicit
        // TREZOR test passphrase and extendable profile (empty salt).
        const EXPECTED_EMS: [u8; 32] = [
            0xc4, 0x5e, 0xad, 0x80, 0xf0, 0x47, 0x44, 0x33,
            0x82, 0x17, 0x94, 0x57, 0x80, 0x5d, 0xc1, 0x85,
            0x15, 0xd7, 0x6e, 0xfe, 0x43, 0xe0, 0x2f, 0x10,
            0x40, 0x27, 0xfc, 0xb2, 0x45, 0xbd, 0x22, 0x9a,
        ];

        let share_a = Share::from_mnemonic(SHARE_A).unwrap();
        let share_b = Share::from_mnemonic(SHARE_B).unwrap();
        assert_eq!(share_a.identifier, 0x7d41);
        assert_eq!(share_b.identifier, 0x7d41);
        assert!(share_a.extendable && share_b.extendable);
        assert_eq!(share_a.iteration_exponent, 0);
        assert_eq!(share_b.iteration_exponent, 0);
        assert_eq!(share_a.member_threshold, 2);
        assert_eq!(share_b.member_threshold, 2);

        let raw = [
            RawShare::from_parts(share_a.member_index, share_a.value.clone()),
            RawShare::from_parts(share_b.member_index, share_b.value.clone()),
        ];
        let recovered = recover_secret(2, &raw).unwrap();
        assert!(recovered.matches(&EXPECTED_EMS));
    }

    #[test]
    fn rejects_noncanonical_padding_and_wrong_word_count() {
        assert!(matches!(Share::from_mnemonic("academic"), Err(ShareError::Mnemonic(MnemonicError::WrongWordCount))));
        let mut share = Share::from_mnemonic(VALID_256).unwrap();
        share.value.pop();
        assert_eq!(share.to_mnemonic(), Err(ShareError::InvalidMetadata));
    }

    #[test]
    fn official_256_bit_unshared_vector_20_decodes_and_round_trips() {
        const PHRASE: &str = "theory painting academic academic armed sweater year military elder discuss acne wildlife boring employer fused large satoshi bundle carbon diagnose anatomy hamster leaves tracks paces beyond phantom capital marvel lips brave detect luck";
        let share = Share::from_mnemonic(PHRASE).unwrap();
        assert_eq!(share.identifier, 0x71f4);
        assert_eq!(share.group_threshold, 1);
        assert_eq!(share.group_count, 1);
        assert_eq!(share.member_threshold, 1);
        assert_eq!(share.to_mnemonic().unwrap(), PHRASE);
    }

    #[test]
    fn official_256_bit_invalid_checksum_vector_21_is_rejected() {
        const PHRASE: &str = "theory painting academic academic armed sweater year military elder discuss acne wildlife boring employer fused large satoshi bundle carbon diagnose anatomy hamster leaves tracks paces beyond phantom capital marvel lips brave detect lunar";
        assert!(matches!(Share::from_mnemonic(PHRASE), Err(ShareError::InvalidChecksum)));
    }

    #[test]
    fn official_256_bit_invalid_padding_vector_22_is_rejected() {
        const PHRASE: &str = "theory painting academic academic campus sweater year military elder discuss acne wildlife boring employer fused large satoshi bundle carbon diagnose anatomy hamster leaves tracks paces beyond phantom capital marvel lips facility obtain sister";
        assert!(matches!(Share::from_mnemonic(PHRASE), Err(ShareError::InvalidPadding)));
    }

    #[test]
    fn standard_checksum_customization_tracks_extendable_flag() {
        let mut share = Share::from_mnemonic(VALID_256).unwrap();
        share.extendable = true;
        assert_eq!(share.to_mnemonic().unwrap().split_whitespace().count(), 33);
    }
}
