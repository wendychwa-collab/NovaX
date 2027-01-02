import test from 'node:test'
import assert from 'node:assert/strict'
import { createShareReviewState, revealCurrentShare, maskCurrentShare, confirmCurrentShare, leaveShareReview } from '../src/security/shareReviewMachine.js'

test('creates a valid single-share review state', () => {
  assert.throws(() => createShareReviewState(1), /Invalid share count/)
  const state = createShareReviewState(3)
  assert.equal(state.currentIndex, 1)
  assert.equal(state.revealed, false)
  assert.deepEqual(state.confirmed, [])
})

test('cannot confirm before explicit reveal', () => {
  assert.throws(() => confirmCurrentShare(createShareReviewState(3)), /Reveal the current share/)
})

test('each confirmation advances one share and masks the next page', () => {
  let state = createShareReviewState(3)
  for (let index = 1; index <= 3; index++) {
    state = revealCurrentShare(state)
    assert.equal(state.currentIndex, index)
    assert.equal(state.revealed, true)
    state = confirmCurrentShare(state)
    assert.equal(state.revealed, false)
    assert.equal(state.confirmed.length, index)
  }
  assert.equal(state.complete, true)
})

test('manual masking and leaving the page always hide the current share', () => {
  let state = revealCurrentShare(createShareReviewState(2))
  state = maskCurrentShare(state)
  assert.equal(state.revealed, false)
  state = leaveShareReview(revealCurrentShare(state))
  assert.equal(state.revealed, false)
})

test('state is immutable and never stores share words or secret payloads', () => {
  const state = createShareReviewState(5)
  assert.equal(Object.isFrozen(state), true)
  assert.deepEqual(Object.keys(state).sort(), ['complete', 'confirmed', 'currentIndex', 'revealed', 'totalShares'])
})
