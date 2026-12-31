/** NovaX Shield transaction gate. Unknown or unverifiable payloads fail closed. */
export const ShieldDecision=Object.freeze({ALLOW:'allow',WARN:'warn',BLOCK:'block'})
export const ShieldSeverity=Object.freeze({INFO:'info',LOW:'low',MEDIUM:'medium',HIGH:'high',CRITICAL:'critical'})
const CHAINS=new Set(['ethereum','bnb','tron','bitcoin','solana'])
const OPERATIONS=new Set(['approval','token_transfer','ethereum_transfer','bnb_transfer','tron_transfer','bitcoin_transfer','solana_transfer'])
function validBase64(value,maxLength=2_000_000){return typeof value==='string'&&value.length>=4&&value.length<=maxLength&&/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)}
function validAddress(chain,address){
 if(typeof address!=='string'||!address.trim())return false
 if(chain==='ethereum'||chain==='bnb')return /^0x[0-9a-fA-F]{40}$/.test(address)
 if(chain==='tron')return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)
 if(chain==='solana')return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
 if(chain==='bitcoin')return /^(tb1[ac-hj-np-z02-9]{20,}|[mn2][1-9A-HJ-NP-Za-km-z]{25,})$/.test(address)
 return false
}
function block(reason,severity=ShieldSeverity.HIGH){return Object.freeze({decision:ShieldDecision.BLOCK,severity,reason,blocking:true})}
function warn(reason,severity=ShieldSeverity.MEDIUM){return Object.freeze({decision:ShieldDecision.WARN,severity,reason,blocking:false})}
export function evaluateTransaction(intent){
 if(!intent||typeof intent!=='object')return block('transaction_details_unavailable',ShieldSeverity.CRITICAL)
 if(typeof intent.chain!=='string'||!CHAINS.has(intent.chain))return block('unknown_chain_identity',ShieldSeverity.CRITICAL)
 if(typeof intent.operation!=='string'||!OPERATIONS.has(intent.operation))return block('unrecognized_transaction_type',ShieldSeverity.CRITICAL)
 if(!validAddress(intent.chain,intent.to))return block('recipient_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.data!==undefined&&(typeof intent.data!=='string'||!/^0x(?:[0-9a-fA-F]{2})*$/.test(intent.data)))return block('contract_calldata_format_invalid',ShieldSeverity.CRITICAL)
 if(intent.data&&intent.data!=='0x'&&intent.decoded!==true)return block('contract_calldata_not_decoded',ShieldSeverity.CRITICAL)
 if(intent.decoded!==true)return block('transaction_not_fully_decoded',ShieldSeverity.HIGH)
 if(typeof intent.amount!=='string'||intent.amount.length>78||!/^[0-9]+$/.test(intent.amount)||BigInt(intent.amount)<=0n)return block('amount_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.operation==='approval'){
  if(!validAddress(intent.chain,intent.assetContract))return block('approval_contract_could_not_be_verified',ShieldSeverity.HIGH)
  return warn('token_approval_requires_contract_and_spend_review',ShieldSeverity.HIGH)
 }
 if(intent.operation==='token_transfer'){
  if(intent.chain==='bitcoin')return block('token_transfer_not_native_to_bitcoin',ShieldSeverity.HIGH)
  if(!validAddress(intent.chain,intent.assetContract))return block('token_contract_could_not_be_verified',ShieldSeverity.HIGH)
  return warn('token_transfer_requires_contract_and_simulation_review',ShieldSeverity.MEDIUM)
 }
 return warn('standard_transfer_requires_risk_assessment_and_explicit_confirmation',ShieldSeverity.LOW)
}
export class ShieldBlockedError extends Error{
 constructor(reason,result){super(`NovaX Shield blocked transaction: ${reason}`);this.name='ShieldBlockedError';this.reason=reason;this.result=result}
}
export class ShieldConfirmationRequiredError extends Error{
 constructor(reason){super(`NovaX Shield requires explicit confirmation: ${reason}`);this.name='ShieldConfirmationRequiredError';this.reason=reason}
}
function validAssessment(assessment,intent){
 if(!assessment||assessment.status!=='complete'||!['allow','warn','block'].includes(assessment.decision))return false
 if(typeof assessment.assessmentId!=='string'||!assessment.assessmentId.trim()||assessment.assessmentId.length>128)return false
 if(typeof assessment.transactionDigest!=='string'||!/^[a-f0-9]{64}$/i.test(assessment.transactionDigest))return false
 if(typeof assessment.receiptBase64!=='string'||assessment.receiptBase64.length<4||assessment.receiptBase64.length>65536||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(assessment.receiptBase64))return false
 if(assessment.severity!==undefined&&!['info','low','medium','high','critical'].includes(assessment.severity))return false
 if(assessment.severity==='critical'||(assessment.decision==='allow'&&assessment.severity==='high'))return false
 if(assessment.reason!==undefined&&(typeof assessment.reason!=='string'||assessment.reason.length>256))return false
 if(!['clear','flagged','unknown'].includes(assessment.recipientRisk))return false
 if(!['verified','not-applicable','unknown'].includes(assessment.contractStatus))return false
 if(!['success','not-applicable','reverted','unknown'].includes(assessment.simulationStatus))return false
 if(assessment.networkStatus!=='verified')return false
 if(assessment.recipientRisk!=='clear')return false
 if(assessment.contractStatus==='unknown'||assessment.simulationStatus==='unknown'||assessment.simulationStatus==='reverted')return false
 if(intent.operation==='token_transfer'||intent.operation==='approval'){
  if(assessment.contractStatus!=='verified'||assessment.simulationStatus!=='success')return false
 }else if(assessment.simulationStatus!=='success')return false
 return true
}
/** Requires a real risk assessment and literal-true user confirmation before any signer/broadcaster runs. */
export async function executeWithShield({intent,assessRisk,verifyReceipt,confirm,onWarning,execute}){
 if(typeof execute!=='function')throw new Error('A transaction execution callback is required')
 const structural=evaluateTransaction(intent)
 if(structural.decision===ShieldDecision.BLOCK)throw new ShieldBlockedError(structural.reason,structural)
 if(!validBase64(intent?.canonicalPayloadBase64))throw new ShieldBlockedError('canonical_transaction_payload_not_connected',block('canonical_transaction_payload_not_connected',ShieldSeverity.CRITICAL))
 if(typeof assessRisk!=='function')throw new ShieldBlockedError('risk_engine_not_connected',block('risk_engine_not_connected',ShieldSeverity.CRITICAL))
 let assessment
 try{assessment=await assessRisk({intent,structural})}catch{throw new ShieldBlockedError('risk_assessment_failed',block('risk_assessment_failed',ShieldSeverity.CRITICAL))}
 if(!validAssessment(assessment,intent)||assessment.decision==='block'){
  const reason=assessment?.reason||'risk_assessment_incomplete_or_flagged'
  throw new ShieldBlockedError(reason,block(reason,assessment?.severity||ShieldSeverity.CRITICAL))
 }
 if(typeof verifyReceipt!=='function')throw new ShieldBlockedError('shield_receipt_verifier_not_connected',block('shield_receipt_verifier_not_connected',ShieldSeverity.CRITICAL))
 let receiptValid=false
 try{receiptValid=await verifyReceipt({assessment,intent})===true}catch{receiptValid=false}
 if(!receiptValid)throw new ShieldBlockedError('shield_receipt_signature_invalid_or_unverified',block('shield_receipt_signature_invalid_or_unverified',ShieldSeverity.CRITICAL))
 const result=assessment.decision==='warn'
  ?warn(assessment.reason||structural.reason,assessment.severity||structural.severity)
  :warn('risk_checks_passed_user_confirmation_required',ShieldSeverity.LOW)
 const approve=confirm||onWarning
 if(typeof approve!=='function')throw new ShieldConfirmationRequiredError('confirmation_ui_not_connected')
 let accepted
 try{accepted=await approve({intent,result,assessment})}catch{throw new ShieldConfirmationRequiredError('confirmation_failed_or_cancelled')}
 if(accepted!==true)throw new ShieldConfirmationRequiredError('user_did_not_explicitly_confirm')
 return execute({assessment,result})
}
