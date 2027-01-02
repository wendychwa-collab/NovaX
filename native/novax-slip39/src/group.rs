//! Native two-level SLIP-0039 Group / Member Threshold orchestration.
//!
//! Split an already-encrypted 256-bit Master Secret (EMS) across groups and
//! then across members within each group. EMS encryption/decryption belongs
//! to the subsequent cipher phase.

use getrandom::fill as random_fill;
use crate::shamir::{recover_secret, split_secret_with_rng, RawShare, RecoveredSecret, ShamirError};
use crate::share::{Share, ShareError, ShareGroupMetadata, ShareMemberMetadata};
pub use crate::share::ShareMetadata;

const MAX_GROUPS: u8 = 16;
const MAX_MEMBERS_PER_GROUP: u8 = 16;

/// Member threshold and total member-share count for one group.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct GroupConfig {
    /// Number of member shares required to recover this group.
    pub member_threshold: u8,
    /// Number of member shares generated for this group.
    pub member_count: u8,
}

/// Errors from standard two-level Group / Member Threshold processing.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum GroupError {
    /// No groups were supplied or group count exceeds 16.
    InvalidGroupCount,
    /// Recovery was supplied with a number of distinct groups other than the group threshold.
    InvalidRecoveryGroupCount,
    /// A recovery group has a member-share count other than its encoded member threshold.
    InvalidMemberShareCount,
    /// Group threshold is outside 1..=group_count.
    InvalidGroupThreshold,
    /// Member count is outside 1..=16.
    InvalidMemberCount,
    /// Member threshold is outside 1..=member_count.
    InvalidMemberThreshold,
    /// SLIP-0039 prohibits 1-of-N member sharing when N is greater than one.
    MemberThresholdOneWithMultipleShares,
    /// NovaX requires a 32-byte EMS in this profile.
    InvalidEmsLength,
    /// Backup identifier exceeds the standard 15-bit range.
    InvalidIdentifier,
    /// Iteration exponent exceeds the standard four-bit range.
    InvalidIterationExponent,
    /// No mnemonic shares were supplied.
    EmptyShareSet,
    /// More than the standard maximum of 16 groups × 16 member shares were supplied.
    TooManyShares,
    /// Shares do not belong to the same backup.
    MismatchedCommonParameters,
    /// Shares within one group disagree on member threshold.
    MismatchedMemberThreshold,
    /// A member index appears more than once in a group.
    DuplicateMemberIndex,
    /// Too few groups contain enough member shares.
    InsufficientCompleteGroups,
    /// Allocation failed while building an internal collection.
    AllocationFailure,
    /// Underlying standard Shamir operation failed.
    Shamir(ShamirError),
    /// Underlying standard mnemonic share operation failed.
    Share(ShareError),
}

impl From<ShamirError> for GroupError {
    fn from(value: ShamirError) -> Self { Self::Shamir(value) }
}

impl From<ShareError> for GroupError {
    fn from(value: ShareError) -> Self { Self::Share(value) }
}

fn validate_split(
    group_threshold: u8,
    groups: &[GroupConfig],
    metadata: ShareMetadata,
    encrypted_master_secret: &[u8],
) -> Result<(), GroupError> {
    if groups.is_empty() || groups.len() > MAX_GROUPS as usize {
        return Err(GroupError::InvalidGroupCount);
    }
    if group_threshold == 0 || group_threshold as usize > groups.len() {
        return Err(GroupError::InvalidGroupThreshold);
    }
    if metadata.identifier >= (1 << 15) {
        return Err(GroupError::InvalidIdentifier);
    }
    if metadata.iteration_exponent >= 16 {
        return Err(GroupError::InvalidIterationExponent);
    }
    if encrypted_master_secret.len() != 32 {
        return Err(GroupError::InvalidEmsLength);
    }
    for group in groups {
        if group.member_count == 0 || group.member_count > MAX_MEMBERS_PER_GROUP {
            return Err(GroupError::InvalidMemberCount);
        }
        if group.member_threshold == 0 || group.member_threshold > group.member_count {
            return Err(GroupError::InvalidMemberThreshold);
        }
        if group.member_threshold == 1 && group.member_count > 1 {
            return Err(GroupError::MemberThresholdOneWithMultipleShares);
        }
    }
    Ok(())
}

