/**
 * NovaX Vault recovery-flow policy.
 *
 * BIP-39 remains the primary wallet creation/import/recovery format.
 * Shared Vault is an optional additional recovery layer built on WDK Shamir.
 * Never split the original BIP-39 phrase into UI pages: the three-stage,
 * forward-only flow applies independently to each generated Shamir share.
 */

export const VAULT_RECOVERY_POLICY = Object.freeze({
  bip39: Object.freeze({
    enabled: true,
    purpose: 'primary-wallet-create-import-recovery',
    exportRequiredForSigning: false
  }),
  sharedVault: Object.freeze({
    enabled: false,
    threshold: 3,
    totalShares: 5,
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
    requireFiveChainAddressVerification: true,
    mnemonicStandard: 'NOVAX-NXMS-1',
    minimumWordsPerShare: 8,
    maximumWordsPerShare: 30,
    wordlistSize: 2048,
    preserveWdkShareBytesExactly: true,
    rejectOversizedShares: true
  })
});

export type ShareStage = 0 | 1 | 2;
export type ShareFlowState = Readonly<{
  shareIndex: number;
  stage: ShareStage;
  completed: boolean;
}>;

/**
 * Creates one isolated flow per Shamir share. Callers must not reuse a flow
 * state across shares or render multiple share values on the same screen.
 */
export function createShareFlow(shareIndex: number): ShareFlowState {
  if (!Number.isInteger(shareIndex) || shareIndex < 1 || shareIndex > 255) {
    throw new Error('Invalid Shamir share index');
  }
  return Object.freeze({ shareIndex, stage: 0, completed: false });
}

/** Advances only. There is intentionally no previous/back transition. */
export function advanceShareFlow(state: ShareFlowState): ShareFlowState {
  if (!state || state.completed) throw new Error('Share flow is already complete');
  if (state.stage === 2) {
    return Object.freeze({ ...state, completed: true });
  }
  return Object.freeze({ ...state, stage: (state.stage + 1) as ShareStage });
}

/** Backup acknowledgement is tracked independently for every share index. */
export function confirmShareBackup(
  confirmations: Readonly<Record<number, boolean>>,
  shareIndex: number
): Readonly<Record<number, boolean>> {
  if (!Number.isInteger(shareIndex) || shareIndex < 1 || shareIndex > 255) {
    throw new Error('Invalid Shamir share index');
  }
  return Object.freeze({ ...confirmations, [shareIndex]: true });
}

export function areAllSharesIndividuallyConfirmed(
  confirmations: Readonly<Record<number, boolean>>,
  totalShares: number
): boolean {
  if (!Number.isInteger(totalShares) || totalShares < 2 || totalShares > 255) return false;
  for (let index = 1; index <= totalShares; index += 1) {
    if (confirmations[index] !== true) return false;
  }
  return true;
}
