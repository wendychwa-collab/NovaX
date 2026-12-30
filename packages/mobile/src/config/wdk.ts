import type { WdkConfigs } from '@tetherto/wdk-react-native-core'
const BTC_ELECTRUM_HOST='bitcoin-testnet.blockstream.info'
const BITCOIN_CONFIG={network:'testnet',type:'p2wpkh',client:{type:'electrum',clientConfig:{host:BTC_ELECTRUM_HOST,port:50002,protocol:'tls'}}}
const RPC={ethereum:'https://ethereum-sepolia-rpc.publicnode.com',bnb:'https://bsc-testnet-rpc.publicnode.com',tron:'https://api.shasta.trongrid.io',solana:'https://api.devnet.solana.com'} as const
export const NOVAX_NETWORKS=[{id:'ethereum',label:'Ethereum Sepolia',chainId:11155111},{id:'bnb',label:'BNB Chain Testnet',chainId:97},{id:'tron',label:'TRON Shasta',chainId:'shasta'},{id:'bitcoin',label:'Bitcoin Testnet',chainId:'testnet'},{id:'solana',label:'Solana Devnet',chainId:'devnet'}] as const
export const wdkConfigs:WdkConfigs={networks:{
ethereum:{blockchain:'ethereum',config:{provider:RPC.ethereum,chainId:11155111}},
bnb:{blockchain:'ethereum',config:{provider:RPC.bnb,chainId:97}},
tron:{blockchain:'tron',config:{provider:RPC.tron,transferMaxFee:10000000n}},
bitcoin:{blockchain:'bitcoin',config:BITCOIN_CONFIG},
solana:{blockchain:'solana',config:{provider:RPC.solana,commitment:'confirmed'}}
}}
const SOLANA_DEVNET_GENESIS='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export async function verifyTestnetEndpoint(network:string):Promise<void>{
 if(network==='ethereum'||network==='bnb'){
  const response=await fetch(RPC[network],{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]})})
  if(!response.ok)throw new Error('NovaX Shield: unable to verify EVM testnet RPC')
  const body=await response.json()
  const expected=network==='ethereum'?11155111n:97n
  if(!body.result||BigInt(body.result)!==expected)throw new Error('NovaX Shield: RPC chain ID does not match the selected testnet')
  return
 }
 if(network==='solana'){
  const response=await fetch(RPC.solana,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getGenesisHash',params:[]})})
  if(!response.ok)throw new Error('NovaX Shield: unable to verify Solana Devnet RPC')
  const body=await response.json()
  if(body.result!==SOLANA_DEVNET_GENESIS)throw new Error('NovaX Shield: Solana endpoint is not Devnet')
  return
 }
 if(network==='tron'){
  if(new URL(RPC.tron).hostname!=='api.shasta.trongrid.io')throw new Error('NovaX Shield: TRON endpoint is not Shasta')
  return
 }
 if(network==='bitcoin'){
  if(BITCOIN_CONFIG.network!=='testnet'||BTC_ELECTRUM_HOST!=='bitcoin-testnet.blockstream.info')throw new Error('NovaX Shield: Bitcoin endpoint is not Testnet')
  return
 }
 throw new Error('NovaX Shield: unsupported network')
}
