import {useCallback} from 'react'
import {useAccount} from '@tetherto/wdk-react-native-core'
import {executeWithShield,type ShieldIntent,type ShieldResult,type ShieldRiskAssessment} from '@novax/shield'
import type {NovaXChain,NovaXMobileAccount,NovaXMobileTransaction} from '@novax/wallet-core/mobile-contract'
import {verifyTestnetEndpoint} from '../config/wdk'

export type NovaXShieldRiskAssessor=(context:{intent:ShieldIntent;structural:ShieldResult})=>Promise<ShieldRiskAssessment>|ShieldRiskAssessment
export type NovaXShieldConfirmation=(context:{intent:ShieldIntent;result:ShieldResult;assessment:ShieldRiskAssessment|null})=>Promise<boolean>|boolean
export type NovaXShieldOptions=Readonly<{assessRisk?:NovaXShieldRiskAssessor;verifyReceipt?:(context:{intent:ShieldIntent;assessment:ShieldRiskAssessment})=>Promise<boolean>|boolean;confirm?:NovaXShieldConfirmation}>

/**
 * Ordinary BIP-39 WDK account adapter only; never use this account as a Vault signer.
 * Mobile WDK sends are fail-closed. A canonical unsigned-payload builder and connected risk assessor must verify
 * recipient, contract (where applicable), simulation and network before a
 * separate explicit confirmation can reach account.send().
 */
export function useShieldedAccount(network:NovaXChain,accountIndex=0,shield:NovaXShieldOptions={}):NovaXMobileAccount{
 const account=useAccount({network,accountIndex})
 const getAddress=useCallback(async()=>{
  if(!account.address)throw new Error('NovaX account address is not ready')
  return account.address
 },[account.address])
 const getBalance=useCallback(async(assets:readonly unknown[])=>{
  await verifyTestnetEndpoint(network)
  return account.getBalance(assets as Parameters<typeof account.getBalance>[0])
 },[account.getBalance,network])
 const quoteSendTransaction=useCallback(async(params:Parameters<typeof account.send>[0])=>{
  await verifyTestnetEndpoint(network)
  const quote=await account.estimateFee(params)
  if(!quote.success||!quote.fee)throw new Error('Unable to obtain a reliable fee quote; transaction was not submitted')
  return quote
 },[account.estimateFee,network])
 const sendTransaction=useCallback(async(transaction:NovaXMobileTransaction)=>{
  await verifyTestnetEndpoint(network)
  const native=transaction.asset.isNative()
  const contract=transaction.asset.getContractAddress()
  const intent:ShieldIntent={
   chain:network,
   operation:native?`${network}_transfer`:'token_transfer',
   to:transaction.to,
   amount:transaction.amount,
   decoded:native,
   ...(native?{}:{assetContract:contract||''})
  }
  return executeWithShield({
   intent,
   assessRisk:shield.assessRisk,
   verifyReceipt:shield.verifyReceipt,
   confirm:shield.confirm,
   execute:()=>account.send(transaction as Parameters<typeof account.send>[0])
  })
 },[account.send,network,shield.assessRisk,shield.verifyReceipt,shield.confirm])
 const signMessage=useCallback(async(message:string)=>{
  await verifyTestnetEndpoint(network)
  return account.sign(message)
 },[account.sign,network])
 const verifyMessage=useCallback(async(message:string,signature:string)=>{
  await verifyTestnetEndpoint(network)
  return account.verify(message,signature)
 },[account.verify,network])
 return{chain:network,address:account.address,isLoading:account.isLoading,error:account.error,getAddress,getBalance,quoteSendTransaction,sendTransaction,signMessage,verifyMessage}
}
