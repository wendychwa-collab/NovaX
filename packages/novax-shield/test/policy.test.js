import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateTransaction,executeWithShield,ShieldDecision,ShieldSeverity,ShieldBlockedError,ShieldConfirmationRequiredError} from '../src/index.js'
const recipient='0x0000000000000000000000000000000000000001'
const valid={chain:'ethereum',operation:'ethereum_transfer',to:recipient,amount:'1000',decoded:true}

test('unknown, malformed and unparsed transactions are blocked',()=>{
 for(const intent of [null,{}, {...valid,chain:'unknown'}, {...valid,to:'bad'}, {...valid,decoded:false}, {...valid,amount:'0'}, {...valid,operation:'unknown'}, {...valid,data:'0xdeadbeef',decoded:false}]){
  const result=evaluateTransaction(intent)
  assert.equal(result.decision,ShieldDecision.BLOCK)
  assert.equal(result.blocking,true)
  assert.ok(Object.values(ShieldSeverity).includes(result.severity))
 }
})
test('standard transfers require explicit user confirmation',()=>{
 const result=evaluateTransaction(valid)
 assert.equal(result.decision,ShieldDecision.WARN)
 assert.equal(result.severity,ShieldSeverity.LOW)
})
test('approval is high-risk and requires explicit confirmation',()=>{
 const result=evaluateTransaction({...valid,operation:'approval'})
 assert.equal(result.decision,ShieldDecision.WARN)
 assert.equal(result.severity,ShieldSeverity.HIGH)
})
test('blocked transaction never reaches execution',async()=>{
 let executed=0
 await assert.rejects(executeWithShield({intent:{...valid,to:'bad'},confirm:async()=>true,execute:async()=>{executed++}}),ShieldBlockedError)
 assert.equal(executed,0)
})
test('missing, declined, throwing and false confirmations fail closed',async()=>{
 let executed=0
 const execute=async()=>{executed++;return 'sent'}
 await assert.rejects(executeWithShield({intent:valid,execute}),ShieldConfirmationRequiredError)
 await assert.rejects(executeWithShield({intent:valid,confirm:async()=>false,execute}),ShieldConfirmationRequiredError)
 await assert.rejects(executeWithShield({intent:valid,confirm:async()=>{throw new Error('UI failed')},execute}),ShieldConfirmationRequiredError)
 await assert.rejects(executeWithShield({intent:valid,confirm:async()=>undefined,execute}),ShieldConfirmationRequiredError)
 assert.equal(executed,0)
})
test('literal true confirmation is required before execution',async()=>{
 let executed=0
 const value=await executeWithShield({intent:valid,confirm:async()=>true,execute:async()=>{executed++;return 'sent'}})
 assert.equal(value,'sent')
 assert.equal(executed,1)
})
test('all five chain transfer intent types can be reviewed',()=>{
 const intents=[
  {...valid,chain:'ethereum',operation:'ethereum_transfer'},
  {...valid,chain:'bnb',operation:'bnb_transfer'},
  {chain:'tron',operation:'tron_transfer',to:'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',amount:'1',decoded:true},
  {chain:'bitcoin',operation:'bitcoin_transfer',to:'tb1qfm9h8s7j6p5r4w3x2z0c9v8n7m6k5j4h3g2f1e',amount:'1',decoded:true},
  {chain:'solana',operation:'solana_transfer',to:'11111111111111111111111111111111',amount:'1',decoded:true}
 ]
 for(const intent of intents)assert.equal(evaluateTransaction(intent).decision,ShieldDecision.WARN)
})
test('invalid token contract and unsupported Bitcoin token transfer are blocked',()=>{
 assert.equal(evaluateTransaction({...valid,operation:'token_transfer',assetContract:'bad'}).decision,ShieldDecision.BLOCK)
 assert.equal(evaluateTransaction({chain:'bitcoin',operation:'token_transfer',to:'tb1qfm9h8s7j6p5r4w3x2z0c9v8n7m6k5j4h3g2f1e',assetContract:'x',amount:'1',decoded:true}).decision,ShieldDecision.BLOCK)
})