/// Split a 32-byte EMS into standard SLIP-0039 group and member shares.
///
/// Returned values are native Share objects. Convert to mnemonic words only
/// at the controlled local backup-display boundary. This does not encrypt or
/// decrypt the Master Secret.
pub fn split_ems(
    group_threshold: u8,
    groups: &[GroupConfig],
    metadata: ShareMetadata,
    encrypted_master_secret: &[u8],
) -> Result<Vec<Vec<Share>>, GroupError> {
    split_ems_with_rng(
        group_threshold,
        groups,
        metadata,
        encrypted_master_secret,
        &mut |out| random_fill(out).map_err(|_| ShamirError::RandomnessFailure),
    )
}

fn split_ems_with_rng(
    group_threshold: u8,
    groups: &[GroupConfig],
    metadata: ShareMetadata,
    encrypted_master_secret: &[u8],
    fill: &mut impl FnMut(&mut [u8]) -> Result<(), ShamirError>,
) -> Result<Vec<Vec<Share>>, GroupError> {
    validate_split(group_threshold, groups, metadata, encrypted_master_secret)?;

    let group_shares = split_secret_with_rng(
        group_threshold,
        groups.len() as u8,
        encrypted_master_secret,
        fill,
    )?;

    let mut result = Vec::new();
    result.try_reserve_exact(groups.len()).map_err(|_| GroupError::AllocationFailure)?;

    for (group_index, (config, group_share)) in groups.iter().zip(group_shares.iter()).enumerate() {
        let member_shares = split_secret_with_rng(
            config.member_threshold,
            config.member_count,
            group_share.value(),
            fill,
        )?;
        let mut encoded_group = Vec::new();
        encoded_group.try_reserve_exact(member_shares.len()).map_err(|_| GroupError::AllocationFailure)?;

        for member_share in member_shares {
            encoded_group.push(Share::from_parts(
                metadata,
                ShareGroupMetadata {
                    group_index: group_index as u8,
                    group_threshold,
                    group_count: groups.len() as u8,
                },
                ShareMemberMetadata {
                    member_index: member_share.index(),
                    member_threshold: config.member_threshold,
                },
                member_share.into_value(),
            )?);
        }
        result.push(encoded_group);
    }

    Ok(result)
}

