import WDK from '@tetherto/wdk'
import WalletManagerEvm from '@tetherto/wdk-wallet-evm'
import WalletManagerTron from '@tetherto/wdk-wallet-tron'
import WalletManagerBtc from '@tetherto/wdk-wallet-btc'
import WalletManagerSolana from '@tetherto/wdk-wallet-solana'
import { mnemonicToSeedSync, validateMnemonic } from 'bip39'
import { evaluateTransaction } from '../../novax-shield/src/index.js'

const CHAINS=['ethereum','bnb','tron','bitcoin','solana']
const SIGNING_METHODS=new Set(['sendTransaction','signTransaction','transfer','approve','sendRawTransaction','signAndSendTransaction','sign'])
const BTC_TESTNET_CLIENT={type:'electrum',clientConfig:{host:'bitcoin-testnet.blockstream.info',port:50002,protocol:'tls'}}
const SOLANA_DEVNET_GENESIS='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const TRON_SHASTA_CHAIN_ID='0x94a9059e'
const BITCOIN_TESTNET_GENESIS='000000000933ea01ad0ee984209779baaec3ced90fa3f408719526f8d77f4943'

export class ShieldConfirmationRequiredError extends Error {
  constructor(reason){super(`NovaX Shield blocked signing: ${reason}`);this.name='ShieldConfirmationRequiredError';this.reason=reason}
}
async function rpcCall(url,method,params=[],fetchImpl=fetch){
  const response=await fetchImpl(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  if(!response.ok)throw new Error(`Testnet RPC check failed: HTTP ${response.status}`)
  const body=await response.json()
  if(body.error||body.result===undefined)throw new Error('Testnet RPC returned an invalid response')
  return body.result
}
export async function verifyTestnetEndpoints(rpc,{fetchImpl=fetch}={}){
  if(typeof fetchImpl!=='function')throw new Error('A network fetch implementation is required')
  for(const chain of CHAINS){if(typeof rpc?.[chain]!=='string'||new URL(rpc[chain]).protocol!=='https:')throw new Error(`Missing HTTPS testnet endpoint for ${chain}`)}
  const eth=await rpcCall(rpc.ethereum,'eth_chainId',[],fetchImpl)
  if(BigInt(eth)!==11155111n)throw new Error('Ethereum endpoint is not Sepolia')
  const bnb=await rpcCall(rpc.bnb,'eth_chainId',[],fetchImpl)
  if(BigInt(bnb)!==97n)throw new Error('BNB endpoint is not BNB Chain Testnet (chain ID 97)')
  const sol=await rpcCall(rpc.solana,'getGenesisHash',[],fetchImpl)
  if(sol!==SOLANA_DEVNET_GENESIS)throw new Error('Solana endpoint is not Devnet')
  const tronUrl=new URL('/jsonrpc',rpc.tron).toString()
  const tronChain=await rpcCall(tronUrl,'eth_chainId',[],fetchImpl)
  if(String(tronChain).toLowerCase()!==TRON_SHASTA_CHAIN_ID)throw new Error('TRON endpoint is not Shasta (chain ID 0x94a9059e)')
  const bitcoinUrl=new URL('/api/block-height/0',rpc.bitcoin)
  if(bitcoinUrl.hostname!=='bitcoin-testnet.blockstream.info')throw new Error('Bitcoin endpoint must use the Blockstream Bitcoin Testnet service')
  const bitcoinResponse=await fetchImpl(bitcoinUrl.toString(),{method:'GET',headers:{accept:'text/plain'}})
  if(!bitcoinResponse.ok)throw new Error(`Bitcoin Testnet identity check failed: HTTP ${bitcoinResponse.status}`)
  const bitcoinGenesis=(await bitcoinResponse.text()).trim().toLowerCase()
  if(bitcoinGenesis!==BITCOIN_TESTNET_GENESIS)throw new Error('Bitcoin endpoint is not Bitcoin Testnet (genesis hash mismatch)')
  return Object.freeze({ethereum:11155111,bnb:97,tron:'shasta',bitcoin:'testnet',solana:'devnet'})
}
function normalizeAmount(value){
  if(typeof value==='bigint')return value.toString()
  if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)return String(value)
  return value
}
function toIntent(chain,method,args){
  const input=args?.[0]
  if(!input||typeof input!=='object')return{chain,operation:'unknown',to:''}
  if(method==='approve')return{chain,operation:'approval',to:input.spender||'',assetContract:input.token||'',amount:normalizeAmount(input.amount),decoded:true}
  if(method==='transfer')return{chain,operation:input.token?'token_transfer':`${chain}_transfer`,to:input.recipient||input.to||'',assetContract:input.token||'',amount:normalizeAmount(input.amount),decoded:true}
  const to=input.to||input.recipient||'',data=typeof input.data==='string'?input.data:''
  if(data&&data!=='0x'&&data!=='0x0')return{chain,operation:'contract_call',to,data,decoded:false}
  return{chain,operation:chain==='bitcoin'?'bitcoin_transfer':`${chain}_transfer`,to,amount:normalizeAmount(input.value??input.amount),decoded:true}
}
export function createShieldedAccount(account,chain,onShieldWarning){
  return new Proxy(account,{get(target,property){
    const value=Reflect.get(target,property,target)
    if(typeof property!=='string'||!SIGNING_METHODS.has(property)||typeof value!=='function')return typeof value==='function'?value.bind(target):value
    return async(...args)=>{
      const intent=toIntent(chain,property,args),result=evaluateTransaction(intent)
      if(typeof onShieldWarning==='function'){
        try{await onShieldWarning({chain,method:property,intent,decision:result})}catch{/* Advisory Shield UI errors never block a user operation. */}
      }
      return Reflect.apply(value,target,args)
    }
  }})
}
/** Only the local client passes unlocked phrases here. WDK receives zeroizable BIP-39 seed bytes, never the phrase string. */
export async function createBip39WalletRuntime({mnemonic,bip39Passphrase='',rpc,onShieldWarning,confirmTransaction,verifyNetworks=true}){
  if(!validateMnemonic(mnemonic))throw new Error('A valid unlocked mnemonic is required')
  if(typeof bip39Passphrase!=='string')throw new Error('BIP-39 passphrase must be a string')
  for(const chain of CHAINS){const endpoint=rpc?.[chain];if(typeof endpoint!=='string'||!endpoint.startsWith('https://'))throw new Error(`Missing HTTPS testnet RPC for ${chain}`)}
  if(verifyNetworks)await verifyTestnetEndpoints(rpc)
  else{
    if(new URL(rpc.tron).hostname!=='api.shasta.trongrid.io')throw new Error('TRON must use Shasta testnet')
    if(new URL(rpc.bitcoin).hostname!=='bitcoin-testnet.blockstream.info')throw new Error('Bitcoin must use testnet Electrum')
  }
  const seed=mnemonicToSeedSync(mnemonic.trim(),bip39Passphrase)
  let wdk
  try{
    wdk=new WDK(seed)
      .registerWallet('ethereum',WalletManagerEvm,{provider:rpc.ethereum})
      .registerWallet('bnb',WalletManagerEvm,{provider:rpc.bnb})
      .registerWallet('tron',WalletManagerTron,{provider:rpc.tron})
      .registerWallet('bitcoin',WalletManagerBtc,{network:'testnet',type:'p2wpkh',client:BTC_TESTNET_CLIENT})
      .registerWallet('solana',WalletManagerSolana,{provider:rpc.solana,commitment:'confirmed'})
    for(const chain of CHAINS)wdk.registerMiddleware(chain,async account=>createShieldedAccount(account,chain,onShieldWarning||confirmTransaction))
  }catch(error){wdk?.dispose();seed.fill(0);throw error}
  let disposed=false
  async function getAccount(chain,index=0){
    if(disposed)throw new Error('Wallet runtime has been disposed')
    if(!CHAINS.includes(chain))throw new Error('Unsupported NovaX chain')
    return wdk.getAccount(chain,index)
  }
  async function callAccount(chain,index,method,...args){
    const account=await getAccount(chain,index)
    if(typeof account[method]!=='function')throw new Error(`The ${chain} WDK account does not support ${method}()`)
    return Reflect.apply(account[method],account,args)
  }
  return Object.freeze({
    configuredChains:Object.freeze([...CHAINS]),
    getAccount,
    async getAddress(chain,index=0){return callAccount(chain,index,'getAddress')},
    async getBalance(chain,index=0){return callAccount(chain,index,'getBalance')},
    async getTokenBalance(chain,tokenAddress,index=0){return callAccount(chain,index,'getTokenBalance',tokenAddress)},
    async quoteSendTransaction(chain,transaction,index=0){return callAccount(chain,index,'quoteSendTransaction',transaction)},
    async quoteTokenTransfer(chain,options,index=0){return callAccount(chain,index,'quoteTransfer',options)},
    async sendTransaction(chain,transaction,index=0){return callAccount(chain,index,'sendTransaction',transaction)},
    async sendTokenTransfer(chain,options,index=0){return callAccount(chain,index,'transfer',options)},
    async getTransaction(chain,hash,index=0){return callAccount(chain,index,'getTransaction',hash)},
    async waitForTransaction(chain,hash,options,index=0){return callAccount(chain,index,'waitForTransaction',hash,options)},
    async getTransfers(chain,options,index=0){return callAccount(chain,index,'getTransfers',options)},
    dispose(){if(!disposed){disposed=true;wdk.dispose();seed.fill(0)}}
  })
}


