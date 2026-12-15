// This month's listening, for the Home layouts built from it (Monthly Pulse, Orbit). The website's playground has no listening history, so
// it returns null and those layouts fall back to the feed; VELORA Web swaps this module for src/play/stats.ts.
import type { Item } from '../demo/content'
export type Month = { minutes: number; songs: { item: Item; plays: string }[]; artists: Item[] }
export const useMonth = (): Month | null => null
