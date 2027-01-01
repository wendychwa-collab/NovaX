import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const mobile = new URL('../../mobile/', import.meta.url)

test('WDK worklet bundles only NovaX five-chain modules', async () => {
  const config = await readFile(new URL('wdk.config.js', mobile), 'utf8')
  for (const chain of ['bitcoin', 'ethereum', 'bnb', 'tron', 'solana']) {
    assert.match(config, new RegExp('^\\s*' + chain + ':', 'm'), chain)
  }
  assert.doesNotMatch(config, /spark|ton|aptos/i)
  assert.equal([...config.matchAll(/package:\s*['"]@tetherto\/wdk-wallet-/g)].length, 5)
})

test('mobile package does not install unused WDK wallet inventory or non-product Spark modules', async () => {
  const manifest = JSON.parse(await readFile(new URL('package.json', mobile), 'utf8'))
  for (const name of [
    '@tetherto/wdk-react-native-core',
    '@tetherto/wdk-wallet-spark',
    '@buildonspark/spark-frost-bare-addon'
  ]) assert.equal(manifest.dependencies?.[name], undefined, name)
  assert.equal(manifest.dependencies?.['@tetherto/wdk'], '1.0.0-beta.24')
})

test('WDK configuration does not reintroduce a seed-backed React Native wallet provider', async () => {
  const layout = await readFile(new URL('app/_layout.tsx', mobile), 'utf8')
  assert.doesNotMatch(layout, /WdkAppProvider|useWalletManager|useWdkApp/)
})
