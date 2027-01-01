import test from 'node:test'
import assert from 'node:assert/strict'
import {createNovaXRuntime,createShieldedAccount,verifyTestnetEndpoints,verifyRecoveredWalletAddresses} from '../src/runtime.js'
const PHRASE='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const CLEAR_SHIELD_ASSESSMENT={status:'complete',assessmentId:'test-assessment-0001',transactionDigest:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',receiptBase64:'AQIDBA==',decision:'allow',recipientRisk:'clear',contractStatus:'not-applicable',simulationStatus:'success',networkStatus:'verified'}
const RPC={ethereum:'https://ethereum-sepolia-rpc.publicnode.com',bnb:'https://bsc-testnet-rpc.publicnode.com',tron:'https://api.shasta.trongrid.io',bitcoin:'https://bitcoin-testnet.blockstream.info',solana:'https://api.devnet.solana.com'}
test('derives local addresses for all five WDK managers (network identity is tested separately)',async()=>{
 const runtime=await createNovaXRuntime({mnemonic:PHRASE,rpc:RPC,confirmTransaction:async()=>false,verifyNetworks:false})
 try{
  assert.deepEqual(runtime.configuredChains,['ethereum','bnb','tron','bitcoin','solana'])
  const addresses={}
  for(const chain of runtime.configuredChains){addresses[chain]=await runtime.getAddress(chain);assert.equal(typeof addresses[chain],'string');assert.ok(addresses[chain].length>20)}
  assert.match(addresses.ethereum,/^0x[0-9a-fA-F]{40}$/)
  assert.match(addresses.bnb,/^0x[0-9a-fA-F]{40}$/)
  assert.match(addresses.tron,/^T[1-9A-HJ-NP-Za-km-z]{33}$/)
  assert.match(addresses.bitcoin,/^tb1[ac-hj-np-z02-9]{20,}$/)
  assert.match(addresses.solana,/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
  assert.equal(addresses.ethereum,addresses.bnb)
 }finally{runtime.dispose()}
})
test('rejects insecure or wrong-network endpoint settings',async()=>{
 await assert.rejects(createNovaXRuntime({mnemonic:PHRASE,rpc:{...RPC,bnb:'http://bad.invalid'},verifyNetworks:false}),/HTTPS testnet RPC/)
 await assert.rejects(createNovaXRuntime({mnemonic:PHRASE,rpc:{...RPC,bitcoin:'https://bitcoin-mainnet.blockstream.info'},verifyNetworks:false}),/Bitcoin must use testnet Electrum/)
})
test('Shield risk engine unavailable is advisory-only and does not veto transfer',async()=>{
 let sends=0,warnings=0
 const account=createShieldedAccount({sendTransaction:async()=>{sends++;return 'broadcasted'}},'ethereum',async context=>{warnings++;assert.equal(context.result.blocking,false);return false})
 assert.equal(await account.sendTransaction({to:'0x0000000000000000000000000000000000000001',value:1n,unsignedPayloadBase64:'AQIDBA=='}),'broadcasted')
 assert.equal(warnings,1)
 assert.equal(sends,1)
})
test('declining or failing the Shield warning UI cannot veto the signer',async()=>{
 for(const warning of [async()=>false,async()=>{throw new Error('UI unavailable')} ]){
  let sends=0,warnings=0
  const account=createShieldedAccount({sendTransaction:async()=>{sends++;return 'broadcasted'}},'ethereum',async context=>{warnings++;assert.equal(context.result.blocking,false);return warning() },async()=>CLEAR_SHIELD_ASSESSMENT,async()=>true)
  assert.equal(await account.sendTransaction({to:'0x0000000000000000000000000000000000000001',value:1n,unsignedPayloadBase64:'AQIDBA=='}),'broadcasted')
  assert.equal(warnings,1)
  assert.equal(sends,1)
 }
})


const BITCOIN_TESTNET_GENESIS='000000000933ea01ad0ee984209779baaec3ced90fa3f408719526f8d77f4943'
function mockNetworkFetch({tron='0x94a9059e',bitcoin=BITCOIN_TESTNET_GENESIS}={}){
 return async(url,init={})=>{
  if(url.includes('/jsonrpc')){
   const body=JSON.parse(init.body)
   if(body.method!=='eth_chainId')throw new Error('Unexpected TRON identity method')
   return{ok:true,json:async()=>({jsonrpc:'2.0',id:1,result:tron})}
  }
  if(url.includes('ethereum-sepolia'))return{ok:true,json:async()=>({result:'0xaa36a7'})}
  if(url.includes('bsc-testnet'))return{ok:true,json:async()=>({result:'0x61'})}
  if(url.includes('api.devnet.solana'))return{ok:true,json:async()=>({result:'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'})}
  if(url.includes('/api/block-height/0'))return{ok:true,text:async()=>bitcoin}
  throw new Error('Unexpected test URL: '+url)
 }
}
test('attests all five actual testnet identities before runtime use',async()=>{
 const result=await verifyTestnetEndpoints(RPC,{fetchImpl:mockNetworkFetch()})
 assert.deepEqual(result,{ethereum:11155111,bnb:97,tron:'shasta',bitcoin:'testnet',solana:'devnet'})
})
test('rejects a TRON endpoint that reports the wrong chain ID',async()=>{
 await assert.rejects(verifyTestnetEndpoints(RPC,{fetchImpl:mockNetworkFetch({tron:'0x2b6653dc'})}),/TRON endpoint is not Shasta/)
})
test('rejects a Bitcoin endpoint that reports the wrong genesis block',async()=>{
 await assert.rejects(verifyTestnetEndpoints(RPC,{fetchImpl:mockNetworkFetch({bitcoin:'000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f'})}),/Bitcoin endpoint is not Bitcoin Testnet/)
})

test('rejects incorrect Ethereum, BNB and Solana network identities',async()=>{
 const badEthereum=async(url,init={})=>url.includes('ethereum-sepolia')?{ok:true,json:async()=>({result:'0x1'})}:mockNetworkFetch()(url,init)
 await assert.rejects(verifyTestnetEndpoints(RPC,{fetchImpl:badEthereum}),/Ethereum endpoint is not Sepolia/)
 const badBnb=async(url,init={})=>url.includes('bsc-testnet')?{ok:true,json:async()=>({result:'0x38'})}:mockNetworkFetch()(url,init)
 await assert.rejects(verifyTestnetEndpoints(RPC,{fetchImpl:badBnb}),/BNB endpoint is not BNB Chain Testnet/)
 const badSolana=async(url,init={})=>url.includes('api.devnet.solana')?{ok:true,json:async()=>({result:'mainnet-genesis'})}:mockNetworkFetch()(url,init)
 await assert.rejects(verifyTestnetEndpoints(RPC,{fetchImpl:badSolana}),/Solana endpoint is not Devnet/)
})

test('normalizes BigInt native amounts and emits a non-blocking Shield advisory',async()=>{
 let warning
 const account=createShieldedAccount({sendTransaction:async()=> 'broadcasted'},'ethereum',async context=>{warning=context;return true},async()=>CLEAR_SHIELD_ASSESSMENT,async()=>true)
 assert.equal(await account.sendTransaction({to:'0x0000000000000000000000000000000000000001',value:1n,unsignedPayloadBase64:'AQIDBA=='}),'broadcasted')
 assert.equal(warning.intent.amount,'1')
 assert.equal(warning.result.blocking,false)
})


test('the same Shield middleware remains advisory-only on all five chains',async()=>{
 const samples={
  ethereum:{to:'0x0000000000000000000000000000000000000001',value:1n,unsignedPayloadBase64:'AQIDBA=='},
  bnb:{to:'0x0000000000000000000000000000000000000001',value:1n,unsignedPayloadBase64:'AQIDBA=='},
  tron:{to:'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',amount:'1',unsignedPayloadBase64:'AQIDBA=='},
  bitcoin:{to:'tb1qfm7v6q9s0k4n2p8r5w3x6c9d7e2f4g5h6j7k8l',amount:'1',unsignedPayloadBase64:'AQIDBA=='},
  solana:{to:'11111111111111111111111111111111',amount:'1',unsignedPayloadBase64:'AQIDBA=='}
 }
 for(const chain of ['ethereum','bnb','tron','bitcoin','solana']){
  let sent=0,warned=0
  const account=createShieldedAccount({
   sendTransaction:async()=>{sent++;return chain+'-broadcasted'}
  },chain,async context=>{warned++;assert.equal(context.intent.chain,chain);assert.equal(context.result.blocking,false);return true},async()=>CLEAR_SHIELD_ASSESSMENT,async()=>true)
  assert.equal(await account.sendTransaction(samples[chain]),chain+'-broadcasted')
  assert.equal(warned,1,chain+' should emit one advisory warning')
  assert.equal(sent,1,chain+' send must not be vetoed by the warning callback')
 }
})


test('recovery verification re-derives and matches every full address across all five WDK chains',async()=>{
 const runtime=await createNovaXRuntime({mnemonic:PHRASE,rpc:RPC,verifyNetworks:false})
 let expectedAddresses
 try{
  expectedAddresses={}
  for(const chain of runtime.configuredChains)expectedAddresses[chain]=await runtime.getAddress(chain)
 }finally{runtime.dispose()}
 const recovered=await verifyRecoveredWalletAddresses({mnemonic:PHRASE,rpc:RPC,expectedAddresses,verifyNetworks:false})
 assert.deepEqual(recovered,expectedAddresses)
 await assert.rejects(verifyRecoveredWalletAddresses({
  mnemonic:PHRASE,rpc:RPC,verifyNetworks:false,
  expectedAddresses:{...expectedAddresses,solana:'11111111111111111111111111111111'}
 }),/wallet identity does not match/)
})

test('recovery verification requires independently recorded full addresses for all five chains',async()=>{
 await assert.rejects(verifyRecoveredWalletAddresses({mnemonic:PHRASE,rpc:RPC,expectedAddresses:{ethereum:'0x1234'},verifyNetworks:false}),/All five/)
})
