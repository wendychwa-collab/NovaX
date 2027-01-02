import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateTransaction,executeWithShield,ShieldDecision,ShieldSeverity} from '../src/index.js'
const recipient='0x0000000000000000000000000000000000000001'
const valid={chain:'ethereum',operation:'ethereum_transfer',to:recipient,amount:'1000',decoded:true,canonicalPayloadBase64:'AQIDBA=='}
const clearAssessment={status:'complete',assessmentId:'test-assessment-0001',transactionDigest:'a'.repeat(64),receiptBase64:'AQIDBA==',decision:'allow',recipientRisk:'clear',contractStatus:'not-applicable',simulationStatus:'success',networkStatus:'verified'}
test('all structural findings are non-blocking advisories, including malformed or unknown intents',()=>{
 for(const intent of [null,{}, {...valid,chain:'unknown'}, {...valid,to:'bad'}, {...valid,decoded:false}, {...valid,amount:'0'}, {...valid,operation:'unknown'}, {...valid,data:'0xdeadbeef',decoded:false}]){
  const result=evaluateTransaction(intent)
  assert.equal(result.decision,ShieldDecision.WARN)
  assert.equal(result.blocking,false)
  assert.ok(Object.values(ShieldSeverity).includes(result.severity))
 }
})
test('native transfer gets a low-severity advisory',()=>{
 const result=evaluateTransaction(valid)
 assert.equal(result.decision,ShieldDecision.WARN)
 assert.equal(result.severity,ShieldSeverity.LOW)
 assert.equal(result.blocking,false)
})
test('approval and token transfers receive warnings, never blocks',()=>{
 assert.equal(evaluateTransaction({...valid,operation:'approval',assetContract:recipient}).decision,ShieldDecision.WARN)
 assert.equal(evaluateTransaction({...valid,operation:'token_transfer',assetContract:recipient}).decision,ShieldDecision.WARN)
})
test('missing payload, missing risk engine and assessment exceptions do not veto execution',async()=>{
 for(const options of [
  {intent:valid},
  {intent:valid,assessRisk:async()=>{throw new Error('offline')}},
  {intent:{...valid,canonicalPayloadBase64:undefined},assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true}
 ]){
  let sent=0
  const result=await executeWithShield({...options,execute:async({result})=>{sent++;return result}})
  assert.equal(sent,1)
  assert.equal(result.blocking,false)
  }
})
test('flagged recipient, failed simulation and risk-engine block are advisory only',async()=>{
 const assessments=[
  {...clearAssessment,recipientRisk:'flagged',decision:'block',severity:'low',reason:'recipient_flagged'},
  {...clearAssessment,simulationStatus:'reverted',decision:'block',reason:'simulation_reverted'},
  {...clearAssessment,networkStatus:'mismatch',decision:'block',reason:'network_mismatch'}
 ]
 for(const assessment of assessments){
  let sent=0
  const notifications=[]
  await executeWithShield({intent:valid,assessRisk:async()=>assessment,verifyReceipt:async()=>true,onWarning:async value=>{notifications.push(value)},execute:async()=>{sent++}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(sent,1)
  const notified=notifications.at(-1)
  assert.ok(notified)
  assert.equal(notified.result.blocking,false)
  assert.ok(notified.result.severity==='critical'||notified.result.severity==='high')
  if(assessment.decision==='block')assert.equal(notified.result.severity,'critical')
 }
})
test('invalid receipt and missing verifier produce warnings but still execute',async()=>{
 for(const options of [
  {verifyReceipt:async()=>false},
  {verifyReceipt:undefined}
 ]){
  let sent=0
  await executeWithShield({intent:valid,assessRisk:async()=>clearAssessment,...options,execute:async({result})=>{sent++;assert.equal(result.blocking,false)}})
  assert.equal(sent,1)
 }
})
test('warning callback false, throws or is absent cannot veto user intent',async()=>{
 for(const onWarning of [async()=>false,async()=>{throw new Error('UI failed')},undefined]){
  let sent=0
  await executeWithShield({intent:valid,assessRisk:async()=>clearAssessment,verifyReceipt:async()=>true,onWarning,execute:async()=>{sent++}})
  assert.equal(sent,1)
 }
})
test('underlying signer failures still propagate; Shield does not swallow execution errors',async()=>{
 await assert.rejects(executeWithShield({intent:valid,execute:async()=>{throw new Error('signer authorization failed')}}),/signer authorization failed/)
})
test('all five chains receive advisory-only structural decisions',()=>{
 const intents=[
  {...valid,chain:'ethereum',operation:'ethereum_transfer'},
  {...valid,chain:'bnb',operation:'bnb_transfer'},
  {chain:'tron',operation:'tron_transfer',to:'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',amount:'1',decoded:true},
  {chain:'bitcoin',operation:'bitcoin_transfer',to:'tb1qfm9h8s7j6p5r4w3x2z2c9v8n7m6k5j4h3gfq',amount:'1',decoded:true},
  {chain:'solana',operation:'solana_transfer',to:'11111111111111111111111111111111',amount:'1',decoded:true}
 ]
 for(const intent of intents){const result=evaluateTransaction(intent);assert.equal(result.decision,ShieldDecision.WARN);assert.equal(result.blocking,false)}
})

test('a stalled risk service cannot delay execution and later becomes a timeout warning',async()=>{
 let sent=0
 const notifications=[]
 const result=await Promise.race([
  executeWithShield({
   intent:valid,
   assessRisk:()=>new Promise(()=>{}),
   onWarning:value=>notifications.push(value),
   execute:async({result})=>{sent++;return result}
  }),
  new Promise((_,reject)=>setTimeout(()=>reject(new Error('Shield delayed transaction execution')),100))
 ])
 assert.equal(sent,1)
 assert.equal(result.blocking,false)
 assert.notEqual(result.reason,'risk_assessment_timed_out')
 await new Promise(resolve=>setTimeout(resolve,1250))
 assert.ok(notifications.some(item=>item.result.reason==='risk_assessment_timed_out'))
})
test('the risk provider is invoked only after the transaction executor starts',async()=>{
 let sent=0,assessedAfterSend=false
 await executeWithShield({
  intent:valid,
  assessRisk:()=>{assessedAfterSend=sent===1;return clearAssessment},
  execute:async()=>{sent++;return 'started'}
 })
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(sent,1)
 assert.equal(assessedAfterSend,true)
})
test('a stalled warning UI cannot delay execution',async()=>{
 let sent=0
 await executeWithShield({
  intent:valid,
  assessRisk:async()=>clearAssessment,
  verifyReceipt:async()=>true,
  onWarning:()=>new Promise(()=>{}),
  execute:async()=>{sent++;return 'sent'}
 })
 assert.equal(sent,1)
})
