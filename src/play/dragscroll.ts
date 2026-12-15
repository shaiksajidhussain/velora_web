/** Mouse users can't swipe: let them drag any sideways shelf (.hscroll) with the mouse. Touch and trackpads already scroll natively. */
export function enableMouseDragScroll() {
  let el: HTMLElement | null = null, x0 = 0, s0 = 0, moved = false, snap = ''
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const h = (e.target as Element).closest?.('.hscroll') as HTMLElement | null
    if (!h || h.scrollWidth <= h.clientWidth + 2) return
    el = h; x0 = e.clientX; s0 = h.scrollLeft; moved = false
  })
  addEventListener('pointermove', (e) => {
    if (!el) return
    const dx = e.clientX - x0
    if (!moved && Math.abs(dx) > 5) { moved = true; snap = el.style.scrollSnapType; el.style.scrollSnapType = 'none'; el.style.cursor = 'grabbing' }
    if (moved) { el.scrollLeft = s0 - dx; e.preventDefault() }
  }, { passive: false })
  const end = () => { if (!el) return; const h = el; if (moved) { h.style.scrollSnapType = snap; h.style.cursor = ''; setTimeout(() => { moved = false }, 0) } el = null }
  addEventListener('pointerup', end); addEventListener('pointercancel', end)
  // a drag must not count as a tap on whatever card the mouse ended over
  addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault() } }, true)
  addEventListener('dragstart', (e) => { if ((e.target as Element).closest?.('.hscroll')) e.preventDefault() })
}
