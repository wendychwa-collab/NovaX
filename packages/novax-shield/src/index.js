/** NovaX Shield is advisory-only: it reports risk but never vetoes a user-authorized transfer. */
export const ShieldDecision=Object.freeze({ALLOW:'allow',WARN:'warn',BLOCK:'block'})
export const ShieldSeverity=Object.freeze({INFO:'info',LOW:'low',MEDIUM:'medium',HIGH:'high',CRITICAL:'critical'})
const CHAINS=new Set(['ethereum','bnb','tron','bitcoin','solana'])
const OPERATIONS=new Set(['approval','token_transfer','ethereum_transfer','bnb_transfer','tron_transfer','bitcoin_transfer','solana_transfer'])
function validAddress(chain,address){
 if(typeof address!=='string'||!address.trim())return false
 if(chain==='ethereum'||chain==='bnb')return /^0x[0-9a-fA-F]{40}$/.test(address)
 if(chain==='tron')return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)
 if(chain==='solana')return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
 if(chain==='bitcoin')return /^(tb1[ac-hj-np-z02-9]{20,}|[mn2][1-9A-HJ-NP-Za-km-z]{25,})$/.test(address)
 return false
}
function warn(reason,severity=ShieldSeverity.MEDIUM){return Object.freeze({decision:ShieldDecision.WARN,severity,reason,blocking:false})}
function isValidAmount(value){
 if(typeof value!=='string'||value.length>78||!/^[0-9]+$/.test(value))return false
 try{return BigInt(value)>0n}catch{return false}
}
/** Returns a risk advisory only. Authorization and transaction validity remain the signer's responsibility. */
export function evaluateTransaction(intent){
 if(!intent||typeof intent!=='object')return warn('transaction_details_unavailable',ShieldSeverity.CRITICAL)
 if(typeof intent.chain!=='string'||!CHAINS.has(intent.chain))return warn('unknown_chain_identity',ShieldSeverity.CRITICAL)
 if(typeof intent.operation!=='string'||!OPERATIONS.has(intent.operation))return warn('unrecognized_transaction_type',ShieldSeverity.HIGH)
 if(!validAddress(intent.chain,intent.to))return warn('recipient_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.data!==undefined&&(typeof intent.data!=='string'||!/^0x(?:[0-9a-fA-F]{2})*$/.test(intent.data)))return warn('contract_calldata_format_invalid',ShieldSeverity.CRITICAL)
 if(intent.data&&intent.data!=='0x'&&intent.decoded!==true)return warn('contract_calldata_not_decoded',ShieldSeverity.HIGH)
 if(intent.decoded!==true)return warn('transaction_not_fully_decoded',ShieldSeverity.HIGH)
 if(!isValidAmount(intent.amount))return warn('amount_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.operation==='approval'){
  if(!validAddress(intent.chain,intent.assetContract))return warn('approval_contract_could_not_be_verified',ShieldSeverity.HIGH)
  return warn('token_approval_requires_contract_and_spend_review',ShieldSeverity.HIGH)
 }
 if(intent.operation==='token_transfer'){
  if(intent.chain==='bitcoin')return warn('token_transfer_not_native_to_bitcoin',ShieldSeverity.HIGH)
  if(!validAddress(intent.chain,intent.assetContract))return warn('token_contract_could_not_be_verified',ShieldSeverity.HIGH)
  return warn('token_transfer_requires_contract_and_simulation_review',ShieldSeverity.MEDIUM)
 }
 return warn('standard_transfer_risk_advisory',ShieldSeverity.LOW)
}
export class ShieldBlockedError extends Error{
 constructor(reason,result){super(`NovaX Shield blocked transaction: ${reason}`);this.name='ShieldBlockedError';this.reason=reason;this.result=result}
}
export class ShieldConfirmationRequiredError extends Error{
 constructor(reason){super(`NovaX Shield confirmation unavailable: ${reason}`);this.name='ShieldConfirmationRequiredError';this.reason=reason}
}
function validAssessment(assessment){
 if(!assessment||assessment.status!=='complete'||!['allow','warn','block'].includes(assessment.decision))return false
 if(typeof assessment.assessmentId!=='string'||!assessment.assessmentId.trim()||assessment.assessmentId.length>128)return false
 if(typeof assessment.transactionDigest!=='string'||!/^[a-f0-9]{64}$/i.test(assessment.transactionDigest))return false
 if(typeof assessment.receiptBase64!=='string'||assessment.receiptBase64.length<4||assessment.receiptBase64.length>65536||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(assessment.receiptBase64))return false
 if(assessment.severity!==undefined&&!['info','low','medium','high','critical'].includes(assessment.severity))return false
 if(assessment.reason!==undefined&&(typeof assessment.reason!=='string'||assessment.reason.length>256))return false
 if(!['clear','flagged','unknown'].includes(assessment.recipientRisk))return false
 if(!['verified','not-applicable','unknown'].includes(assessment.contractStatus))return false
 if(!['success','not-applicable','reverted','unknown'].includes(assessment.simulationStatus))return false
 if(!['verified','mismatch','unknown'].includes(assessment.networkStatus))return false
 return true
}
function assessmentAdvisory(assessment){
 if(!validAssessment(assessment))return warn('risk_assessment_unavailable_or_unverified',ShieldSeverity.HIGH)
 const severity=assessment.decision==='block'||assessment.networkStatus==='mismatch'||assessment.simulationStatus==='reverted'
  ?ShieldSeverity.CRITICAL
  :assessment.recipientRisk==='flagged'
   ?ShieldSeverity.HIGH
   :assessment.severity||(
    assessment.recipientRisk==='unknown'||assessment.networkStatus!=='verified'||assessment.contractStatus==='unknown'||assessment.simulationStatus==='unknown'
     ?ShieldSeverity.HIGH
     :assessment.decision==='warn'?ShieldSeverity.MEDIUM:ShieldSeverity.LOW
   )
 const reason=assessment.reason||(
  assessment.decision==='block'?'risk_engine_flagged_transaction':
  assessment.recipientRisk!=='clear'?'recipient_risk_not_clear':
  assessment.networkStatus!=='verified'?'network_identity_not_verified':
  assessment.contractStatus==='unknown'?'contract_status_unknown':
  assessment.simulationStatus==='reverted'?'simulation_reverted':
  assessment.simulationStatus==='unknown'?'simulation_unavailable':
  'risk_assessment_completed'
 )
 return warn(reason,severity)
}
/**
 * Bound advisory work in the background. The timer only limits how long
 * Shield continues waiting for risk data; it is never on the transaction path.
 */
const ADVISORY_TIMEOUT_MS=1200
async function settleAdvisoryWithin(promise){
 let timer
 const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve({timedOut:true}),ADVISORY_TIMEOUT_MS)})
 try{
  return await Promise.race([
   Promise.resolve(promise).then(value=>({value}),error=>({error})),
   timeout
  ])
 }finally{clearTimeout(timer)}
}
/**
 * Shield is genuinely non-blocking: invoke the transaction executor immediately,
 * while risk-service and receipt work completes independently and can only emit
 * later advisory updates. No Shield result or warning UI can authorize or veto.
 * The native signer must still independently validate the exact transaction.
 */
