/** NovaX Shield fails closed for unknown, incomplete, unparsed or unsupported intents. */
export const ShieldDecision=Object.freeze({ALLOW:'allow',WARN:'warn',BLOCK:'block'})
const CHAINS=new Set(['ethereum','bnb','tron','bitcoin','solana'])
const OPERATIONS=new Set(['approval','token_transfer','ethereum_transfer','bnb_transfer','tron_transfer','bitcoin_transfer','solana_transfer'])
export function evaluateTransaction(intent){
 if(!intent||typeof intent!=='object')return{decision:ShieldDecision.BLOCK,reason:'unparseable_transaction'}
 if(typeof intent.chain!=='string'||!CHAINS.has(intent.chain))return{decision:ShieldDecision.BLOCK,reason:'unknown_chain'}
 if(typeof intent.operation!=='string'||!OPERATIONS.has(intent.operation))return{decision:ShieldDecision.BLOCK,reason:'unknown_or_unsupported_operation'}
 if(typeof intent.to!=='string'||!intent.to.trim())return{decision:ShieldDecision.BLOCK,reason:'missing_transaction_target'}
 if(intent.data&&intent.decoded!==true)return{decision:ShieldDecision.BLOCK,reason:'unparsed_contract_calldata'}
 if(intent.operation==='approval'){
  if(typeof intent.assetContract!=='string'||!intent.assetContract.trim())return{decision:ShieldDecision.BLOCK,reason:'missing_approval_token_contract'}
  if(intent.amount==='unlimited'||intent.amount==='0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff')return{decision:ShieldDecision.BLOCK,reason:'unlimited_approval_blocked'}
 }
 if(intent.operation==='token_transfer'&&!intent.assetContract)return{decision:ShieldDecision.BLOCK,reason:'missing_token_contract'}
 return{decision:ShieldDecision.WARN,reason:'explicit_user_confirmation_required'}
}
