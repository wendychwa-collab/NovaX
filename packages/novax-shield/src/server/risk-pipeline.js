import { createHash } from 'node:crypto'

const CHAINS = new Set(['ethereum', 'bnb', 'tron', 'bitcoin', 'solana'])
const DECISIONS = new Set(['allow', 'warn', 'block'])
const SEVERITIES = new Set(['info', 'low', 'medium', 'high', 'critical'])
const HEX_32 = /^[a-f0-9]{64}$/

function block(reason, digest, assessmentId = 'unavailable') {
  return Object.freeze({
    status: 'complete',
    assessmentId,
    transactionDigest: digest,
    decision: 'block',
    severity: 'critical',
    reason,
    recipientRisk: 'unknown',
    contractStatus: 'unknown',
    simulationStatus: 'unknown',
    networkStatus: 'unknown'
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
 * Server-only Shield pipeline. Every provider is mandatory. Providers must parse
 * and assess the exact canonical payload; no "allow" fallback exists.
 */
export async function assessShieldTransaction(input, providers) {
  const bytes = decodePayload(input?.canonicalPayloadBase64)
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (!input || !CHAINS.has(input.chain) || typeof input.networkId !== 'string' ||
      !input.networkId || !HEX_32.test(digest)) {
    return block('transaction_identity_invalid', digest)
  }
  const required = ['verifyNetwork', 'parseTransaction', 'assessRecipient', 'resolveContract', 'simulateTransaction']
  if (!providers || required.some(name => typeof providers[name] !== 'function')) {
    return block('shield_provider_incomplete', digest)
  }

  try {
    const context = Object.freeze({
      chain: input.chain,
      networkId: input.networkId,
      account: input.account,
      canonicalPayloadBase64: input.canonicalPayloadBase64,
      canonicalPayloadBytes: bytes,
      transactionDigest: digest
    })
    const network = await providers.verifyNetwork(context)
    if (network?.status !== 'verified' || network.networkId !== input.networkId) {
      return block('network_identity_unverified', digest)
    }
    const parsed = await providers.parseTransaction(context)
    if (!parsed || parsed.chain !== input.chain || parsed.networkId !== input.networkId ||
        parsed.transactionDigest !== digest || parsed.decoded !== true ||
        typeof parsed.operation !== 'string' || typeof parsed.to !== 'string') {
      return block('canonical_transaction_parse_mismatch', digest)
    }
    const recipient = await providers.assessRecipient(Object.freeze({ ...context, parsed }))
    if (!recipient || !['clear', 'flagged', 'unknown'].includes(recipient.status)) {
      return block('recipient_risk_provider_invalid', digest)
    }
    if (recipient.status !== 'clear') return block('recipient_risk_not_clear', digest)

    const contract = await providers.resolveContract(Object.freeze({ ...context, parsed }))
    const contractStatus = contract?.status
    if (!['verified', 'not-applicable'].includes(contractStatus)) {
      return block('contract_identity_unverified', digest)
    }
    if (['approval', 'token_transfer', 'contract_call'].includes(parsed.operation) && contractStatus !== 'verified') {
      return block('contract_not_verified', digest)
    }

    const simulation = await providers.simulateTransaction(Object.freeze({ ...context, parsed, contract }))
    if (simulation?.status !== 'success' || simulation.transactionDigest !== digest) {
      return block('transaction_simulation_not_successful', digest)
    }
    const severity = simulation.severity ?? 'low'
    if (!SEVERITIES.has(severity) || severity === 'critical' || severity === 'high') {
      return block('simulation_severity_requires_block', digest)
    }
    const decision = simulation.decision ?? 'allow'
    if (!DECISIONS.has(decision) || decision === 'block') return block('policy_blocked_transaction', digest)

    return Object.freeze({
      status: 'complete',
      assessmentId: String(simulation.assessmentId ?? ''),
      chain: input.chain,
      networkId: input.networkId,
      account: input.account,
      transactionDigest: digest,
      decision,
      severity,
      reason: String(simulation.reason ?? 'risk_checks_passed'),
      recipientRisk: 'clear',
      contractStatus,
      simulationStatus: 'success',
      networkStatus: 'verified',
      policyVersion: String(simulation.policyVersion ?? 'novax-shield-v1')
    })
  } catch {
    return block('shield_assessment_provider_failed', digest)
  }
}
