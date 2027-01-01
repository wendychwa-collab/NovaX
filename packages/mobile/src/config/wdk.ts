import type { WdkConfigs } from '@tetherto/wdk-react-native-core'
const BTC_ELECTRUM_HOST='bitcoin-testnet.blockstream.info'
const BITCOIN_TESTNET_GENESIS='000000000933ea01ad0ee984209779baaec3ced90fa3f408719526f8d77f4943'
const TRON_SHASTA_CHAIN_ID='0x94a9059e'
const BITCOIN_CONFIG={network:'testnet',type:'p2wpkh',client:{type:'electrum',clientConfig:{host:BTC_ELECTRUM_HOST,port:50002,protocol:'tls'}}}
export const NOVAX_RPC_ENDPOINTS={ethereum:'https://ethereum-sepolia-rpc.publicnode.com',bnb:'https://bsc-testnet-rpc.publicnode.com',tron:'https://api.shasta.trongrid.io',solana:'https://api.devnet.solana.com',bitcoin:'https://bitcoin-testnet.blockstream.info'} as const
export const NOVAX_NETWORKS=[{id:'ethereum',label:'Ethereum Sepolia',chainId:11155111},{id:'bnb',label:'BNB Chain Testnet',chainId:97},{id:'tron',label:'TRON Shasta',chainId:'shasta'},{id:'bitcoin',label:'Bitcoin Testnet',chainId:'testnet'},{id:'solana',label:'Solana Devnet',chainId:'devnet'}] as const
export const wdkConfigs:WdkConfigs={networks:{
ethereum:{blockchain:'ethereum',config:{provider:NOVAX_RPC_ENDPOINTS.ethereum,chainId:11155111}},
bnb:{blockchain:'ethereum',config:{provider:NOVAX_RPC_ENDPOINTS.bnb,chainId:97}},
tron:{blockchain:'tron',config:{provider:NOVAX_RPC_ENDPOINTS.tron,transferMaxFee:10000000n}},
bitcoin:{blockchain:'bitcoin',config:BITCOIN_CONFIG},
solana:{blockchain:'solana',config:{provider:NOVAX_RPC_ENDPOINTS.solana,commitment:'confirmed'}}
}}
const SOLANA_DEVNET_GENESIS='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
async function rpcResult(url:string,method:string):Promise<unknown>{
 const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:[]})})
 if(!response.ok)throw new Error('NovaX Shield: unable to verify network identity')
 const body=await response.json() as {result?:unknown,error?:unknown}
 if(body.error||body.result===undefined)throw new Error('NovaX Shield: invalid network identity response')
 return body.result
}
export async function verifyTestnetEndpoint(network:string):Promise<void>{
 if(network==='ethereum'||network==='bnb'){
  const result=await rpcResult(NOVAX_RPC_ENDPOINTS[network],'eth_chainId')
  const expected=network==='ethereum'?'0xaa36a7':'0x61'
  if(String(result).toLowerCase()!==expected)throw new Error('NovaX Shield: RPC chain ID does not match the selected testnet')
  return
 }
 if(network==='solana'){
  const result=await rpcResult(NOVAX_RPC_ENDPOINTS.solana,'getGenesisHash')
  if(result!==SOLANA_DEVNET_GENESIS)throw new Error('NovaX Shield: endpoint is not Solana Devnet')
  return
 }
 if(network==='tron'){
  const result=await rpcResult(new URL('/jsonrpc',NOVAX_RPC_ENDPOINTS.tron).toString(),'eth_chainId')
  if(String(result).toLowerCase()!==TRON_SHASTA_CHAIN_ID)throw new Error('NovaX Shield: endpoint is not TRON Shasta')
  return
 }
 if(network==='bitcoin'){
  const response=await fetch('https://bitcoin-testnet.blockstream.info/api/block-height/0',{headers:{accept:'text/plain'}})
  if(!response.ok)throw new Error('NovaX Shield: unable to verify Bitcoin Testnet identity')
  const genesis=(await response.text()).trim().toLowerCase()
  if(genesis!==BITCOIN_TESTNET_GENESIS)throw new Error('NovaX Shield: endpoint is not Bitcoin Testnet')
  if(BITCOIN_CONFIG.network!=='testnet'||BTC_ELECTRUM_HOST!=='bitcoin-testnet.blockstream.info')throw new Error('NovaX Shield: Bitcoin wallet configuration is not Testnet')
  return
 }
 throw new Error('NovaX Shield: unsupported network')
}
