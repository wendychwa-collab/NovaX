/**
 * Universal NovaX Vault security policy.
 * New creation and recovery are standard SLIP-0039, implemented by the NOVA Vault Core.
 * Legacy NXMS formats are migration-only and are not accepted by this policy.
 */
export const NOVAX_VAULT_POLICY_VERSION = 3
export const NOVAX_VAULT_POLICY = Object.freeze({
  mnemonicScheme: 'SLIP-0039',
  shareWordCount: 33,
  groupThreshold: 1,
  groupCount: 1,
  recoveryCredential: 'original-slip39-share-mnemonics-only',
  legacyFormatsAcceptedForNewVault: false,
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

const ALLOWED_PROFILES = new Set(['1/1','2/2','2/3','3/3','3/5','5/5','5/8','8/8'])
const ALLOWED_MEMBER_THRESHOLDS = new Set([1,2,3,5,8])

export function assertVaultThreshold(threshold, totalShares) {
  const profile = `${threshold}/${totalShares}`
  if (!Number.isSafeInteger(threshold) || !Number.isSafeInteger(totalShares) ||
      !ALLOWED_PROFILES.has(profile)) {
    throw new Error('Unsupported NovaX SLIP-0039 Vault member threshold profile')
  }
  return Object.freeze({ threshold, totalShares })
}

/**
 * Build the separate, public-only backup instruction sheet for one newly issued Vault.
 * SLIP-0039 itself is unchanged: the note records the original issuance N, which
 * the standard mnemonic does not encode.
 */
export function createVaultBackupInstructionSheet(threshold, totalShares, metadata = {}) {
  const { threshold: k, totalShares: n } = assertVaultThreshold(threshold, totalShares)
  const vaultId = metadata.vaultId === undefined ? undefined : metadata.vaultId
  const backupIdentifier = metadata.backupIdentifier === undefined ? undefined : metadata.backupIdentifier
  if (vaultId !== undefined && (typeof vaultId !== 'string' || !/^[0-9a-f]{32}$/i.test(vaultId))) {
    throw new Error('Invalid public NovaX Vault ID for backup instructions')
  }
  if (backupIdentifier !== undefined && (!Number.isSafeInteger(backupIdentifier) || backupIdentifier < 0 || backupIdentifier >= 32768)) {
    throw new Error('Invalid public SLIP-0039 backup identifier for backup instructions')
  }
  const shareLabels = Object.freeze(Array.from({ length: n }, (_, index) => `Share ${index + 1} of ${n}`))
  const label = `${k}-of-${n}`
  const plainText = [
    'NovaX Vault — Backup Instructions',
    ...(vaultId === undefined ? [] : [`Vault ID: ${vaultId.toLowerCase()}`]),
    ...(backupIdentifier === undefined ? [] : [`SLIP-0039 backup identifier: ${backupIdentifier}`]),
    `Recovery configuration: ${label} (k-of-n)`,
    `Original shares issued: ${n}`,
    `Distinct shares required to recover: ${k}`,
    'Each share is a separate standard SLIP-0039 mnemonic containing exactly 33 words.',
    `Recovery uses any ${k} different original shares from this same Vault backup set.`,
    `Fewer than ${k} valid shares cannot recover this Vault.`,
    'SLIP-0039 encodes the Member threshold k, but does not encode the original total number of shares n.',
    'This page records the original k-of-n configuration. It is public metadata, not a mnemonic, not a key, and cannot recover the Vault.',
    'Keep this page separate from the individual share mnemonics. Never combine all share phrases into one copy.',
    `Share labels: ${shareLabels.join(', ')}`
  ].join('\n')
  return Object.freeze({
    version: 1,
    scheme: 'SLIP-0039',
    label,
    ...(vaultId === undefined ? {} : { vaultId: vaultId.toLowerCase() }),
    ...(backupIdentifier === undefined ? {} : { backupIdentifier }),
    threshold: k,
    totalShares: n,
    shareWordCount: 33,
    shareLabels,
    recoveryMode: 'any-k-distinct-shares-from-same-backup-set',
    mnemonicEncodesOriginalN: false,
    isRecoveryCredential: false,
    plainText
  })
}

/** Validate the public metadata parsed by native SLIP-0039; phrases never enter JavaScript. */
export function assertVaultRestoreShares(shares) {
  if (!Array.isArray(shares) || shares.length === 0) {
    throw new Error('Original SLIP-0039 share mnemonics are required')
  }
  const first = shares[0]
  if (!first || first.scheme !== 'SLIP-0039' || first.version !== 1 ||
      first.groupThreshold !== 1 || first.groupCount !== 1 || first.groupIndex !== 0 ||
      !Number.isSafeInteger(first.memberThreshold) || !ALLOWED_MEMBER_THRESHOLDS.has(first.memberThreshold) ||
      !Number.isSafeInteger(first.backupIdentifier) || first.backupIdentifier < 0 || first.backupIdentifier >= 32768 ||
      typeof first.extendable !== 'boolean' || !Number.isSafeInteger(first.iterationExponent) ||
      first.iterationExponent < 0 || first.iterationExponent > 15) {
    throw new Error('Invalid standard SLIP-0039 single-group share metadata')
  }
  if (shares.length < first.memberThreshold) {
    throw new Error('Insufficient original SLIP-0039 shares for the encoded member threshold')
  }
  if (shares.length > first.memberThreshold) {
    throw new Error('Select exactly the encoded SLIP-0039 member threshold for recovery')
  }
  if (shares.some(share => !share || share.scheme !== 'SLIP-0039' || share.version !== 1 ||
      share.backupIdentifier !== first.backupIdentifier || share.extendable !== first.extendable ||
      share.iterationExponent !== first.iterationExponent || share.groupIndex !== first.groupIndex ||
      share.groupThreshold !== first.groupThreshold || share.groupCount !== first.groupCount ||
      share.memberThreshold !== first.memberThreshold)) {
    throw new Error('SLIP-0039 shares must belong to the same original backup set and threshold')
  }
  const indexes = shares.map(share => share.memberIndex)
  if (indexes.some(index => !Number.isSafeInteger(index) || index < 0 || index > 7) ||
      new Set(indexes).size !== indexes.length) {
    throw new Error('SLIP-0039 member indexes must be valid and unique')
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
  if (credentialType !== 'original-slip39-share-mnemonics') {
    throw new Error('Forbidden: only the original SLIP-0039 Vault share mnemonics may restore a Vault')
  }
  return true
}
