const KEY_ARN=/^arn:(aws|aws-us-gov|aws-cn):kms:[a-z0-9-]+:[0-9]{12}:key\/[0-9a-f-]{36}$/i

/**
 * AWS KMS Ed25519 adapter. Inject the AWS SDK v3 KMSClient and SignCommand
 * from the deployment package; this module never accepts or stores key bytes.
 * Configure an immutable KMS key ARN (not an alias), with KeySpec
 * ECC_NIST_EDWARDS25519 and KeyUsage SIGN_VERIFY. IAM must grant kms:Sign only.
 */
export function createAwsKmsEd25519Signer({ kmsClient, SignCommand, keyArn }) {
  if (!kmsClient || typeof kmsClient.send !== 'function' ||
      typeof SignCommand !== 'function' || typeof keyArn !== 'string' ||
      !KEY_ARN.test(keyArn)) {
    throw new Error('aws_kms_ed25519_configuration_invalid')
  }
  return Object.freeze({
    algorithm: 'Ed25519',
    keyId: keyArn,
    async sign({ keyId, algorithm, message }) {
      if (keyId !== keyArn || algorithm !== 'Ed25519' ||
          !(message instanceof Uint8Array) || message.length < 1 ||
          message.length > 4_096) {
        throw new Error('aws_kms_sign_request_invalid')
      }
      const result = await kmsClient.send(new SignCommand({
        KeyId: keyArn,
        Message: Buffer.from(message),
        MessageType: 'RAW',
        SigningAlgorithm: 'ED25519_SHA_512'
      }))
      if (result?.KeyId !== keyArn || result.SigningAlgorithm !== 'ED25519_SHA_512' || !(result.Signature instanceof Uint8Array) ||
          result.Signature.length !== 64) {
        throw new Error('aws_kms_sign_response_invalid_or_wrong_key')
      }
      return new Uint8Array(result.Signature)
    }
  })
}
