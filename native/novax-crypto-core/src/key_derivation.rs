//! Compatibility facade for the shared NovaX five-chain derivation crate.

pub use novax_key_derivation::{
    derive_public_address, DerivationChain, DerivationError, DerivationNetwork,
};
