/**
 * Universal NovaX Vault security policy.
 * Applies to every k-of-n Vault profile, current or future.
 * This module is policy enforcement only; it is not a cryptographic primitive.
 */
export const NOVAX_VAULT_POLICY_VERSION = 2
export const NOVAX_VAULT_POLICY = Object.freeze({
  mnemonicScheme: 'NOVAX-NXMS-2',
  dictionaryId: 'novax-nxms2-en-2048-v2',
  recoveryCredential: 'original-vault-share-mnemonics-only',
  ordinaryBip39MayRestoreVault: false,
  alternateRecoveryCredentialsAllowed: false,
  hmacCapsuleMayRestoreVault: false,
  exportSecretsAfterBackup: false,
  exportRootSecret: false,
  exportPrivateKeys: false,
  exportOrdinaryMnemonicFromVault: false,
  addressEqualityRequiredForRecovery: true,
  recoveryAddressChains: Object.freeze(['ethereum', 'bnb', 'tron', 'bitcoin', 'solana']),
  requireSameVaultShareSet: true,
  requireUniqueShareIndexes: true,
  requireOriginalThreshold: true
})

export function assertVaultThreshold(threshold, totalShares) {
  if (!Number.isSafeInteger(threshold) || !Number.isSafeInteger(totalShares) ||
      threshold < 2 || totalShares < threshold || totalShares > 255) {
    throw new Error('Invalid Vault k-of-n threshold')
  }
  return Object.freeze({ threshold, totalShares })
}

export function assertVaultRestoreShares(shares) {
  if (!Array.isArray(shares) || shares.length === 0) {
    throw new Error('Original Vault share mnemonics are required')
  }
  const first = shares[0]
  assertVaultThreshold(first?.threshold, first?.totalShares)
  if (shares.length < first.threshold) {
    throw new Error('Insufficient original Vault share mnemonics for the original threshold')
  }
  if (shares.length > first.totalShares) {
    throw new Error('Too many Vault shares were supplied')
  }
  if (shares.some(share => !share || share.scheme !== 'NOVAX-NXMS-2' ||
      share.version !== 2 || share.shareSetId !== first.shareSetId ||
      share.threshold !== first.threshold || share.totalShares !== first.totalShares)) {
    throw new Error('Vault shares must belong to the same original Vault share set')
  }
  const indexes = shares.map(share => share.shareIndex)
  if (indexes.some(index => !Number.isSafeInteger(index) || index < 1 || index > 255) ||
      new Set(indexes).size !== indexes.length) {
    throw new Error('Vault share indexes must be valid and unique')
  }
  return true
}

/** Compare public addresses after native recovery; all five chain identities are mandatory. */
export function assertVaultRecoveryAddressesMatch(original, recovered) {
  const chains = NOVAX_VAULT_POLICY.recoveryAddressChains
  if (!original || !recovered || typeof original !== 'object' || typeof recovered !== 'object') {
    throw new Error('Original and recovered five-chain Vault addresses are required')
  }
  for (const chain of chains) {
    const before = original[chain]
    const after = recovered[chain]
    if (typeof before !== 'string' || !before.trim() || typeof after !== 'string' || !after.trim()) {
      throw new Error(`Missing ${chain} Vault recovery address`)
    }
    if (before !== after) {
      throw new Error(`Recovered ${chain} Vault address does not match the original Vault identity`)
    }
  }
  return true
}

export function assertOrdinaryBip39CannotRestoreVault() {
  throw new Error('Forbidden: ordinary BIP-39 recovery cannot restore, unlock, recreate, attach, or access any NovaX Vault')
}

export function assertVaultSecretExportAllowed({ backupComplete } = {}) {
  if (backupComplete === true) {
    throw new Error('Forbidden: Vault secrets and recovery mnemonics cannot be exported after backup completion')
  }
  throw new Error('Forbidden: Vault root secrets and private keys are never exportable')
}

export function assertVaultRecoveryCredential(credentialType) {
  if (credentialType !== 'original-vault-share-mnemonics') {
    throw new Error('Forbidden: only the original Vault k-of-n share mnemonics may restore a Vault')
  }
  return true
}
