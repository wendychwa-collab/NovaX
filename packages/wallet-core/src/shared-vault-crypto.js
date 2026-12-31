const VERSION=1
const encoder=new TextEncoder()
const decoder=new TextDecoder()
function cryptoApi(){const c=globalThis.crypto;if(!c?.subtle||!c?.getRandomValues)throw new Error('Secure Web Crypto is unavailable');return c}
function toHex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}
function fromHex(value){if(typeof value!=='string'||value.length%2||!/^[0-9a-f]*$/i.test(value))throw new Error('Invalid share encoding');return Uint8Array.from(value.match(/.{2}/g)||[],x=>parseInt(x,16))}
function mul(a,b){let p=0;for(let i=0;i<8;i++){if(b&1)p^=a;const hi=a&0x80;a=(a<<1)&255;if(hi)a^=0x1b;b>>=1}return p}
function pow(a,n){let out=1;while(n){if(n&1)out=mul(out,a);a=mul(a,a);n>>=1}return out}
function inv(a){if(!a)throw new Error('Invalid duplicate Shamir share index');return pow(a,254)}
function evaluate(coefficients,x){let y=0;for(let i=coefficients.length-1;i>=0;i--)y=mul(y,x)^coefficients[i];return y}
export function splitVaultSecret(secret,{threshold,shares}={}) {
 if(!(secret instanceof Uint8Array)||secret.length<16||secret.length>128)throw new Error('Secret must be a 16–128 byte Uint8Array')
 if(!Number.isInteger(threshold)||!Number.isInteger(shares)||threshold<2||shares<threshold||shares>16)throw new Error('Invalid Shamir threshold or share count')
 const c=cryptoApi(),random=c.getRandomValues(new Uint8Array(secret.length*(threshold-1)))
 const result=Array.from({length:shares},(_,i)=>({version:VERSION,index:i+1,threshold,shares,length:secret.length,data:new Uint8Array(secret.length)}))
 for(let b=0;b<secret.length;b++){
  const coeff=[secret[b]]
  for(let k=0;k<threshold-1;k++)coeff.push(random[b*(threshold-1)+k])
  for(const share of result)share.data[b]=evaluate(coeff,share.index)
 }
 random.fill(0)
 return result.map(s=>Object.freeze({...s,data:toHex(s.data)}))
}
export function combineVaultShares(input) {
 if(!Array.isArray(input)||input.length<2)throw new Error('At least two encrypted-vault shares are required')
 const first=input[0]
 if(!first||first.version!==VERSION||!Number.isInteger(first.threshold)||!Number.isInteger(first.shares)||!Number.isInteger(first.length))throw new Error('Unsupported or invalid share format')
 if(input.length<first.threshold)throw new Error('Insufficient shares to reconstruct the vault secret')
 const chosen=input.slice(0,first.threshold),seen=new Set()
 const parsed=chosen.map(s=>{
  if(!s||s.version!==VERSION||s.threshold!==first.threshold||s.shares!==first.shares||s.length!==first.length||!Number.isInteger(s.index)||s.index<1||s.index>first.shares)throw new Error('Incompatible Shamir shares')
  if(seen.has(s.index))throw new Error('Duplicate Shamir share index')
  seen.add(s.index);const data=fromHex(s.data);if(data.length!==first.length)throw new Error('Invalid Shamir share length');return{index:s.index,data}
 })
 const secret=new Uint8Array(first.length)
 for(let b=0;b<secret.length;b++){
  let value=0
  for(let i=0;i<parsed.length;i++){
   let basis=1
   for(let j=0;j<parsed.length;j++)if(i!==j)basis=mul(basis,mul(parsed[j].index,inv(parsed[i].index^parsed[j].index)))
   value^=mul(parsed[i].data[b],basis)
  }
  secret[b]=value
 }
 return secret
}
export async function sealVaultShare(share,wrappingKey) {
 const c=cryptoApi()
 if(!(wrappingKey instanceof Uint8Array)||wrappingKey.length!==32)throw new Error('A 256-bit device wrapping key is required')
 const iv=c.getRandomValues(new Uint8Array(12)),key=await c.subtle.importKey('raw',wrappingKey,{name:'AES-GCM'},false,['encrypt'])
 const plain=encoder.encode(JSON.stringify(share)),cipher=await c.subtle.encrypt({name:'AES-GCM',iv},key,plain)
 plain.fill(0)
 return Object.freeze({version:VERSION,cipher:'AES-256-GCM',iv:toHex(iv),ciphertext:toHex(new Uint8Array(cipher))})
}
export async function openVaultShare(envelope,wrappingKey) {
 const c=cryptoApi()
 if(!envelope||envelope.version!==VERSION||envelope.cipher!=='AES-256-GCM'||!(wrappingKey instanceof Uint8Array)||wrappingKey.length!==32)throw new Error('Invalid encrypted share envelope')
 try{
  const key=await c.subtle.importKey('raw',wrappingKey,{name:'AES-GCM'},false,['decrypt'])
  const plain=await c.subtle.decrypt({name:'AES-GCM',iv:fromHex(envelope.iv)},key,fromHex(envelope.ciphertext))
  const share=JSON.parse(decoder.decode(plain));new Uint8Array(plain).fill(0)
  if(share.version!==VERSION||!Number.isInteger(share.index)||typeof share.data!=='string')throw new Error('Invalid share payload')
  return share
 }catch{throw new Error('Shared Vault share unlock failed: wrong device key or damaged data')}
}
