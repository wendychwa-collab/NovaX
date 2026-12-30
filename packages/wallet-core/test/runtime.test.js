import test from 'node:test'
import assert from 'node:assert/strict'
import {createNovaXRuntime,ShieldConfirmationRequiredError} from '../src/runtime.js'
const PHRASE='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const RPC={ethereum:'https://ethereum-sepolia-rpc.publicnode.com',bnb:'https://bsc-testnet-rpc.publicnode.com',tron:'https://api.shasta.trongrid.io',bitcoin:'https://bitcoin-testnet.blockstream.info',solana:'https://api.devnet.solana.com'}
test('derives and format-validates addresses for all five WDK testnet managers',async()=>{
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
test('blocks signing until the Shield confirmation callback exists',async()=>{
 const runtime=await createNovaXRuntime({mnemonic:PHRASE,rpc:RPC,verifyNetworks:false})
 try{const account=await runtime.getAccount('ethereum');await assert.rejects(account.sendTransaction({to:'0x0000000000000000000000000000000000000001',value:1n}),e=>e instanceof ShieldConfirmationRequiredError&&e.reason==='confirmation_ui_not_connected')}finally{runtime.dispose()}
})
