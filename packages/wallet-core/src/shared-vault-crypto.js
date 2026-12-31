import Slip39 from 'slip39'
import {mnemonicToEntropy,entropyToMnemonic,validateMnemonic} from 'bip39'

const MAX_SHARES=16
const encoder=new TextEncoder()

function entropyBytesFromMnemonic(mnemonic){
  const normalized=String(mnemonic||'').trim().normalize('NFKD')
  if(!validateMnemonic(normalized))throw new Error('A valid BIP-39 recovery phrase is required')
  const entropyHex=mnemonicToEntropy(normalized)
  return Uint8Array.from(entropyHex.match(/.{2}/g),byte=>parseInt(byte,16))
}
function entropyHex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}

/**
 * SLIP-0039 mnemonic shares for the entropy behind an existing BIP-39 phrase.
 * This module currently targets the Node.js wallet-core runtime. It must not be
 * imported into the React Native bundle until the crypto backend is replaced
 * with a reviewed, React-Native-compatible implementation.
 */
export function splitMnemonicToSlip39Shares(mnemonic,{threshold=3,shares=5}={}){
  if(!Number.isInteger(threshold)||!Number.isInteger(shares)||threshold<2||shares<threshold||shares>MAX_SHARES)throw new Error('Invalid SLIP-0039 threshold or share count')
  const entropy=entropyBytesFromMnemonic(mnemonic)
  const scheme=Slip39.fromArray(Array.from(entropy),{
    passphrase:'',
    threshold:1,
    groups:[[threshold,shares,'NovaX Shared Vault']],
    iterationExponent:0,
    extendableBackupFlag:1,
    title:'NovaX Shared Vault'
  })
  const mnemonics=scheme.fromPath('r/0').mnemonics
  if(mnemonics.length!==shares||!mnemonics.every(Slip39.validateMnemonic))throw new Error('SLIP-0039 share generation validation failed')
  return mnemonics.map((share,index)=>Object.freeze({
    scheme:'SLIP-0039',
    index:index+1,
    threshold,
    totalShares:shares,
    mnemonic:share
  }))
}

export function validateSlip39MnemonicShare(mnemonic){
  if(typeof mnemonic!=='string')return false
  const words=mnemonic.trim().split(/\s+/)
  return (words.length===20||words.length===33)&&Slip39.validateMnemonic(mnemonic.trim())
}

export function combineSlip39MnemonicShares(shares){
  if(!Array.isArray(shares)||shares.length<2)throw new Error('At least two SLIP-0039 shares are required')
  const mnemonics=shares.map(item=>typeof item==='string'?item.trim():item?.mnemonic?.trim())
  if(mnemonics.some(value=>!value||!validateSlip39MnemonicShare(value)))throw new Error('Invalid SLIP-0039 mnemonic or checksum')
  const recovered=Slip39.recoverSecret(mnemonics,'')
  const phrase=entropyToMnemonic(entropyHex(Uint8Array.from(recovered)))
  if(!validateMnemonic(phrase))throw new Error('Recovered secret is not a valid BIP-39 wallet entropy')
  return phrase
}

export function validateRecoveredBip39Phrase(mnemonic){
  return typeof mnemonic==='string'&&validateMnemonic(mnemonic.trim().normalize('NFKD'))
}
