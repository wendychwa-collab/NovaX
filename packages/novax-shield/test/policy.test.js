import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateTransaction,executeWithShield,ShieldDecision,ShieldSeverity} from '../src/index.js'
const recipient='0x0000000000000000000000000000000000000001'
const valid={chain:'ethereum',operation:'ethereum_transfer',to:recipient,amount:'1000',decoded:true}
test('all transaction outcomes are advisory warnings, never blocks',()=>{
 for(const intent of [null,{}, {...valid,chain:'unknown'}, {...valid,to:'bad'}, {...valid,decoded:false}, {...valid,amount:'0'}, {...valid,operation:'approval'}]){
  const result=evaluateTransaction(intent)
  assert.equal(result.decision,ShieldDecision.WARN)
  assert.equal(result.blocking,false)
  assert.ok(Object.values(ShieldSeverity).includes(result.severity))
 }
})
test('risk levels distinguish ordinary transfers from high-risk or unparsed intents',()=>{
 assert.equal(evaluateTransaction(valid).severity,ShieldSeverity.LOW)
 assert.equal(evaluateTransaction({...valid,data:'0xdeadbeef',decoded:false}).severity,ShieldSeverity.CRITICAL)
 assert.equal(evaluateTransaction({...valid,operation:'approval'}).severity,ShieldSeverity.HIGH)
})
test('transfer executes even when warning is declined or warning UI throws',async()=>{
 let executed=0
 const value=await executeWithShield({intent:valid,onWarning:async()=>false,execute:async()=>{executed++;return 'sent'}})
 assert.equal(value,'sent')
 await executeWithShield({intent:valid,onWarning:async()=>{throw new Error('UI unavailable')},execute:async()=>{executed++}})
 assert.equal(executed,2)
})
test('transfer executes when no warning UI is connected',async()=>{
 let executed=0
 await executeWithShield({intent:valid,execute:async()=>{executed++}})
 assert.equal(executed,1)
})
test('all five chain transfer intents receive warnings, not blocks',()=>{
 const intents=[
  {...valid,chain:'ethereum',operation:'ethereum_transfer'},
  {...valid,chain:'bnb',operation:'bnb_transfer'},
  {chain:'tron',operation:'tron_transfer',to:'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',amount:'1',decoded:true},
  {chain:'bitcoin',operation:'bitcoin_transfer',to:'tb1qfm9h8s7j6p5r4w3x2z0c9v8n7m6k5j4h3g2f1e',amount:'1',decoded:true},
  {chain:'solana',operation:'solana_transfer',to:'11111111111111111111111111111111',amount:'1',decoded:true}
 ]
 for(const intent of intents)assert.equal(evaluateTransaction(intent).decision,ShieldDecision.WARN)
})

test('even critical or malformed-intent warnings do not suppress execution callback',async()=>{
 let executed=0
 const cases=[null,{chain:'ethereum',operation:'ethereum_transfer',to:'bad',amount:'not-an-amount',decoded:false},{chain:'unknown',operation:'unknown',to:'',data:'0xdeadbeef'}]
 for(const intent of cases){
  await executeWithShield({intent,onWarning:async({result})=>{assert.equal(result.decision,ShieldDecision.WARN);assert.equal(result.blocking,false)},execute:async()=>{executed++}})
 }
 assert.equal(executed,cases.length)
})
