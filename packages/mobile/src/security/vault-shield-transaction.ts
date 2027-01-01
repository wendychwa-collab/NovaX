import {executeWithShield,type ShieldIntent,type ShieldResult,type ShieldRiskAssessment} from '@novax/shield'
import {vaultNativeEngine} from './vault-native-engine'
import type {VaultTransactionRequest} from './vault-native-key-engine.contract'
import {assertVaultSignedArtifactForBroadcast,assertVaultWdkPublicBuildRequest,type VaultPublicChainGateway,type VaultUnsignedTransactionBuildRequest,type VaultUnsignedTransaction} from './vault-public-chain-gateway'
type RiskAssessor=(context:{intent:ShieldIntent;structural:ShieldResult})=>Promise<ShieldRiskAssessment>|ShieldRiskAssessment
type ReceiptVerifier=(context:{intent:ShieldIntent;assessment:ShieldRiskAssessment})=>Promise<boolean>|boolean
type Confirmation=(context:{intent:ShieldIntent;result:ShieldResult;assessment:ShieldRiskAssessment|null})=>Promise<boolean>|boolean
type TransactionParser=(unsigned:VaultUnsignedTransaction)=>Promise<Omit<ShieldIntent,'canonicalPayloadBase64'>>|Omit<ShieldIntent,'canonicalPayloadBase64'>

/**
 * Single transaction orchestration boundary:
 * public WDK build -> parse exact unsigned payload -> Shield assessment + signed
 * receipt -> native Vault receipt verification / three-segment authorization /
 * signing -> signed-artifact validation -> WDK broadcast.
 *
 * Release gate: this flow must stay blocked until every dependency below is real.
 * It remains unusable until the public gateway, parser, Shield provider and
 * verifier, native Vault engine and native confirmation UI are connected.
 */
export async function executeVaultTransactionWithShield(input:Readonly<{
 sessionId:string
 accountIndex:number
 buildInput:VaultUnsignedTransactionBuildRequest
 parseTransaction:TransactionParser
 assessRisk:RiskAssessor
 verifyReceipt:ReceiptVerifier
 confirm:Confirmation
 gateway:VaultPublicChainGateway
}>):Promise<Readonly<{transactionId:string;transactionDigest:string;shieldReceiptHash:string}>>{
 assertVaultWdkPublicBuildRequest(input.buildInput)
 const unsigned=await input.gateway.buildUnsignedTransaction(input.buildInput)
 if(unsigned.chain!==input.buildInput.chain||unsigned.network!==input.buildInput.network||unsigned.networkId!==input.buildInput.networkId)throw new Error('NovaX transaction build returned a different chain or network')
 if(typeof unsigned.unsignedPayloadBase64!=='string'||unsigned.unsignedPayloadBase64.length<4)throw new Error('NovaX transaction builder returned no canonical unsigned payload')
 const parsed=await input.parseTransaction(unsigned)
 if(!parsed||parsed.chain!==unsigned.chain)throw new Error('Shield parser chain does not match the unsigned transaction')
 const intent:ShieldIntent={...parsed,canonicalPayloadBase64:unsigned.unsignedPayloadBase64}
 return executeWithShield({
  intent,
  assessRisk:input.assessRisk,
  verifyReceipt:input.verifyReceipt,
  confirm:input.confirm,
  execute:async({assessment})=>{
   // Shield remains advisory-only. The native Vault signer independently requires
   // a cryptographically verifiable one-transaction receipt before authorizing a signature.
   if(!assessment)throw new Error('Vault native signer requires a signed one-transaction Shield attestation; risk assessment is unavailable')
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
    unsignedPayloadBase64:unsigned.unsignedPayloadBase64,
    shieldReceiptBase64:assessment.receiptBase64,
    shieldTransactionDigest:assessment.transactionDigest
   } as VaultTransactionRequest
   const artifact=await vaultNativeEngine.authorizeAndSignTransaction(signingRequest)
   assertVaultSignedArtifactForBroadcast(artifact)
   if(artifact.transactionDigest.toLowerCase()!==assessment.transactionDigest.toLowerCase())throw new Error('Vault native signature digest does not match the Shield-reviewed transaction')
   const sent=await input.gateway.broadcastSignedTransaction(artifact)
   if(typeof sent.transactionId!=='string'||!sent.transactionId.trim())throw new Error('WDK broadcast did not return a transaction identifier')
   return Object.freeze({transactionId:sent.transactionId,transactionDigest:artifact.transactionDigest,shieldReceiptHash:artifact.shieldReceiptHash})
  }
 })
}
