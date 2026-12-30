import type { WdkConfigs } from '@tetherto/wdk-react-native-core'
const RPC={ethereum:'https://ethereum-sepolia-rpc.publicnode.com',bnb:'https://bsc-testnet-rpc.publicnode.com',tron:'https://api.shasta.trongrid.io',solana:'https://api.devnet.solana.com'} as const
export const NOVAX_NETWORKS=[{id:'ethereum',label:'Ethereum Sepolia',chainId:11155111},{id:'bnb',label:'BNB Chain Testnet',chainId:97},{id:'tron',label:'TRON Shasta',chainId:'shasta'},{id:'bitcoin',label:'Bitcoin Testnet',chainId:'testnet'},{id:'solana',label:'Solana Devnet',chainId:'devnet'}] as const
const EVM_DELEGATION_ADDRESS='0xe6Cae83BdE06E4c305530e199D7217f42808555B'
export const wdkConfigs:WdkConfigs={networks:{
ethereum:{blockchain:'ethereum',config:{provider:RPC.ethereum,chainId:11155111,bundlerUrl:'',delegationAddress:EVM_DELEGATION_ADDRESS,isSponsored:false}},
bnb:{blockchain:'ethereum',config:{provider:RPC.bnb,chainId:97,bundlerUrl:'',delegationAddress:EVM_DELEGATION_ADDRESS,isSponsored:false}},
tron:{blockchain:'tron',config:{provider:RPC.tron,transferMaxFee:10000000n}},
bitcoin:{blockchain:'bitcoin',config:{network:'testnet',type:'p2wpkh',client:{type:'electrum',clientConfig:{host:'bitcoin-testnet.blockstream.info',port:50002,protocol:'tls'}}}},
solana:{blockchain:'solana',config:{provider:RPC.solana,commitment:'confirmed'}}
}}