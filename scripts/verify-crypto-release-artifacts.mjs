import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'))
const targets = [
  {
    key: 'node_modules/shamir-secret-sharing',
    repository: 'privy-io/shamir-secret-sharing',
    commit: 'ab8673658aeece52b6961d4aade2b0a62f7e1299',
    files: ['package.json', 'src/index.ts', 'src/csprng.ts', 'src/csprng.node.ts', 'esm/package.json']
  },
  {
    key: 'node_modules/sodium-native',
    repository: 'holepunchto/sodium-native',
    commit: 'ebf58d62342e651d89974e11ba271c5cfc888284',
    releaseAssetUrl: 'https://github.com/holepunchto/sodium-native/releases/download/v5.2.1/sodium-native-5.2.1.tgz',
    releaseAssetSha256: 'be040ba988d74c962f868e9654e35ba35945d74af3aa09ba6a3083bd21e15ed4',
    files: ['package.json', 'index.js', 'binding.js', 'binding.cc', 'CMakeLists.txt', 'extensions/pbkdf2/pbkdf2.c', 'extensions/pbkdf2/pbkdf2.h', 'extensions/tweak/tweak.c', 'extensions/tweak/tweak.h']
  }
]
const temp = await mkdtemp(join(tmpdir(), 'novax-crypto-release-'))
let failed = false

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || \`\${command} exited \${result.status}\`)
  return result.stdout
}

try {
  for (const target of targets) {
    const key = target.key
    const entry = lock.packages?.[key]
    if (!entry || !entry.version || !entry.resolved || !entry.integrity) {
      throw new Error(\`Incomplete lockfile entry: \${key}\`)
    }
    if (!entry.resolved.startsWith('https://registry.npmjs.org/')) {
      throw new Error(\`Unexpected non-registry tarball URL: \${key}\`)
    }
    if (!/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(entry.integrity)) {
      throw new Error(\`Expected SHA-512 SRI: \${key}\`)
    }

    const packed = JSON.parse(run('npm', [
      'pack', entry.resolved, '--ignore-scripts', '--json', '--pack-destination', temp
    ]))[0]
    const archivePath = join(temp, packed.filename)
    const archive = await readFile(archivePath)
    const actualSRI = \`sha512-\${createHash('sha512').update(archive).digest('base64')}\`
    if (actualSRI !== entry.integrity) {
      throw new Error(\`SRI mismatch for \${key}: lockfile \${entry.integrity}; downloaded \${actualSRI}\`)
    }

    if (target.releaseAssetUrl) {
      const response = await fetch(target.releaseAssetUrl)
      if (!response.ok) throw new Error(`Cannot fetch pinned GitHub release asset for ${key}: HTTP ${response.status}`)
      const releaseAsset = Buffer.from(await response.arrayBuffer())
      const releaseSha256 = createHash('sha256').update(releaseAsset).digest('hex')
      if (releaseSha256 !== target.releaseAssetSha256) {
        throw new Error(`GitHub release asset SHA-256 mismatch for ${key}: ${releaseSha256}`)
      }
      if (!releaseAsset.equals(archive)) {
        throw new Error(`npm registry tarball and pinned GitHub release asset are not byte-identical for ${key}`)
      }
    }

    const manifest = JSON.parse(run('tar', ['-xOf', archivePath, 'package/package.json']))
    const expectedName = key.split('/').at(-1)
    if (manifest.name !== expectedName || manifest.version !== entry.version) {
      throw new Error(\`Archive manifest mismatch for \${key}: \${manifest.name}@\${manifest.version}\`)
    }
    const files = run('tar', ['-tzf', archivePath]).split('\n').filter(Boolean)
    if (!files.includes('package/package.json') || files.length < 2) {
      throw new Error(\`Unexpected or incomplete package archive: \${key}\`)
    }
    for (const sourcePath of target.files) {
      if (!files.includes(\`package/\${sourcePath}\`)) {
        throw new Error(\`Published archive is missing source file \${sourcePath} for \${key}\`)
      }
      const published = run('tar', ['-xOf', archivePath, \`package/\${sourcePath}\`])
      const sourceUrl = \`https://raw.githubusercontent.com/\${target.repository}/\${target.commit}/\${sourcePath}\`
      const response = await fetch(sourceUrl)
      if (!response.ok) throw new Error(\`Cannot fetch pinned source \${sourceUrl}: HTTP \${response.status}\`)
      const source = await response.text()
      if (published !== source) throw new Error(\`Published file differs from pinned source commit: \${key}/\${sourcePath}\`)
    }
    console.log(JSON.stringify({
      package: manifest.name,
      version: manifest.version,
      tarball: entry.resolved,
      sri: actualSRI,
      archiveBytes: archive.length,
      archiveEntries: files.length,
      license: manifest.license ?? null,
      sourceRepository: target.repository,
      sourceCommit: target.commit,
      sourceFilesCompared: target.files,
      engines: manifest.engines ?? null,
      verified: true
    }))
  }
} catch (error) {
  failed = true
  console.error(error instanceof Error ? error.stack : String(error))
} finally {
  await rm(temp, { recursive: true, force: true })
}
if (failed) process.exitCode = 1
