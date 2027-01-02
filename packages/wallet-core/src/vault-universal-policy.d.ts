export type VaultBackupInstructionSheet = Readonly<{
  version: 1
  scheme: 'SLIP-0039'
  label: string
  vaultId?: string
  backupIdentifier?: number
  threshold: number
  totalShares: number
  shareWordCount: 33
  shareLabels: readonly string[]
  recoveryMode: 'any-k-distinct-shares-from-same-backup-set'
  mnemonicEncodesOriginalN: false
  isRecoveryCredential: false
  plainText: string
}>
export declare function createVaultBackupInstructionSheet(threshold: number, totalShares: number, metadata?: Readonly<{vaultId?: string; backupIdentifier?: number}>): VaultBackupInstructionSheet
export declare function assertVaultThreshold(threshold: number, totalShares: number): Readonly<{threshold: number; totalShares: number}>
export declare function assertVaultRestoreShares(shares: readonly unknown[]): true
export declare function assertVaultRecoveryAddressesMatch(original: Readonly<Record<string, string>>, recovered: Readonly<Record<string, string>>): true
export declare function assertOrdinaryBip39CannotRestoreVault(): never
export declare function assertVaultSecretExportAllowed(options?: Readonly<{backupComplete?: boolean}>): never
export declare function assertVaultRecoveryCredential(credentialType: string): true
export declare const NOVAX_VAULT_POLICY_VERSION: number
export declare const NOVAX_VAULT_POLICY: Readonly<Record<string, unknown>>
