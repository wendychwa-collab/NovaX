//! Slipcore: NovaX-owned Rust native core implementing normative SLIP-0039 primitives.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

/// Strict SLIP-0039 mnemonic word/index conversion.
pub mod mnemonic;
/// Normative SLIP-0039 EMS encryption and decryption.
pub mod ems;
/// SLIP-0039 RS1024 checksum primitives.
pub mod rs1024;
/// Native GF(256) Shamir split and recovery primitives.
pub mod shamir;
/// Native SLIP-0039 share metadata and 256-bit mnemonic codec.
pub mod share;
/// Native two-level SLIP-0039 group/member threshold orchestration.
pub mod group;
/// Native-only Vault creation and recovery sessions.
pub mod vault;

/// NovaX supports only 256-bit SLIP-0039 Master Secrets in the first profile.
pub const MASTER_SECRET_BYTES: usize = 32;
/// A 256-bit SLIP-0039 share is encoded as exactly 33 mnemonic words.
pub const SHARE_MNEMONIC_WORDS: usize = 33;
/// NovaX product policy: use the standard empty Passphrase profile only.
pub const PRODUCT_PASSPHRASE: &[u8] = b"";

/// A permitted NovaX member threshold / total-share combination.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct ShareProfile {
    threshold: u8,
    total: u8,
}

impl ShareProfile {
    /// Construct a profile only when it is in NovaX's explicit allowlist.
    pub const fn new(threshold: u8, total: u8) -> Option<Self> {
        match (threshold, total) {
            (1, 1) | (2, 2) | (2, 3) | (3, 3) | (3, 5) | (5, 5) | (5, 8) | (8, 8) => {
                Some(Self { threshold, total })
            }
            _ => None,
        }
    }

    /// Minimum number of shares required for recovery.
    pub const fn threshold(self) -> u8 {
        self.threshold
    }

    /// Total number of shares generated.
    pub const fn total(self) -> u8 {
        self.total
    }

    /// Whether creation/configuration requires NovaX Pro.
    pub const fn requires_pro(self) -> bool {
        matches!(
            (self.threshold, self.total),
            (3, 5) | (5, 5) | (5, 8) | (8, 8)
        )
    }

    /// Check entitlement for creation/configuration.
    ///
    /// Recovery of an existing profile must not call this method: subscription
    /// expiry must never prevent standards-compliant recovery.
    pub const fn authorize_creation(self, has_pro: bool) -> Result<(), ProfileError> {
        if self.requires_pro() && !has_pro {
            Err(ProfileError::ProRequired)
        } else {
            Ok(())
        }
    }
}

/// Errors from NovaX product-profile validation.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ProfileError {
    /// The threshold/total combination is not one of the eight approved profiles.
    UnsupportedProfile,
    /// NovaX Pro is required to create/configure this profile.
    ProRequired,
}

/// Validate a profile for new Vault creation.
pub const fn validate_creation(
    threshold: u8,
    total: u8,
    has_pro: bool,
) -> Result<ShareProfile, ProfileError> {
    let profile = match ShareProfile::new(threshold, total) {
        Some(profile) => profile,
        None => return Err(ProfileError::UnsupportedProfile),
    };
    match profile.authorize_creation(has_pro) {
        Ok(()) => Ok(profile),
        Err(error) => Err(error),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_eight_profiles_are_accepted() {
        let allowed = [(1, 1), (2, 2), (2, 3), (3, 3), (3, 5), (5, 5), (5, 8), (8, 8)];
        for (threshold, total) in allowed {
            assert!(ShareProfile::new(threshold, total).is_some());
        }
        for (threshold, total) in [
            (2, 4),
            (3, 4),
            (4, 5),
            (4, 8),
            (6, 8),
            (7, 8),
            (9, 9),
            (0, 3),
            (3, 0),
        ] {
            assert_eq!(ShareProfile::new(threshold, total), None);
        }
    }

    #[test]
    fn pro_boundary_starts_at_three_of_five() {
        assert!(!ShareProfile::new(2, 3).unwrap().requires_pro());
        assert!(!ShareProfile::new(3, 3).unwrap().requires_pro());
        for profile in [(3, 5), (5, 5), (5, 8), (8, 8)] {
            assert!(
                ShareProfile::new(profile.0, profile.1)
                    .unwrap()
                    .requires_pro()
            );
        }
    }

    #[test]
    fn creation_requires_pro_only_for_four_higher_profiles() {
        assert!(validate_creation(2, 3, false).is_ok());
        assert!(validate_creation(3, 3, false).is_ok());
        for profile in [(3, 5), (5, 5), (5, 8), (8, 8)] {
            assert_eq!(
                validate_creation(profile.0, profile.1, false),
                Err(ProfileError::ProRequired)
            );
            assert!(validate_creation(profile.0, profile.1, true).is_ok());
        }
    }

    #[test]
    fn standard_profile_constants_are_fixed() {
        assert_eq!(MASTER_SECRET_BYTES, 32);
        assert_eq!(SHARE_MNEMONIC_WORDS, 33);
        assert!(PRODUCT_PASSPHRASE.is_empty());
    }
}
