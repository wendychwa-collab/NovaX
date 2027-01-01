/**
 * JavaScript Shamir is intentionally not an implementation path for NovaX.
 * This module remains as a fail-closed compatibility boundary while the
 * reviewed Rust implementation and native bindings are being built.
 * No JavaScript, WDK or Worklet fallback may create or restore Vault shares.
 */
const unavailable = () => {
  throw new Error('NovaX Vault Shamir V2 is unavailable: the reviewed native Rust engine is not implemented')
}

export async function createVaultShamirV2() { return unavailable() }
export async function restoreVaultShamirV2() { return unavailable() }
export function getVaultShareSetPublicMetadata() { return unavailable() }
