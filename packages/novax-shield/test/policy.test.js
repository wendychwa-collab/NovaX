import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateTransaction,executeWithShield,ShieldDecision,ShieldSeverity,ShieldBlockedError,ShieldConfirmationRequiredError} from '../src/index.js'
const recipient='0x0000000000000000000000000000000000000001'
const valid={chain:'ethereum',operation:'ethereum_transfer',to:recipient,amount:'1000',decoded:true,canonicalPayloadBase64:'AQIDBA=='}
const clearAssessment={status:'complete',assessmentId:'test-assessment-0001',transactionDigest:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',receiptBase64:'AQIDBA==',decision:'allow',recipientRisk:'clear',contractStatus:'not-applicable',simulationStatus:'success',networkStatus:'verified'}
test('unknown, malformed and unparsed transactions are blocked',()=>{
 for(const intent of [null,{}, {...valid,chain:'unknown'}, {...valid,to:'bad'}, {...valid,decoded:false}, {...valid,amount:'0'}, {...valid,operation:'unknown'}, {...valid,data:'0xdeadbeef',decoded:false}]){
  const result=evaluateTransaction(intent);assert.equal(result.decision,ShieldDecision.BLOCK);assert.equal(result.blocking,true)
  assert.ok(Object.values(ShieldSeverity).includes(result.severity))
 }
})
test('structurally valid native transfer still requires real risk assessment',()=>{
 const result=evaluateTransaction(valid);assert.equal(result.decision,ShieldDecision.WARN);assert.equal(result.severity,ShieldSeverity.LOW)
})
test('approval and token transfers require contract and simulation assessment',()=>{
 assert.equal(evaluateTransaction({...valid,operation:'approval',assetContract:recipient}).decision,ShieldDecision.WARN)
 assert.equal(evaluateTransaction({...valid,operation:'token_transfer',assetContract:recipient}).decision,ShieldDecision.WARN)
})
test('blocked transaction never reaches execution',async()=>{
 let executed=0
 await assert.rejects(executeWithShield({intent:{...valid,to:'bad'},assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,confirm:async()=>true,execute:async()=>{executed++}}),ShieldBlockedError)
 assert.equal(executed,0)
})
test('missing canonical payload, risk assessment, or unsigned receipt fail closed',async()=>{
 let executed=0;const execute=async()=>{executed++}
 const {canonicalPayloadBase64,...withoutPayload}=valid
 await assert.rejects(executeWithShield({intent:withoutPayload,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,confirm:async()=>true,execute}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,confirm:async()=>true,execute}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>{throw new Error('RPC down')},verifyReceipt:async()=>true,confirm:async()=>true,execute}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>({...clearAssessment,recipientRisk:'unknown'}),confirm:async()=>true,execute}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>({...clearAssessment,networkStatus:'mismatch'}),confirm:async()=>true,execute}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>({...clearAssessment,receiptBase64:''}),confirm:async()=>true,execute}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>({...clearAssessment,transactionDigest:'bad'}),confirm:async()=>true,execute}),ShieldBlockedError)
 assert.equal(executed,0)
})
test('token transfers and approvals fail closed without verified contract and simulation results',async()=>{
 let executed=0
 const intent={...valid,operation:'token_transfer',assetContract:recipient}
 await assert.rejects(executeWithShield({intent,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,confirm:async()=>true,execute:async()=>{executed++}}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:{...valid,operation:'approval'},assessRisk:async()=>({...clearAssessment,contractStatus:'unknown'}),confirm:async()=>true,execute:async()=>{executed++}}),ShieldBlockedError)
 assert.equal(executed,0)
})
test('missing, declined, throwing and false confirmations fail closed',async()=>{
 let executed=0;const execute=async()=>{executed++;return 'sent'}
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,execute}),ShieldConfirmationRequiredError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,confirm:async()=>false,execute}),ShieldConfirmationRequiredError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,confirm:async()=>{throw new Error('UI failed')},execute}),ShieldConfirmationRequiredError)
 assert.equal(executed,0)
})
test('only completed clear risk assessment plus literal true confirmation reaches execution',async()=>{
 let executed=0
 let passed
 const value=await executeWithShield({intent:valid,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,confirm:async()=>true,execute:async context=>{passed=context.assessment;executed++;return 'sent'}})
 assert.equal(value,'sent');assert.equal(executed,1);assert.equal(passed.receiptBase64,clearAssessment.receiptBase64);assert.equal(passed.transactionDigest,clearAssessment.transactionDigest)
})
test('flagged recipient and reverted simulation are blocked',async()=>{
 let executed=0
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>({...clearAssessment,recipientRisk:'flagged',decision:'block'}),verifyReceipt:async()=>true,confirm:async()=>true,execute:async()=>{executed++}}),ShieldBlockedError)
 await assert.rejects(executeWithShield({intent:valid,assessRisk:async()=>({...clearAssessment,simulationStatus:'reverted',decision:'block'}),verifyReceipt:async()=>true,confirm:async()=>true,execute:async()=>{executed++}}),ShieldBlockedError)
 assert.equal(executed,0)
})
test('all five chain transfer intent types pass structural classification only',()=>{
 const intents=[
  {...valid,chain:'ethereum',operation:'ethereum_transfer'},
  {...valid,chain:'bnb',operation:'bnb_transfer'},
  {chain:'tron',operation:'tron_transfer',canonicalPayloadBase64:'AQIDBA==',to:'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',amount:'1',decoded:true},
  {chain:'bitcoin',operation:'bitcoin_transfer',canonicalPayloadBase64:'AQIDBA==',to:'tb1qfm9h8s7j6p5r4w3x2z2c9v8n7m6k5j4h3g2f1q',amount:'1',decoded:true},
  {chain:'solana',operation:'solana_transfer',canonicalPayloadBase64:'AQIDBA==',to:'11111111111111111111111111111111',amount:'1',decoded:true}
 ]
 for(const intent of intents)assert.equal(evaluateTransaction(intent).decision,ShieldDecision.WARN,`${intent.chain} ${intent.operation}: ${evaluateTransaction(intent).reason}`)
})
