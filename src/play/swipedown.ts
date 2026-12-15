import { useEffect, type RefObject } from 'react'

/** Drag Now Playing down to close it (touch or mouse), like a native sheet. It follows the finger, closes past a third of the way or on a quick flick, and otherwise springs back.
 *  It never starts on a slider, button or text field, or inside a list that is scrolled down, so the scrubber, volume and lyrics keep working. */
export function useSwipeDown(sheet: RefObject<HTMLElement | null>, enabled: boolean, onClose: () => void) {
  useEffect(() => {
    const el = sheet.current; if (!el || !enabled) return
    let y0 = 0, x0 = 0, t0 = 0, dy = 0, live = false, dead = false
    const blocked = (t: EventTarget | null) => {
      for (let n = t as HTMLElement | null; n && n !== el; n = n.parentElement) {
        if (n.matches?.('input,button,textarea,select,a,[role="slider"],.hscroll,[data-no-swipe]')) return true
        if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollTop > 0) return true
      }
      return false
    }
    const start = (x: number, y: number, t: EventTarget | null) => { dead = blocked(t); live = false; x0 = x; y0 = y; t0 = performance.now(); dy = 0 }
    const move = (x: number, y: number, e: Event) => {
      if (dead) return
      const dx = x - x0; dy = y - y0
      if (!live) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { dead = true; return }   // sideways: not ours
        if (dy < -6) { dead = true; return }
        if (dy > 10) { live = true; el.style.transition = 'none' } else return
      }
      if (e.cancelable) e.preventDefault()
      el.style.transform = `translateY(${Math.max(0, dy)}px)`
    }
    const end = () => {
      if (!live) return
      live = false
      const speed = dy / Math.max(1, performance.now() - t0)
      el.style.transition = ''
      if (dy > el.clientHeight / 3 || (speed > 0.6 && dy > 40)) { el.style.transform = ''; onClose() } else el.style.transform = ''
    }
    const ts = (e: TouchEvent) => start(e.touches[0].clientX, e.touches[0].clientY, e.target)
    const tm = (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY, e)
    const ps = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0) start(e.clientX, e.clientY, e.target) }
    const pm = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.buttons === 1) move(e.clientX, e.clientY, e) }
    el.addEventListener('touchstart', ts, { passive: true }); el.addEventListener('touchmove', tm, { passive: false })
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end)
    el.addEventListener('pointerdown', ps); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', end)
    return () => {
      el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end)
      el.removeEventListener('pointerdown', ps); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', end)
      el.style.transform = ''; el.style.transition = ''
    }
  }, [sheet, enabled, onClose])
}
