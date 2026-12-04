import { createContext, useContext } from 'react'
import type { Appearance, Resolved } from '../engine/appearance'

export type Screen = 'home' | 'explore' | 'search' | 'library' | 'radio' | 'profile' | 'settings'
export type PlayerPane = 'player' | 'lyrics' | 'queue'

export type PhoneCtx = {
  a: Appearance
  r: Resolved
  /** Thumbnails and gallery tiles: no playback clock, no interaction. */
  still: boolean
  screen: Screen
  go: (s: Screen) => void
  playerOpen: boolean
  pane: PlayerPane
  openPlayer: (pane?: PlayerPane) => void
  closePlayer: () => void
  setPane: (p: PlayerPane) => void
  menu: boolean
  setMenu: (v: boolean) => void
}

export const PhoneContext = createContext<PhoneCtx>(null!)
export const usePhone = () => useContext(PhoneContext)
