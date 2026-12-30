import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateTransaction,executeWithShield,ShieldDecision} from '../src/index.js'
const recipient='0x0000000000000000000000000000000000000001'
const valid={chain:'ethereum',operation:'ethereum_transfer',to:recipient,amount:'1000',decoded:true}
test('blocks null, incomplete and unknown transaction intents',()=>{
 assert.equal(evaluateTransaction(null).decision,ShieldDecision.BLOCK)
 assert.equal(evaluateTransaction({chain:'ethereum'}).decision,ShieldDecision.BLOCK)
 assert.equal(evaluateTransaction({...valid,chain:'unknown'}).decision,ShieldDecision.BLOCK)
})
test('blocks invalid addresses, unknown calldata, bad amounts and approvals',()=>{
 assert.equal(evaluateTransaction({...valid,to:'0x123'}).reason,'invalid_or_unsupported_recipient')
 assert.equal(evaluateTransaction({...valid,data:'0xdeadbeef',decoded:false}).reason,'unparsed_contract_calldata')
 assert.equal(evaluateTransaction({...valid,amount:'0'}).reason,'invalid_transfer_amount')
 assert.equal(evaluateTransaction({...valid,operation:'approval'}).reason,'approval_signing_disabled_pending_allowance_decoder')
})
test('parsed transfer still requires explicit confirmation',()=>{
 assert.equal(evaluateTransaction(valid).decision,ShieldDecision.WARN)
})
test('execution never runs when confirmation is missing or declined',async()=>{
 let executed=0
 await assert.rejects(executeWithShield({intent:valid,execute:async()=>{executed++}}),/requires a confirmation UI/)
 await assert.rejects(executeWithShield({intent:valid,confirm:async()=>false,execute:async()=>{executed++}}),/user declined/)
 assert.equal(executed,0)
})
test('execution runs only after explicit user confirmation',async()=>{
 const value=await executeWithShield({intent:valid,confirm:async()=>true,execute:async()=>{return 'signed-test-result'}})
 assert.equal(value,'signed-test-result')
})
test('validates TRON, Bitcoin and Solana recipient address formats',()=>{
 assert.equal(evaluateTransaction({chain:'tron',operation:'tron_transfer',to:'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',amount:'1',decoded:true}).decision,ShieldDecision.WARN)
 assert.equal(evaluateTransaction({chain:'bitcoin',operation:'bitcoin_transfer',to:'tb1qfm9h8s7j6p5r4w3x2z0c9v8n7m6k5j4h3g2f1e',amount:'1',decoded:true}).decision,ShieldDecision.WARN)
 assert.equal(evaluateTransaction({chain:'solana',operation:'solana_transfer',to:'11111111111111111111111111111111',amount:'1',decoded:true}).decision,ShieldDecision.WARN)
})
