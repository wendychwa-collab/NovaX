import test from 'node:test'
import assert from 'node:assert/strict'
import { sha256 } from '@noble/hashes/sha2.js'
import { NXMS_2_WORDLIST } from '../src/nxms-2-wordlist.js'
import { NXMS_2_WORDLIST_SHA256, NXMS_2_WORDLIST_ID } from '../src/nxms-2.js'

function hex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
}

function levenshteinAtMostTwo(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j += 1) {
      const value = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
      current[j] = value
      rowMin = Math.min(rowMin, value)
    }
    if (rowMin > 2) return 3
    previous = current
  }
  return previous[b.length]
}

test('NXMS V2 candidate dictionary has exactly 2048 stable, normalized entries', () => {
  assert.equal(NXMS_2_WORDLIST_ID, 'novax-nxms2-en-2048-v2')
  assert.equal(NXMS_2_WORDLIST.length, 2048)
  assert.equal(new Set(NXMS_2_WORDLIST).size, 2048)
  for (const word of NXMS_2_WORDLIST) {
    assert.match(word, /^[a-z]{7}$/)
    assert.equal(word, word.normalize('NFKD').toLowerCase())
  }
  const digest = sha256(new TextEncoder().encode(NXMS_2_WORDLIST.join('\\n') + '\\n'))
  assert.equal(hex(digest), NXMS_2_WORDLIST_SHA256)
  digest.fill(0)
})

test('NXMS V2 candidate dictionary has no pair at edit distance 1 or 2', () => {
  // This is a mechanical spelling-distance gate, not a substitute for human
  // phonetic, dialect, handwriting, or accessibility review.
  for (let i = 0; i < NXMS_2_WORDLIST.length; i += 1) {
    for (let j = i + 1; j < NXMS_2_WORDLIST.length; j += 1) {
      assert.ok(
        levenshteinAtMostTwo(NXMS_2_WORDLIST[i], NXMS_2_WORDLIST[j]) > 2,
        `Confusable spelling pair: ${NXMS_2_WORDLIST[i]} / ${NXMS_2_WORDLIST[j]}`
      )
    }
  }
})
