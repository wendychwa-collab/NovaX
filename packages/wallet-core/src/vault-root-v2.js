/**
 * JavaScript must never generate, reconstruct, hash or clear a Vault root.
 * The reviewed native Rust engine owns the complete Vault root lifecycle.
 * This module is a fail-closed compatibility boundary only.
 */
const unavailable = () => {
  throw new Error('NovaX Vault root operations are unavailable outside the native Rust engine')
}

export const NOVAX_VAULT_ROOT_VERSION = 2
export const NOVAX_VAULT_ROOT_BYTES = 32
export function generateVaultRootV2() { return unavailable() }
export function createVaultRootCommitmentV2() { return unavailable() }
export function verifyVaultRootCommitmentV2() { return unavailable() }
export function clearVaultRootV2() { return unavailable() }
export function exportVaultRootV2() { return unavailable() }
