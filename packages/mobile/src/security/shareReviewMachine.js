export function createShareReviewState(totalShares = 3) {
  if (!Number.isInteger(totalShares) || totalShares < 2 || totalShares > 8) throw new Error('Invalid share count')
  return Object.freeze({ totalShares, currentIndex: 1, revealed: false, confirmed: Object.freeze([]), complete: false })
}
export function revealCurrentShare(state) {
  if (state.complete) return state
  return Object.freeze({ ...state, revealed: true })
}
export function maskCurrentShare(state) {
  return state.revealed ? Object.freeze({ ...state, revealed: false }) : state
}
export function confirmCurrentShare(state) {
  if (state.complete || !state.revealed) throw new Error('Reveal the current share review page before confirming it')
  const confirmed = Object.freeze([...state.confirmed, state.currentIndex])
  const complete = state.currentIndex === state.totalShares
  return Object.freeze({ ...state, currentIndex: complete ? state.currentIndex : state.currentIndex + 1, revealed: false, confirmed, complete })
}
export function leaveShareReview(state) { return maskCurrentShare(state) }
