/**
 * NovaX Shared Vault authorization policy (phase 1).
 * This module governs quorum, role separation, replay and recovery policy only.
 * It never stores or reconstructs private keys; cryptographic key-share custody
 * and chain-specific execution adapters remain a separate audited phase.
 */
const ROLES = new Set(['owner','admin','signer','recovery_guardian','viewer'])
const TERMINAL = new Set(['approved','rejected','expired'])
function assertPolicy(policy) {
  if (!policy || !Array.isArray(policy.members) || policy.members.length < 2) throw new Error('Shared Vault requires at least two members')
  const ids = policy.members.map(m => m.id)
  if (ids.some(id => typeof id !== 'string' || !id.trim()) || new Set(ids).size !== ids.length) throw new Error('Member IDs must be unique non-empty strings')
  for (const m of policy.members) if (!ROLES.has(m.role)) throw new Error('Unsupported Shared Vault member role')
  for (const key of ['transactionQuorum','recoveryQuorum']) {
    if (!Number.isInteger(policy[key]) || policy[key] < 2 || policy[key] > policy.members.length) throw new Error('Invalid '+key)
  }
  return policy
}
function member(policy,id) { const m=policy.members.find(x=>x.id===id); if(!m) throw new Error('Unknown Shared Vault member'); return m }
function eligible(m,kind) { return kind==='recovery' ? m.role==='owner'||m.role==='recovery_guardian' : m.role==='owner'||m.role==='admin'||m.role==='signer' }
export function createSharedVaultPolicy(input) {
  assertPolicy(input)
  return Object.freeze({version:1,members:Object.freeze(input.members.map(m=>Object.freeze({id:m.id,role:m.role,active:m.active!==false}))),transactionQuorum:input.transactionQuorum,recoveryQuorum:input.recoveryQuorum,allowInitiatorApproval:false})
}
export function openSharedVaultRequest(policy,{id,kind,initiatorId,payloadDigest,createdAt,expiresAt}) {
  assertPolicy(policy); const initiator=member(policy,initiatorId)
  if(!initiator.active||!eligible(initiator,kind)) throw new Error('Initiator is not authorized')
  if(typeof id!=='string'||!id||typeof payloadDigest!=='string'||!/^[a-f0-9]{64}$/i.test(payloadDigest)) throw new Error('Request ID and SHA-256 payload digest are required')
  if(!Number.isSafeInteger(createdAt)||!Number.isSafeInteger(expiresAt)||expiresAt<=createdAt) throw new Error('Invalid request expiry')
  if(!['transaction','recovery'].includes(kind)) throw new Error('Unsupported request kind')
  return Object.freeze({id,kind,initiatorId,payloadDigest:payloadDigest.toLowerCase(),createdAt,expiresAt,status:'pending',approvals:Object.freeze([]),rejections:Object.freeze([])})
}
export function recordSharedVaultDecision(policy,request,{memberId,decision,now}) {
  assertPolicy(policy); if(request.status!=='pending') throw new Error('Request is not pending')
  if(!Number.isSafeInteger(now)||now>=request.expiresAt) throw new Error('Request expired')
  const actor=member(policy,memberId)
  if(!actor.active||!eligible(actor,request.kind)) throw new Error('Member cannot approve this request')
  if(memberId===request.initiatorId) throw new Error('Initiator cannot approve their own request')
  if(!['approve','reject'].includes(decision)) throw new Error('Invalid decision')
  if(request.approvals.includes(memberId)||request.rejections.includes(memberId)) throw new Error('Member has already decided')
  const approvals=decision==='approve'?[...request.approvals,memberId]:[...request.approvals]
  const rejections=decision==='reject'?[...request.rejections,memberId]:[...request.rejections]
  const quorum=request.kind==='recovery'?policy.recoveryQuorum:policy.transactionQuorum
  const status=decision==='reject'?'rejected':approvals.length>=quorum?'approved':'pending'
  return Object.freeze({...request,status,approvals:Object.freeze(approvals),rejections:Object.freeze(rejections)})
}
export function verifySharedVaultExecution(policy,request,{payloadDigest,now}) {
  assertPolicy(policy)
  const quorum=request.kind==='recovery'?policy.recoveryQuorum:policy.transactionQuorum
  if(request.status!=='approved'||request.approvals.length<quorum) throw new Error('Shared Vault quorum not satisfied')
  if(now>=request.expiresAt) throw new Error('Shared Vault request expired')
  if(payloadDigest?.toLowerCase()!==request.payloadDigest) throw new Error('Approved payload digest mismatch')
  for(const id of request.approvals){const m=member(policy,id);if(!m.active||!eligible(m,request.kind))throw new Error('Approver is no longer eligible')}
  return true
}
