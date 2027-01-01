import { createHash } from 'node:crypto'

const CHAINS = new Set(['ethereum', 'bnb', 'tron', 'bitcoin', 'solana'])
const SEVERITIES = new Set(['info', 'low', 'medium', 'high', 'critical'])
const HEX_32 = /^[a-f0-9]{64}$/

function advisory(input, digest, reason, overrides = {}) {
  // Risk output is never a transfer veto. It is an exact-payload-bound finding;
  // the native signer independently validates chain/network/account and requires
  // explicit native user authorization before signing.
  return Object.freeze({
    status: 'complete',
    assessmentId: String(overrides.assessmentId ?? `assessment-${reason}`).slice(0, 128),
    chain: input.chain,
    networkId: input.networkId,
    account: input.account,
    transactionDigest: digest,
    decision: 'warn',
    severity: overrides.severity ?? 'critical',
    reason,
    recipientRisk: overrides.recipientRisk ?? 'unknown',
    contractStatus: overrides.contractStatus ?? 'unknown',
    simulationStatus: overrides.simulationStatus ?? 'unknown',
    networkStatus: overrides.networkStatus ?? 'unknown',
    policyVersion: String(overrides.policyVersion ?? 'novax-shield-advisory-v1')
  })
}

function decodePayload(value) {
  if (typeof value !== 'string' || value.length < 4 || value.length > 2_000_000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error('canonical_unsigned_payload_invalid')
  }
  return Buffer.from(value, 'base64')
}

/** Hashes exact unsigned transaction bytes. Never hash a re-serialized JS object. */
export function sha256CanonicalPayload(payloadBase64) {
  const bytes = decodePayload(payloadBase64)
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * Server-only Shield pipeline. Risk-provider failures, warnings and "block"
 * classifications become signed advisory metadata. Only malformed transaction
 * bytes or invalid chain identity prevent an attestation from being formed;
 * the native Vault signer still independently validates the actual transaction.
 */
export async function assessShieldTransaction(input, providers) {
  const bytes = decodePayload(input?.canonicalPayloadBase64)
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (!input || !CHAINS.has(input.chain) || typeof input.networkId !== 'string' ||
      !input.networkId || typeof input.account !== 'string' || !input.account.trim() ||
      !HEX_32.test(digest)) {
    throw new Error('transaction_identity_invalid')
  }

  const required = ['verifyNetwork', 'parseTransaction', 'assessRecipient', 'resolveContract', 'simulateTransaction']
  if (!providers || required.some(name => typeof providers[name] !== 'function')) {
    return advisory(input, digest, 'shield_provider_incomplete')
  }

  const context = Object.freeze({
    chain: input.chain,
    networkId: input.networkId,
    account: input.account,
    canonicalPayloadBase64: input.canonicalPayloadBase64,
    canonicalPayloadBytes: bytes,
    transactionDigest: digest
  })

  try {
    const network = await providers.verifyNetwork(context)
    if (network?.status !== 'verified' || network.networkId !== input.networkId) {
      return advisory(input, digest, 'network_identity_unverified', { networkStatus: 'mismatch' })
    }

    const parsed = await providers.parseTransaction(context)
    if (!parsed || parsed.chain !== input.chain || parsed.networkId !== input.networkId ||
        parsed.transactionDigest !== digest || parsed.decoded !== true ||
        typeof parsed.operation !== 'string' || typeof parsed.to !== 'string') {
      return advisory(input, digest, 'canonical_transaction_parse_mismatch', { networkStatus: 'verified' })
    }

    const recipient = await providers.assessRecipient(Object.freeze({ ...context, parsed }))
    const recipientRisk = ['clear', 'flagged', 'unknown'].includes(recipient?.status) ? recipient.status : 'unknown'

    const contract = await providers.resolveContract(Object.freeze({ ...context, parsed }))
    const contractStatus = ['verified', 'not-applicable'].includes(contract?.status) ? contract.status : 'unknown'

    const simulation = await providers.simulateTransaction(Object.freeze({ ...context, parsed, contract }))
    const simulationStatus = ['success', 'reverted', 'not-applicable'].includes(simulation?.status)
      ? simulation.status : 'unknown'
    if (simulation?.transactionDigest !== digest) {
      return advisory(input, digest, 'simulation_digest_mismatch', {
        networkStatus: 'verified', recipientRisk, contractStatus, simulationStatus: 'unknown'
      })
    }

    const suppliedSeverity = SEVERITIES.has(simulation?.severity) ? simulation.severity : 'critical'
    const decisionIsClean = simulation?.decision === 'allow' &&
      recipientRisk === 'clear' &&
      ['verified', 'not-applicable'].includes(contractStatus) &&
      simulationStatus === 'success' &&
      suppliedSeverity !== 'high' && suppliedSeverity !== 'critical'

    return Object.freeze({
      status: 'complete',
      assessmentId: String(simulation?.assessmentId ?? 'assessment-complete').slice(0, 128),
      chain: input.chain,
      networkId: input.networkId,
      account: input.account,
      transactionDigest: digest,
      decision: decisionIsClean ? 'allow' : 'warn',
      severity: decisionIsClean ? suppliedSeverity : (suppliedSeverity === 'critical' ? 'critical' : 'high'),
      reason: String(simulation?.reason ?? (decisionIsClean ? 'risk_checks_passed' : 'risk_findings_require_user_attention')).slice(0, 256),
      recipientRisk,
      contractStatus,
      simulationStatus,
      networkStatus: 'verified',
      policyVersion: String(simulation?.policyVersion ?? 'novax-shield-advisory-v1').slice(0, 64)
    })
  } catch {
    return advisory(input, digest, 'shield_assessment_provider_failed')
  }
}
