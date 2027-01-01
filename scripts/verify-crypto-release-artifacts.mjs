import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'))
const targets = [
  'node_modules/shamir-secret-sharing',
  'node_modules/sodium-native'
]
const temp = await mkdtemp(join(tmpdir(), 'novax-crypto-release-'))
let failed = false

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || `${command} exited ${result.status}`)
  return result.stdout.trim()
}

try {
  for (const key of targets) {
    const entry = lock.packages?.[key]
    if (!entry || !entry.version || !entry.resolved || !entry.integrity) {
      throw new Error(`Incomplete lockfile entry: ${key}`)
    }
    if (!entry.resolved.startsWith('https://registry.npmjs.org/')) {
      throw new Error(`Unexpected non-registry tarball URL: ${key}`)
    }
    if (!/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(entry.integrity)) {
      throw new Error(`Expected SHA-512 SRI: ${key}`)
    }

    const packed = JSON.parse(run('npm', [
      'pack', entry.resolved, '--ignore-scripts', '--json', '--pack-destination', temp
    ]))[0]
    const archivePath = join(temp, packed.filename)
    const archive = await readFile(archivePath)
    const actualSRI = `sha512-${createHash('sha512').update(archive).digest('base64')}`
    if (actualSRI !== entry.integrity) {
      throw new Error(`SRI mismatch for ${key}: lockfile ${entry.integrity}; downloaded ${actualSRI}`)
    }

    const manifest = JSON.parse(run('tar', ['-xOf', archivePath, 'package/package.json']))
    const expectedName = key.split('/').at(-1)
    if (manifest.name !== expectedName || manifest.version !== entry.version) {
      throw new Error(`Archive manifest mismatch for ${key}: ${manifest.name}@${manifest.version}`)
    }
    const files = run('tar', ['-tzf', archivePath]).split('\\n').filter(Boolean)
    if (!files.includes('package/package.json') || files.length < 2) {
      throw new Error(`Unexpected or incomplete package archive: ${key}`)
    }
    console.log(JSON.stringify({
      package: manifest.name,
      version: manifest.version,
      tarball: entry.resolved,
      sri: actualSRI,
      archiveBytes: archive.length,
      archiveEntries: files.length,
      license: manifest.license ?? null,
      gitHead: manifest.gitHead ?? null,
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
