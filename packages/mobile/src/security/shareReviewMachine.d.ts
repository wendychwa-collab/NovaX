export interface ShareReviewState {
  readonly totalShares: number
  readonly currentIndex: number
  readonly revealed: boolean
  readonly confirmed: readonly number[]
  readonly complete: boolean
}
export function createShareReviewState(totalShares?: number): ShareReviewState
export function revealCurrentShare(state: ShareReviewState): ShareReviewState
export function maskCurrentShare(state: ShareReviewState): ShareReviewState
export function confirmCurrentShare(state: ShareReviewState): ShareReviewState
export function leaveShareReview(state: ShareReviewState): ShareReviewState
