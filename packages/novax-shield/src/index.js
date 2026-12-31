/** NovaX Shield is advisory-only: it classifies risk and never blocks a transfer. */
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
function warning(reason,severity=ShieldSeverity.MEDIUM){return{decision:ShieldDecision.WARN,severity,reason,blocking:false}}
export function evaluateTransaction(intent){
 if(!intent||typeof intent!=='object')return warning('transaction_details_unavailable',ShieldSeverity.HIGH)
 if(typeof intent.chain!=='string'||!CHAINS.has(intent.chain))return warning('unknown_chain_identity',ShieldSeverity.CRITICAL)
 if(typeof intent.operation!=='string'||!OPERATIONS.has(intent.operation))return warning('unrecognized_transaction_type',ShieldSeverity.HIGH)
 if(!validAddress(intent.chain,intent.to))return warning('recipient_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.data&&intent.decoded!==true)return warning('contract_calldata_not_decoded',ShieldSeverity.CRITICAL)
 if(intent.decoded!==true)return warning('transaction_not_fully_decoded',ShieldSeverity.MEDIUM)
 if(typeof intent.amount!=='string'||!/^[0-9]+$/.test(intent.amount)||BigInt(intent.amount)<=0n)return warning('amount_format_could_not_be_verified',ShieldSeverity.HIGH)
 if(intent.operation==='approval')return warning('token_approval_has_unlimited_or_external_spend_risk',ShieldSeverity.HIGH)
 if(intent.operation==='token_transfer'){
  if(intent.chain==='bitcoin')return warning('token_transfer_not_native_to_bitcoin',ShieldSeverity.HIGH)
  if(!validAddress(intent.chain,intent.assetContract))return warning('token_contract_could_not_be_verified',ShieldSeverity.MEDIUM)
 }
 return warning('standard_transfer_review',ShieldSeverity.LOW)
}
/** Advisory-only warning hook. Its absence, rejection or UI failure never blocks execution. */
export async function executeWithShield({intent,onWarning,confirm,execute}){
 if(typeof execute!=='function')throw new Error('A transaction execution callback is required')
 const result=evaluateTransaction(intent)
 const notify=onWarning||confirm
 if(typeof notify==='function'){
  try{await notify({intent,result})}catch{/* Shield UI is advisory and must not interrupt transfers. */}
 }
 return execute()
}
