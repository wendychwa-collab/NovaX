import {executeWithShield,type ShieldIntent,type ShieldResult,type ShieldRiskAssessment} from '@novax/shield'
import {vaultNativeEngine} from './vault-native-engine'
import type {VaultTransactionRequest} from './vault-native-key-engine.contract'
import {assertVaultSignedArtifactForBroadcast,assertVaultWdkPublicBuildRequest,type VaultPublicChainGateway,type VaultUnsignedTransactionBuildRequest,type VaultUnsignedTransaction} from './vault-public-chain-gateway'
type RiskAssessor=(context:{intent:ShieldIntent;structural:ShieldResult})=>Promise<ShieldRiskAssessment>|ShieldRiskAssessment
type ReceiptVerifier=(context:{intent:ShieldIntent;assessment:ShieldRiskAssessment})=>Promise<boolean>|boolean
/** Advisory-only UI notification. Its return value is ignored and it is never awaited. */
type ShieldWarningPresenter=(context:{intent:ShieldIntent;result:ShieldResult;assessment:ShieldRiskAssessment|null})=>Promise<unknown>|unknown
type TransactionParser=(unsigned:VaultUnsignedTransaction)=>Promise<Omit<ShieldIntent,'canonicalPayloadBase64'>>|Omit<ShieldIntent,'canonicalPayloadBase64'>

/**
 * The required onShieldWarning callback presents the advisory severity/reason.
 * It is deliberately non-blocking: callback return values, exceptions and delays
 * never authorize, veto or pause the native signer/broadcaster.
 *
 * Single transaction orchestration boundary:
 * public WDK build -> best-effort Shield parsing/risk advice -> native Vault
 * payload parsing, three-segment authorization and signing -> signed-artifact
 * validation -> WDK broadcast. Shield findings never gate execution.
 *
 * Release gate: this flow must stay blocked until every dependency below is real.
 * It remains unusable until the public gateway, parser, Shield provider and
 * verifier, native Vault engine and native confirmation UI are connected.
 */
export async function executeVaultTransactionWithShield(input:Readonly<{
 sessionId:string
 accountIndex:number
 buildInput:VaultUnsignedTransactionBuildRequest
 parseTransaction?:TransactionParser
 assessRisk?:RiskAssessor
 verifyReceipt?:ReceiptVerifier
 onShieldWarning:ShieldWarningPresenter
 gateway:VaultPublicChainGateway
}>):Promise<Readonly<{transactionId:string;transactionDigest:string;shieldReceiptHash?:string}>>{
 assertVaultWdkPublicBuildRequest(input.buildInput)
 const unsigned=await input.gateway.buildUnsignedTransaction(input.buildInput)
 if(unsigned.chain!==input.buildInput.chain||unsigned.network!==input.buildInput.network||unsigned.networkId!==input.buildInput.networkId)throw new Error('NovaX transaction build returned a different chain or network')
 if(typeof unsigned.unsignedPayloadBase64!=='string'||unsigned.unsignedPayloadBase64.length<4)throw new Error('NovaX transaction builder returned no canonical unsigned payload')
 let intent:ShieldIntent
 let parserSucceeded=false
 try{
  const parsed=input.parseTransaction?await input.parseTransaction(unsigned):null
  if(parsed&&parsed.chain===unsigned.chain){
   intent={...parsed,canonicalPayloadBase64:unsigned.unsignedPayloadBase64}
   parserSucceeded=true
  }else{
   intent={chain:unsigned.chain,operation:'unparsed'}
  }
 }catch{
  // A Shield-only parser failure is a warning, not a transfer veto. The
  // native signer must independently parse and validate the exact payload.
  intent={chain:unsigned.chain,operation:'unparsed'}
 }
 return executeWithShield({
  intent,
  assessRisk:parserSucceeded?input.assessRisk:undefined,
  verifyReceipt:parserSucceeded?input.verifyReceipt:undefined,
  onWarning:input.onShieldWarning,
  execute:async()=>{
   // Shield is advisory-only. Missing, delayed, unverified or high-risk
   // assessments must not veto an otherwise valid user-authorized transfer.
   const chainPayloadMatches = (unsigned.chain==='ethereum'||unsigned.chain==='bnb')
    ? unsigned.payloadKind==='evm-transaction'
    : unsigned.chain==='tron' ? unsigned.payloadKind==='tron-transaction'
    : unsigned.chain==='bitcoin' ? unsigned.payloadKind==='bitcoin-psbt'
    : unsigned.payloadKind==='solana-transaction'
   if(!chainPayloadMatches)throw new Error('Vault WDK returned a payload kind that does not match its chain')
   const signingRequest={
    sessionId:input.sessionId,
    chain:unsigned.chain,
    network:unsigned.network,
    networkId:unsigned.networkId,
    accountIndex:input.accountIndex,
    payloadKind:unsigned.payloadKind,
    unsignedPayloadBase64:unsigned.unsignedPayloadBase64
   } as VaultTransactionRequest
   const artifact=await vaultNativeEngine.authorizeAndSignTransaction(signingRequest)
   assertVaultSignedArtifactForBroadcast(artifact)
   const sent=await input.gateway.broadcastSignedTransaction(artifact)
   if(typeof sent.transactionId!=='string'||!sent.transactionId.trim())throw new Error('WDK broadcast did not return a transaction identifier')
   return Object.freeze({
    transactionId:sent.transactionId,
    transactionDigest:artifact.transactionDigest,
    ...(artifact.shieldReceiptHash?{shieldReceiptHash:artifact.shieldReceiptHash}:{})
   })
  }
 })
}
