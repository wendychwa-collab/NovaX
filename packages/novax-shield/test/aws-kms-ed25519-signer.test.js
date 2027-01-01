import test from 'node:test'
import assert from 'node:assert/strict'
import { createAwsKmsEd25519Signer } from '../src/server/aws-kms-ed25519-signer.js'

const keyArn='arn:aws:kms:eu-central-1:123456789012:key/12345678-1234-1234-1234-123456789012'
class SignCommand { constructor(input) { this.input=input } }

test('AWS KMS adapter requests raw Ed25519 signature from immutable key ARN', async () => {
  let request
  const signature=new Uint8Array(64).fill(7)
  const signer=createAwsKmsEd25519Signer({
    keyArn, SignCommand,
    kmsClient:{send:async command=>{request=command.input;return {KeyId:keyArn,SigningAlgorithm:'ED25519_SHA_512',Signature:signature}}}
  })
  const message=new Uint8Array([1,2,3,4])
  const result=await signer.sign({keyId:keyArn,algorithm:'Ed25519',message})
  assert.deepEqual(request,{KeyId:keyArn,Message:Buffer.from(message),MessageType:'RAW',SigningAlgorithm:'ED25519_SHA_512'})
  assert.deepEqual(result,signature)
})

test('AWS KMS adapter rejects aliases, key substitution and malformed signatures', async () => {
  assert.throws(()=>createAwsKmsEd25519Signer({keyArn:'alias/novax-shield',SignCommand,kmsClient:{send:async()=>({})}}),/configuration_invalid/)
  const signer=createAwsKmsEd25519Signer({
    keyArn,SignCommand,
    kmsClient:{send:async()=>({KeyId:'arn:aws:kms:eu-central-1:123456789012:key/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',Signature:new Uint8Array(64)})}
  })
  await assert.rejects(signer.sign({keyId:keyArn,algorithm:'Ed25519',message:new Uint8Array([1])}),/wrong_key/)
  await assert.rejects(signer.sign({keyId:'alias/other',algorithm:'Ed25519',message:new Uint8Array([1])}),/request_invalid/)\n  await assert.rejects(signer.sign({keyId:keyArn,algorithm:'Ed25519',message:new Uint8Array(4097)}),/request_invalid/)
})
