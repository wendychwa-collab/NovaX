/**
 * Vault-only public entry points.
 * No ordinary BIP-39 phrase generation, validation, import or restore exists.
 * Vault creation/restoration remains disabled until the reviewed native engine
 * and original NXMS V2 k-of-n protocol pass all release gates.
 */
export async function createVault() {
  throw new Error('NovaX Vault creation is disabled pending the reviewed native NXMS V2 Shamir engine')
}

export async function unlockVault() {
  throw new Error('NovaX Vault restoration is disabled; only original NXMS V2 k-of-n shares may restore it after native acceptance')
}
