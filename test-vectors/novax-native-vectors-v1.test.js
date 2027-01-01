import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, hkdfSync } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { canonicalReceiptBytes } from '../packages/novax-shield/src/server/receipt-issuer.js'

const vectors=JSON.parse(await readFile(new URL('./fixtures/novax-native-vectors-v1.json',import.meta.url),'utf8'))

test('shared HKDF-SHA-512 vectors match for all five chain domains',()=>{
 const ikm=Buffer.from(vectors.hkdfSha512.ikmHex,'hex')
 const salt=Buffer.from(vectors.hkdfSha512.saltUtf8,'utf8')
 for(const vector of vectors.hkdfSha512.cases){
  const actual=Buffer.from(hkdfSync('sha512',ikm,salt,Buffer.from(vector.infoUtf8,'utf8'),vectors.hkdfSha512.outputLength))
  assert.equal(actual.toString('hex'),vector.okmHex,vector.chain)
 }
 const outputs=vectors.hkdfSha512.cases.map(v=>v.okmHex)
 assert.equal(new Set(outputs).size,5,'chain domains must never reuse derived output')
})

test('Shield receipt canonical byte vector is stable and cross-platform portable',()=>{
 const fields=vectors.shieldReceiptCanonicalization.fields
 const bytes=canonicalReceiptBytes(fields)
 assert.equal(bytes.toString('base64'),vectors.shieldReceiptCanonicalization.canonicalBytesBase64)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),vectors.shieldReceiptCanonicalization.sha256)
})