/// Recover the EMS from any sufficient set of valid mnemonic shares.
///
/// Enforces the same exact group/member cardinalities as the Trezor reference
/// implementation. Extra groups or extra member shares are rejected, not ignored.
pub fn recover_ems(shares: &[Share]) -> Result<RecoveredSecret, GroupError> {
    if shares.is_empty() {
        return Err(GroupError::EmptyShareSet);
    }
    if shares.len() > (MAX_GROUPS as usize) * (MAX_MEMBERS_PER_GROUP as usize) {
        return Err(GroupError::TooManyShares);
    }

    let first = &shares[0];
    first.validate().map_err(GroupError::Share)?;
    let identifier = first.identifier;
    let extendable = first.extendable;
    let iteration_exponent = first.iteration_exponent;
    let group_threshold = first.group_threshold;
    let group_count = first.group_count;

    let mut grouped: Vec<Vec<&Share>> = Vec::new();
    grouped.try_reserve_exact(group_count as usize).map_err(|_| GroupError::AllocationFailure)?;
    grouped.resize_with(group_count as usize, Vec::new);

    let mut member_thresholds = [None; MAX_GROUPS as usize];
    let mut seen = [[false; MAX_MEMBERS_PER_GROUP as usize]; MAX_GROUPS as usize];

    for share in shares {
        share.validate().map_err(GroupError::Share)?;
        if share.identifier != identifier
            || share.extendable != extendable
            || share.iteration_exponent != iteration_exponent
            || share.group_threshold != group_threshold
            || share.group_count != group_count
        {
            return Err(GroupError::MismatchedCommonParameters);
        }

        let group_index = share.group_index as usize;
        let member_index = share.member_index as usize;
        if let Some(expected) = member_thresholds[group_index] {
            if expected != share.member_threshold {
                return Err(GroupError::MismatchedMemberThreshold);
            }
        } else {
            member_thresholds[group_index] = Some(share.member_threshold);
        }

        if seen[group_index][member_index] {
            return Err(GroupError::DuplicateMemberIndex);
        }
        seen[group_index][member_index] = true;
        grouped[group_index]
            .try_reserve(1)
            .map_err(|_| GroupError::AllocationFailure)?;
        grouped[group_index].push(share);
    }

    let supplied_group_count = grouped.iter().filter(|group| !group.is_empty()).count();
    if supplied_group_count != group_threshold as usize {
        return Err(GroupError::InvalidRecoveryGroupCount);
    }

    let mut recovered_group_shares: Vec<RawShare> = Vec::new();
    recovered_group_shares.try_reserve_exact(group_threshold as usize)
        .map_err(|_| GroupError::AllocationFailure)?;

    for (group_index, group) in grouped.iter_mut().enumerate() {
        if group.is_empty() {
            continue;
        }
        let member_threshold = member_thresholds[group_index]
            .ok_or(GroupError::InvalidMemberShareCount)?;
        if group.len() != member_threshold as usize {
            return Err(GroupError::InvalidMemberShareCount);
        }

        group.sort_by_key(|share| share.member_index);
        let mut member_shares = Vec::new();
        member_shares.try_reserve_exact(group.len())
            .map_err(|_| GroupError::AllocationFailure)?;
        for share in group.iter() {
            member_shares.push(share.to_raw_share());
        }

        let recovered_group = recover_secret(member_threshold, &member_shares)?;
        recovered_group_shares.push(recovered_group.into_raw_share(group_index as u8));
    }

    recover_secret(group_threshold, &recovered_group_shares).map_err(GroupError::from)
}