export async function executeWithShield({intent,assessRisk,verifyReceipt,onWarning,confirm,execute}){
 if(typeof execute!=='function')throw new Error('A transaction execution callback is required')
 const structural=evaluateTransaction(intent)
 const notify=onWarning||confirm
 const notifyAdvisory=(result,assessment=null)=>{
  if(typeof notify==='function'){
   try{Promise.resolve().then(()=>notify({intent,result,assessment})).catch(()=>{})}catch{}
  }
 }
 const initialResult=typeof assessRisk==='function'
  ?structural
  :warn('risk_engine_not_connected',ShieldSeverity.HIGH)
 // Schedule the first visible advisory without synchronously invoking UI code.
 notifyAdvisory(initialResult,null)
 if(typeof assessRisk==='function'){
  // Defer even invoking the provider until after execute has been entered.
  void Promise.resolve().then(()=>{
   const riskWork=(async()=>{
    const candidate=await assessRisk({intent,structural})
    let advisory=assessmentAdvisory(candidate)
    if(validAssessment(candidate)){
     if(typeof verifyReceipt!=='function'){
      advisory=warn('shield_receipt_verifier_not_connected',ShieldSeverity.HIGH)
     }else{
      let receiptValid=false
      try{receiptValid=await verifyReceipt({assessment:candidate,intent})===true}catch{}
      if(!receiptValid)advisory=warn('shield_receipt_signature_invalid_or_unverified',ShieldSeverity.HIGH)
     }
    }
    return {assessment:candidate,result:advisory}
   })()
   return settleAdvisoryWithin(riskWork)
  }).then(settled=>{
   if(settled.timedOut){
    notifyAdvisory(warn('risk_assessment_timed_out',ShieldSeverity.HIGH),null)
   }else if(settled.error){
    notifyAdvisory(warn('risk_assessment_failed',ShieldSeverity.HIGH),null)
   }else{
    notifyAdvisory(settled.value.result,settled.value.assessment)
   }
  }).catch(()=>{
   notifyAdvisory(warn('risk_assessment_failed',ShieldSeverity.HIGH),null)
  })
 }
 // No await on Shield. The user's transaction path starts now.
 return execute({assessment:null,result:initialResult})
}
