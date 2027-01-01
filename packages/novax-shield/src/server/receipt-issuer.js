import { createHash } from 'node:crypto'

const HEX_32 = /^[a-f0-9]{64}$/
const ALLOWED_DECISIONS = new Set(['allow', 'warn', 'block'])
const ALLOWED_SEVERITIES = new Set(['info', 'low', 'medium', 'high', 'critical'])

function requiredString(value, name, max = 256) {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) {
    throw new Error(`invalid_${name}`)
  }
  return value
}

/**
 * Stable positional JSON envelope (v1). The Android and iOS verifiers must use
 * this exact field order and UTF-8 encoding; do not sign arbitrary object JSON.
 */
export function canonicalReceiptBytes(receipt) {
  const fields = [
    'NOVAX-SHIELD-RECEIPT-V1',
    requiredString(receipt.issuer, 'issuer'),
    requiredString(receipt.keyId, 'key_id'),
    requiredString(receipt.assessmentId, 'assessment_id'),
    requiredString(receipt.nonce, 'nonce', 128),
    requiredString(receipt.chain, 'chain', 32),
    requiredString(receipt.networkId, 'network_id', 128),
    requiredString(receipt.account, 'account', 128),
    requiredString(receipt.transactionDigest, 'transaction_digest', 64).toLowerCase(),
    requiredString(receipt.decision, 'decision', 16),
    requiredString(receipt.severity, 'severity', 16),
    requiredString(receipt.recipientRisk, 'recipient_risk', 16),
    requiredString(receipt.contractStatus, 'contract_status', 32),
    requiredString(receipt.simulationStatus, 'simulation_status', 32),
    requiredString(receipt.policyVersion, 'policy_version', 64),
    Number(receipt.issuedAt),
    Number(receipt.expiresAt)
  ]
  if (!HEX_32.test(fields[8]) || !ALLOWED_DECISIONS.has(fields[9]) ||
      !ALLOWED_SEVERITIES.has(fields[10]) || !Number.isSafeInteger(fields[15]) ||
      !Number.isSafeInteger(fields[16]) || fields[16] <= fields[15]) {
    throw new Error('receipt_fields_invalid')
  }
  return Buffer.from(JSON.stringify(fields), 'utf8')
}

/**
 * KMS/HSM-only signer. The service receives a signing capability, never a
 * private key. nonceStore.consume must be atomic and durable in production.
 */
export async function issueShieldReceipt({ assessment, transaction, issuer, keyId, signer, nonceStore, clock = () => Date.now() }) {
  // This receipt attests the exact bytes and records risk findings; it is not
  // a risk-policy approval. High/critical, flagged, reverted or provider-warning
  // assessments remain advisory. Native Vault independently checks the chain,
  // network, account, digest and one-time user authorization before signing.
  if (!assessment || assessment.status !== 'complete' ||
      !ALLOWED_DECISIONS.has(assessment.decision) ||
      !ALLOWED_SEVERITIES.has(assessment.severity) ||
      !HEX_32.test(String(assessment.transactionDigest ?? '')) ||
      assessment.chain !== transaction?.chain || assessment.networkId !== transaction?.networkId ||
      assessment.account !== transaction?.account) {
    throw new Error('assessment_not_signable')
  }
  if (!signer || typeof signer.sign !== 'function' || signer.algorithm !== 'Ed25519') {
    throw new Error('production_ed25519_kms_signer_required')
  }
  if (!nonceStore || typeof nonceStore.consume !== 'function') {
    throw new Error('durable_replay_store_required')
  }
  const now = clock()
  const ttlMs = 60_000
  const receipt = {
    issuer: requiredString(issuer, 'issuer'),
    keyId: requiredString(keyId, 'key_id'),
    assessmentId: requiredString(assessment.assessmentId, 'assessment_id'),
    nonce: requiredString(transaction.nonce, 'nonce', 128),
    chain: requiredString(assessment.chain, 'chain', 32),
    networkId: requiredString(assessment.networkId, 'network_id', 128),
    account: requiredString(assessment.account, 'account', 128),
    transactionDigest: requiredString(assessment.transactionDigest, 'transaction_digest', 64).toLowerCase(),
    decision: assessment.decision,
    severity: assessment.severity,
    recipientRisk: assessment.recipientRisk,
    contractStatus: assessment.contractStatus,
    simulationStatus: assessment.simulationStatus,
    policyVersion: requiredString(assessment.policyVersion, 'policy_version', 64),
    issuedAt: now,
    expiresAt: now + ttlMs
  }
  if (transaction.transactionDigest?.toLowerCase() !== receipt.transactionDigest) {
    throw new Error('transaction_digest_mismatch')
  }
  const payload = canonicalReceiptBytes(receipt)
  const consumed = await nonceStore.consume(receipt.nonce, receipt.expiresAt)
  if (consumed !== true) throw new Error('nonce_replayed_or_store_unavailable')
  const signature = await signer.sign({ keyId, algorithm: 'Ed25519', message: payload })
  if (!(signature instanceof Uint8Array) || signature.length !== 64) {
    throw new Error('kms_returned_invalid_ed25519_signature')
  }
  return Object.freeze({
    ...receipt,
    signatureBase64: Buffer.from(signature).toString('base64'),
    receiptHash: createHash('sha256').update(payload).digest('hex')
  })
}