/// Decode mnemonic strings and recover the EMS without decrypting it.
pub fn recover_ems_from_mnemonics(phrases: &[&str]) -> Result<RecoveredSecret, GroupError> {
    if phrases.is_empty() { return Err(GroupError::EmptyShareSet); }
    if phrases.len() > (MAX_GROUPS as usize) * (MAX_MEMBERS_PER_GROUP as usize) {
        return Err(GroupError::TooManyShares);
    }
    let mut shares = Vec::new();
    shares.try_reserve_exact(phrases.len()).map_err(|_| GroupError::AllocationFailure)?;
    for phrase in phrases {
        shares.push(Share::from_mnemonic(phrase)?);
    }
    recover_ems(&shares)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture_ems() -> [u8; 32] {
        let mut value = [0u8; 32];
        for (index, byte) in value.iter_mut().enumerate() {
            *byte = (index as u8).wrapping_mul(13).wrapping_add(7);
        }
        value
    }

    fn deterministic_rng(counter: &mut u8) -> impl FnMut(&mut [u8]) -> Result<(), ShamirError> + '_ {
        move |out| {
            for byte in out {
                *byte = *counter;
                *counter = counter.wrapping_add(1);
            }
            Ok(())
        }
    }

    fn phrases_for(shares: &[Vec<Share>]) -> Vec<Vec<String>> {
        shares.iter().map(|group| {
            group.iter().map(|share| share.to_mnemonic().unwrap()).collect()
        }).collect()
    }

    #[test]
    fn two_level_recovery_uses_minimum_complete_groups_and_members() {
        let ems = fixture_ems();
        let configs = [
            GroupConfig { member_threshold: 2, member_count: 3 },
            GroupConfig { member_threshold: 2, member_count: 3 },
            GroupConfig { member_threshold: 2, member_count: 3 },
        ];
        let mut counter = 1u8;
        let shares = split_ems_with_rng(
            2, &configs,
            ShareMetadata { identifier: 0x1234, extendable: true, iteration_exponent: 0 },
            &ems, &mut deterministic_rng(&mut counter),
        ).unwrap();
        let phrases = phrases_for(&shares);
        let selected = [
            phrases[0][0].as_str(), phrases[0][2].as_str(),
            phrases[2][0].as_str(), phrases[2][2].as_str(),
        ];
        let recovered = recover_ems_from_mnemonics(&selected).unwrap();
        assert!(recovered.matches(&ems));
    }

    #[test]
    fn group_threshold_one_supports_multiple_groups() {
        let ems = fixture_ems();
        let configs = [
            GroupConfig { member_threshold: 1, member_count: 1 },
            GroupConfig { member_threshold: 1, member_count: 1 },
        ];
        let mut counter = 7u8;
        let shares = split_ems_with_rng(
            1, &configs,
            ShareMetadata { identifier: 42, extendable: false, iteration_exponent: 3 },
            &ems, &mut deterministic_rng(&mut counter),
        ).unwrap();
        let phrases = phrases_for(&shares);
        let recovered = recover_ems_from_mnemonics(&[phrases[1][0].as_str()]).unwrap();
        assert!(recovered.matches(&ems));
    }

    #[test]
    fn groups_can_use_different_member_thresholds() {
        let ems = fixture_ems();
        let configs = [
            GroupConfig { member_threshold: 2, member_count: 3 },
            GroupConfig { member_threshold: 3, member_count: 5 },
            GroupConfig { member_threshold: 1, member_count: 1 },
        ];
        let mut counter = 13u8;
        let shares = split_ems_with_rng(
            2, &configs,
            ShareMetadata { identifier: 0x2345, extendable: true, iteration_exponent: 2 },
            &ems, &mut deterministic_rng(&mut counter),
        ).unwrap();
        let phrases = phrases_for(&shares);
        let selected = [
            phrases[0][0].as_str(), phrases[0][2].as_str(),
            phrases[1][0].as_str(), phrases[1][2].as_str(), phrases[1][4].as_str(),
        ];
        let recovered = recover_ems_from_mnemonics(&selected).unwrap();
        assert!(recovered.matches(&ems));
    }


    #[test]
    fn insufficient_complete_groups_are_rejected() {
        let ems = fixture_ems();
        let configs = [
            GroupConfig { member_threshold: 2, member_count: 3 },
            GroupConfig { member_threshold: 2, member_count: 3 },
            GroupConfig { member_threshold: 2, member_count: 3 },
        ];
        let mut counter = 17u8;
        let shares = split_ems_with_rng(
            2, &configs,
            ShareMetadata { identifier: 99, extendable: true, iteration_exponent: 1 },
            &ems, &mut deterministic_rng(&mut counter),
        ).unwrap();
        let phrases = phrases_for(&shares);
        let selected = [
            phrases[0][0].as_str(), phrases[1][0].as_str(),
            phrases[1][1].as_str(), phrases[2][2].as_str(),
        ];
        assert_eq!(
            recover_ems_from_mnemonics(&selected).err(),
            Some(GroupError::InvalidRecoveryGroupCount)
        );
    }

    #[test]
    fn duplicate_member_indices_are_rejected() {
        let ems = fixture_ems();
        let configs = [GroupConfig { member_threshold: 2, member_count: 3 }];
        let mut counter = 29u8;
        let shares = split_ems_with_rng(
            1, &configs,
            ShareMetadata { identifier: 7, extendable: true, iteration_exponent: 0 },
            &ems, &mut deterministic_rng(&mut counter),
        ).unwrap();
        let phrase = shares[0][0].to_mnemonic().unwrap();
        assert_eq!(
            recover_ems_from_mnemonics(&[&phrase, &phrase]).err(),
            Some(GroupError::DuplicateMemberIndex)
        );
    }

    #[test]
    fn mixed_backup_identifiers_are_rejected() {
        let ems = fixture_ems();
        let configs = [GroupConfig { member_threshold: 2, member_count: 3 }];
        let mut counter_a = 41u8;
        let mut counter_b = 91u8;
        let a = split_ems_with_rng(
            1, &configs,
            ShareMetadata { identifier: 8, extendable: true, iteration_exponent: 0 },
            &ems, &mut deterministic_rng(&mut counter_a),
        ).unwrap();
        let b = split_ems_with_rng(
            1, &configs,
            ShareMetadata { identifier: 9, extendable: true, iteration_exponent: 0 },
            &ems, &mut deterministic_rng(&mut counter_b),
        ).unwrap();
        let phrase_a = a[0][0].to_mnemonic().unwrap();
        let phrase_b = b[0][0].to_mnemonic().unwrap();
        assert_eq!(
            recover_ems_from_mnemonics(&[&phrase_a, &phrase_b]).err(),
            Some(GroupError::MismatchedCommonParameters)
        );
    }

    #[test]
    fn invalid_group_and_member_profiles_are_rejected() {
        let ems = fixture_ems();
        let metadata = ShareMetadata { identifier: 1, extendable: true, iteration_exponent: 0 };
        let mut counter = 3u8;
        assert_eq!(
            split_ems_with_rng(0, &[GroupConfig { member_threshold: 1, member_count: 1 }],
                metadata, &ems, &mut deterministic_rng(&mut counter)).err(),
            Some(GroupError::InvalidGroupThreshold)
        );
        assert_eq!(
            split_ems_with_rng(1, &[], metadata, &ems,
                &mut deterministic_rng(&mut counter)).err(),
            Some(GroupError::InvalidGroupCount)
        );
        assert_eq!(
            split_ems_with_rng(1, &[GroupConfig { member_threshold: 1, member_count: 2 }],
                metadata, &ems, &mut deterministic_rng(&mut counter)).err(),
            Some(GroupError::MemberThresholdOneWithMultipleShares)
        );
        assert_eq!(
            split_ems_with_rng(1, &[GroupConfig { member_threshold: 3, member_count: 2 }],
                metadata, &ems, &mut deterministic_rng(&mut counter)).err(),
            Some(GroupError::InvalidMemberThreshold)
        );
    }

    fn combinations(n: usize, k: usize) -> Vec<Vec<usize>> {
        fn visit(
            n: usize,
            k: usize,
            start: usize,
            current: &mut Vec<usize>,
            output: &mut Vec<Vec<usize>>,
        ) {
            if current.len() == k {
                output.push(current.clone());
                return;
            }
            for index in start..n {
                current.push(index);
                visit(n, k, index + 1, current, output);
                current.pop();
            }
        }

        let mut output = Vec::new();
        visit(n, k, 0, &mut Vec::new(), &mut output);
        output
    }

    #[test]
    fn every_member_threshold_subset_recovers_across_mixed_group_profiles() {
        // Three groups use different member thresholds/counts. Every pair of
        // complete groups and every threshold-sized member subset is tested.
        let ems = fixture_ems();
        let configs = [
            GroupConfig { member_threshold: 2, member_count: 3 },
            GroupConfig { member_threshold: 3, member_count: 5 },
            GroupConfig { member_threshold: 5, member_count: 8 },
        ];
        let mut counter = 101u8;
        let shares = split_ems_with_rng(
            2,
            &configs,
            ShareMetadata { identifier: 0x3456, extendable: true, iteration_exponent: 1 },
            &ems,
            &mut deterministic_rng(&mut counter),
        ).unwrap();

        let group_pairs = combinations(3, 2);
        let member_sets: Vec<Vec<Vec<usize>>> = configs
            .iter()
            .map(|config| combinations(config.member_count as usize, config.member_threshold as usize))
            .collect();

        let mut tested = 0usize;
        for pair in group_pairs {
            for left in &member_sets[pair[0]] {
                for right in &member_sets[pair[1]] {
                    let mut selected = Vec::new();
                    for &index in left {
                        selected.push(shares[pair[0]][index].to_mnemonic().unwrap());
                    }
                    for &index in right {
                        selected.push(shares[pair[1]][index].to_mnemonic().unwrap());
                    }
                    let refs: Vec<&str> = selected.iter().map(String::as_str).collect();
                    let recovered = recover_ems_from_mnemonics(&refs).unwrap();
                    assert!(recovered.matches(&ems), "failed group pair {:?}, member sets {:?}/{:?}", pair, left, right);
                    tested += 1;
                }
            }
        }
        assert_eq!(tested, 758);
    }

    #[test]
    fn every_approved_member_profile_recovers_from_each_threshold_subset() {
        let ems = fixture_ems();
        for (threshold, count) in [(1, 1), (2, 2), (2, 3), (3, 3), (3, 5), (5, 5), (5, 8), (8, 8)] {
            let configs = [
                GroupConfig { member_threshold: threshold, member_count: count },
                GroupConfig { member_threshold: threshold, member_count: count },
            ];
            let mut counter = threshold.wrapping_mul(17).wrapping_add(count);
            let shares = split_ems_with_rng(
                2,
                &configs,
                ShareMetadata { identifier: 0x4567, extendable: false, iteration_exponent: 0 },
                &ems,
                &mut deterministic_rng(&mut counter),
            ).unwrap();
            let subsets = combinations(count as usize, threshold as usize);
            for left in &subsets {
                for right in &subsets {
                    let mut selected = Vec::new();
                    for &index in left {
                        selected.push(shares[0][index].to_mnemonic().unwrap());
                    }
                    for &index in right {
                        selected.push(shares[1][index].to_mnemonic().unwrap());
                    }
                    let refs: Vec<&str> = selected.iter().map(String::as_str).collect();
                    let recovered = recover_ems_from_mnemonics(&refs).unwrap();
                    assert!(recovered.matches(&ems), "profile {threshold}/{count}, subsets {:?}/{:?}", left, right);
                }
            }
        }
    }

    #[test]
    fn inconsistent_member_threshold_within_one_group_is_rejected() {
        let ems = fixture_ems();
        let metadata = ShareMetadata { identifier: 0x2222, extendable: true, iteration_exponent: 0 };
        let mut counter_a = 5u8;
        let mut counter_b = 77u8;
        let a = split_ems_with_rng(
            1,
            &[GroupConfig { member_threshold: 2, member_count: 3 }],
            metadata,
            &ems,
            &mut deterministic_rng(&mut counter_a),
        ).unwrap();
        let b = split_ems_with_rng(
            1,
            &[GroupConfig { member_threshold: 3, member_count: 5 }],
            metadata,
            &ems,
            &mut deterministic_rng(&mut counter_b),
        ).unwrap();
        let first = a[0][0].to_mnemonic().unwrap();
        let second = b[0][1].to_mnemonic().unwrap();
        assert_eq!(
            recover_ems_from_mnemonics(&[&first, &second]).err(),
            Some(GroupError::MismatchedMemberThreshold)
        );
    }

    #[test]
    fn mismatched_group_threshold_and_group_count_are_rejected() {
        let ems = fixture_ems();
        let metadata = ShareMetadata { identifier: 0x3333, extendable: false, iteration_exponent: 0 };
        let mut counter_a = 11u8;
        let mut counter_b = 91u8;
        let two_groups = split_ems_with_rng(
            1,
            &[
                GroupConfig { member_threshold: 1, member_count: 1 },
                GroupConfig { member_threshold: 1, member_count: 1 },
            ],
            metadata,
            &ems,
            &mut deterministic_rng(&mut counter_a),
        ).unwrap();
        let three_groups = split_ems_with_rng(
            1,
            &[
                GroupConfig { member_threshold: 1, member_count: 1 },
                GroupConfig { member_threshold: 1, member_count: 1 },
                GroupConfig { member_threshold: 1, member_count: 1 },
            ],
            metadata,
            &ems,
            &mut deterministic_rng(&mut counter_b),
        ).unwrap();
        let a = two_groups[0][0].to_mnemonic().unwrap();
        let b = three_groups[1][0].to_mnemonic().unwrap();
        assert_eq!(
            recover_ems_from_mnemonics(&[&a, &b]).err(),
            Some(GroupError::MismatchedCommonParameters)
        );
    }

    #[test]
    fn share_input_is_bounded_to_standard_maximum() {
        assert_eq!(recover_ems(&[]).err(), Some(GroupError::EmptyShareSet));
        let phrases = vec!["not a share"; 257];
        assert_eq!(
            recover_ems_from_mnemonics(&phrases).err(),
            Some(GroupError::TooManyShares)
        );
    }

}
