/**
 * NovaX Vault recovery-flow policy.
 * Ordinary BIP-39 restores ordinary wallets only. It must never discover,
 * attach, unlock, recreate, or recover any Vault.
 */
export const VAULT_RECOVERY_POLICY = Object.freeze({
  bip39: Object.freeze({
    enabled: true,
    purpose: 'ordinary-wallet-create-import-recovery-only',
    mayRestoreVault: false,
    mayUnlockVault: false,
    mayAttachVault: false,
    mayRecreateVault: false
  }),
  vault: Object.freeze({
    enabled: false,
    mnemonicStandard: 'SLIP-0039',
    shareWordCount: 33,
    groupThreshold: 1,
    groupCount: 1,
    recoveryCredential: 'original-vault-share-mnemonics-only',
    supportsGenericKofN: false,
    approvedMemberProfiles: Object.freeze(['1/1','2/2','2/3','3/3','3/5','5/5','5/8','8/8']),
    thresholdMustMatchOriginal: true,
    requireSameShareSet: true,
    requireUniqueShareIndexes: true,
    alternateRecoveryCredentialsAllowed: false,
    hmacCapsuleMayRestoreVault: false,
    exportSecretsAfterBackup: false,
    exportRootSecret: false,
    exportPrivateKeys: false,
    exportWalletMnemonic: false,
    addressEqualityRequiredForRecovery: true,
    stagesPerShare: 3,
    independentSharePages: true,
    forwardOnly: true,
    defaultMasked: true,
    revealRequiresUserAction: true,
    revealDurationMs: 8000,
    autoMaskOnBlur: true,
    autoMaskOnBackground: true,
    autoMaskOnIdle: true,
    independentBackupConfirmation: true,
    minimumWordsPerShare: 33,
    maximumWordsPerShare: 33,
    wordlistSize: 1024
  })
});

export type ShareStage = 0 | 1 | 2;
export type ShareFlowState = Readonly<{
  shareIndex: number;
  stage: ShareStage;
  completed: boolean;
}>;

export function createShareFlow(shareIndex: number): ShareFlowState {
  if (!Number.isInteger(shareIndex) || shareIndex < 1 || shareIndex > 8) {
    throw new Error('Invalid Shamir share index');
  }
  return Object.freeze({ shareIndex, stage: 0, completed: false });
}

export function advanceShareFlow(state: ShareFlowState): ShareFlowState {
  if (!state || state.completed) throw new Error('Share flow is already complete');
  if (state.stage === 2) return Object.freeze({ ...state, completed: true });
  return Object.freeze({ ...state, stage: (state.stage + 1) as ShareStage });
}

export function confirmShareBackup(
  confirmations: Readonly<Record<number, boolean>>,
  shareIndex: number
): Readonly<Record<number, boolean>> {
  if (!Number.isInteger(shareIndex) || shareIndex < 1 || shareIndex > 8) {
    throw new Error('Invalid Shamir share index');
  }
  return Object.freeze({ ...confirmations, [shareIndex]: true });
}

export function areAllSharesIndividuallyConfirmed(
  confirmations: Readonly<Record<number, boolean>>,
  totalShares: number
): boolean {
  if (!Number.isInteger(totalShares) || totalShares < 1 || totalShares > 8) return false;
  for (let index = 1; index <= totalShares; index += 1) {
    if (confirmations[index] !== true) return false;
  }
  return true;
}
