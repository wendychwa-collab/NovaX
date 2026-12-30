/** NovaX Shield is fail-closed. No transaction is silently classified as safe. */
export const ShieldDecision=Object.freeze({ALLOW:'allow',WARN:'warn',BLOCK:'block'})
const CHAINS=new Set(['ethereum','bnb','tron','bitcoin','solana'])
const OPERATIONS=new Set(['approval','token_transfer','ethereum_transfer','bnb_transfer','tron_transfer','bitcoin_transfer','solana_transfer'])
function validAddress(chain,address){
 if(typeof address!=='string'||!address.trim())return false
 if(chain==='ethereum'||chain==='bnb')return /^0x[0-9a-fA-F]{40}$/.test(address)
 if(chain==='tron')return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)
 if(chain==='solana')return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
 if(chain==='bitcoin')return /^(tb1[ac-hj-np-z02-9]{20,}|[mn2][1-9A-HJ-NP-Za-km-z]{25,}$)/.test(address)
 return false
}
export function evaluateTransaction(intent){
 if(!intent||typeof intent!=='object')return{decision:ShieldDecision.BLOCK,reason:'unparseable_transaction'}
 if(typeof intent.chain!=='string'||!CHAINS.has(intent.chain))return{decision:ShieldDecision.BLOCK,reason:'unknown_chain'}
 if(typeof intent.operation!=='string'||!OPERATIONS.has(intent.operation))return{decision:ShieldDecision.BLOCK,reason:'unknown_or_unsupported_operation'}
 if(!validAddress(intent.chain,intent.to))return{decision:ShieldDecision.BLOCK,reason:'invalid_or_unsupported_recipient'}
 if(intent.data&&intent.decoded!==true)return{decision:ShieldDecision.BLOCK,reason:'unparsed_contract_calldata'}
 if(intent.decoded!==true)return{decision:ShieldDecision.BLOCK,reason:'transaction_not_decoded'}
 if(typeof intent.amount!=='string'||!/^[0-9]+$/.test(intent.amount)||BigInt(intent.amount)<=0n)return{decision:ShieldDecision.BLOCK,reason:'invalid_transfer_amount'}
 if(intent.operation==='approval')return{decision:ShieldDecision.BLOCK,reason:'approval_signing_disabled_pending_allowance_decoder'}
 if(intent.operation==='token_transfer'){
  if(intent.chain==='bitcoin')return{decision:ShieldDecision.BLOCK,reason:'unsupported_bitcoin_token_transfer'}
  if(!validAddress(intent.chain,intent.assetContract))return{decision:ShieldDecision.BLOCK,reason:'invalid_or_missing_asset_contract'}
 }
 return{decision:ShieldDecision.WARN,reason:'explicit_user_confirmation_required'}
}
/** The only supported transfer execution gate. Callers must provide a real user-confirmation function. */
export async function executeWithShield({intent,confirm,execute}){
 const result=evaluateTransaction(intent)
 if(result.decision===ShieldDecision.BLOCK)throw new Error('NovaX Shield blocked transaction: '+result.reason)
 if(typeof confirm!=='function'||typeof execute!=='function')throw new Error('NovaX Shield requires a confirmation UI and execution callback')
 if(await confirm({intent,result})!==true)throw new Error('NovaX Shield: user declined or confirmation failed')
 return execute()
}
