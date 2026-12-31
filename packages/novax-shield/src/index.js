/** NovaX Shield transaction gate. Unknown or unverifiable payloads fail closed. */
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
function block(reason,severity=ShieldSeverity.HIGH){return Object.freeze({decision:ShieldDecision.BLOCK,severity,reason,blocking:true})}
function warn(reason,severity=ShieldSeverity.MEDIUM){return Object.freeze({decision:ShieldDecision.WARN,severity,reason,blocking:false})}
export function evaluateTransaction(intent){
 if(!intent||typeof intent!=='object')return block('transaction_details_unavailable',ShieldSeverity.CRITICAL)
 if(typeof intent.chain!=='string'||!CHAINS.has(intent.chain))return block('unknown_chain_identity',ShieldSeverity.CRITICAL)
 if(typeof intent.operation!=='string'||!OPERATIONS.has(intent.operation))return block('unrecognized_transaction_type',ShieldSeverity.CRITICAL)
 if(!validAddress(intent.chain,intent.to))return block('recipient_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.data&&intent.decoded!==true)return block('contract_calldata_not_decoded',ShieldSeverity.CRITICAL)
 if(intent.decoded!==true)return block('transaction_not_fully_decoded',ShieldSeverity.HIGH)
 if(typeof intent.amount!=='string'||!/^[0-9]+$/.test(intent.amount)||BigInt(intent.amount)<=0n)return block('amount_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.operation==='approval')return warn('token_approval_has_external_spend_risk_and_requires_explicit_review',ShieldSeverity.HIGH)
 if(intent.operation==='token_transfer'){
  if(intent.chain==='bitcoin')return block('token_transfer_not_native_to_bitcoin',ShieldSeverity.HIGH)
  if(!validAddress(intent.chain,intent.assetContract))return block('token_contract_could_not_be_verified',ShieldSeverity.HIGH)
 }
 return warn('standard_transfer_requires_explicit_user_confirmation',ShieldSeverity.LOW)
}
export class ShieldBlockedError extends Error{
 constructor(result){super(`NovaX Shield blocked transaction: ${result.reason}`);this.name='ShieldBlockedError';this.result=result}
}
export class ShieldConfirmationRequiredError extends Error{
 constructor(reason){super(`NovaX Shield requires explicit confirmation: ${reason}`);this.name='ShieldConfirmationRequiredError';this.reason=reason}
}
/**
 * A transaction executes only after a connected user-confirmation callback
 * returns literal true. Missing, declined, rejected or failed UI confirmation
 * never falls through to the underlying signer/broadcaster.
 */
export async function executeWithShield({intent,onWarning,confirm,execute}){
 if(typeof execute!=='function')throw new Error('A transaction execution callback is required')
 const result=evaluateTransaction(intent)
 if(result.decision===ShieldDecision.BLOCK)throw new ShieldBlockedError(result)
 const approve=confirm||onWarning
 if(typeof approve!=='function')throw new ShieldConfirmationRequiredError('confirmation_ui_not_connected')
 let accepted
 try{accepted=await approve({intent,result})}catch{throw new ShieldConfirmationRequiredError('confirmation_failed_or_cancelled')}
 if(accepted!==true)throw new ShieldConfirmationRequiredError('user_did_not_explicitly_confirm')
 return execute()
}