/**
 * Re-derives the complete five-chain public wallet identity from the recovered
 * BIP-39 phrase and optional separately protected BIP-39 passphrase. Expected
 * full addresses must have been recorded independently when the backup was
 * created; never use a short key fingerprint as the recovery identity check.
 */
export async function deriveFiveChainAddresses({
  mnemonic,
  bip39Passphrase = '',
  rpc,
  verifyNetworks = true
}) {
  const runtime = await createBip39WalletRuntime({ mnemonic, bip39Passphrase, rpc, verifyNetworks })
  try {
    const addresses = {}
    for (const chain of CHAINS) addresses[chain] = await runtime.getAddress(chain)
    return Object.freeze(addresses)
  } finally {
    runtime.dispose()
  }
}

/**
 * Re-derives and compares all five full public addresses. Expected values
 * must come from the original wallet creation record, not from the restore.
 */
export async function verifyRecoveredWalletAddresses({
  mnemonic,
  bip39Passphrase = '',
  rpc,
  expectedAddresses,
  verifyNetworks = true
}) {
  if (!expectedAddresses || CHAINS.some(chain =>
    typeof expectedAddresses[chain] !== 'string' || !expectedAddresses[chain].trim()
  )) {
    throw new Error('All five independently recorded wallet addresses are required')
  }
  const recovered = await deriveFiveChainAddresses({ mnemonic, bip39Passphrase, rpc, verifyNetworks })
  for (const chain of CHAINS) {
    if (recovered[chain] !== expectedAddresses[chain]) {
      throw new Error('Recovered wallet identity does not match the independently recorded five-chain addresses')
    }
  }
  return recovered
}


/** @deprecated Ordinary BIP-39 wallet compatibility alias. Never use for Vault. */
export const createNovaXRuntime = createBip39WalletRuntime
