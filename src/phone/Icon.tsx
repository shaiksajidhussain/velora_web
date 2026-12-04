// Symbol set for the previews, drawn to sit beside SF Symbols and Material icons.
import { memo } from 'react'

const P: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  explore: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.2 5.8-2.6 5.8-5.8 2.6 2.6-5.8z',
  library: 'M5 3h3v18H5zM10.5 3h3v18h-3zM16 4.2l2.9-.8 4 17.3-2.9.7z',
  search: 'M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zm0 2.2a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.6zM16 15.2l5.6 5.6-1.6 1.6-5.6-5.6z',
  radio: 'M12 10.5a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM7.8 7.6l1.4 1.4a4.2 4.2 0 0 0 0 6l-1.4 1.4a6.2 6.2 0 0 1 0-8.8zm8.4 0a6.2 6.2 0 0 1 0 8.8l-1.4-1.4a4.2 4.2 0 0 0 0-6zM5 4.8l1.4 1.4a8.2 8.2 0 0 0 0 11.6L5 19.2a10.2 10.2 0 0 1 0-14.4zm14 0a10.2 10.2 0 0 1 0 14.4l-1.4-1.4a8.2 8.2 0 0 0 0-11.6z',
  play: 'M7 4.2v15.6c0 .8.9 1.3 1.6.8l12.2-7.8a1 1 0 0 0 0-1.6L8.6 3.4C7.9 2.9 7 3.4 7 4.2z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  next: 'M3 5.5v13l8.5-6.5zm9 0v13l8.5-6.5z',
  prev: 'M21 5.5v13l-8.5-6.5zm-9 0v13L3.5 12z',
  heart: 'M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20 9.5c0 6.1-8 11-8 11z',
  more: 'M5 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  person: 'M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 10.5c4.4 0 8 2.3 8 5.2V21H4v-2.3c0-2.9 3.6-5.2 8-5.2z',
  chevronDown: 'M5 8.5 12 15l7-6.5',
  chevronRight: 'M9 5l7 7-7 7',
  chevronLeft: 'M15 5l-7 7 7 7',
  plus: 'M11 4h2v16h-2zM4 11h16v2H4z',
}
const STROKE: Record<string, string> = {
  shuffle: 'M3 7h3.5c4 0 6 10 10 10H21M3 17h3.5c1.6 0 2.8-1.6 3.8-3.6M13.7 9.6C14.7 8 15.6 7 17 7h4M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5',
  repeat: 'M4 11V9.5A2.5 2.5 0 0 1 6.5 7H20M17 4l3 3-3 3M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H4M7 20l-3-3 3-3',
  lyrics: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  queue: 'M4 6h12M4 11h12M4 16h8M17 14v6M14 17h6',
  airplay: 'M6 17H4.5A1.5 1.5 0 0 1 3 15.5v-10A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v10a1.5 1.5 0 0 1-1.5 1.5H18M12 15l4.5 5h-9z',
  volLow: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9.5a3.5 3.5 0 0 1 0 5',
  volHigh: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10',
  palette: 'M12 3a9 9 0 1 0 0 18c1.3 0 1.8-1 1.4-2-.5-1.2.3-2.5 1.6-2.5H17a4 4 0 0 0 4-4C21 7 17 3 12 3zM7.5 12.2h.01M9.5 7.8h.01M14.5 7.8h.01M17 11.5h.01',
  gear: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-2 1.2L14.8 21h-4l-.3-2.4a7 7 0 0 1-2-1.2l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-2.4L4.6 9.9l2-3.4 1.9.7a7 7 0 0 1 2-1.2L10.8 3h4l.3 2.4a7 7 0 0 1 2 1.2l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 2.4z',
  heartLine: 'M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20 9.5c0 6.1-8 11-8 11z',
  sparkles: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  download: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  grip: 'M5 9h14M5 15h14',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4.5v5M8 14.5v5',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  shield: 'M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.6h.01',
  wave: 'M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  share: 'M12 15V3M7.5 7.5 12 3l4.5 4.5M6 11H5v9h14v-9h-1',
  pin: 'M9 3h6l-1 5 3 3H7l3-3zM12 11v10',
}

export const Icon = memo(function Icon({ name, size = 22, color = 'currentColor', weight = 2, style }:
  { name: string; size?: number; color?: string; weight?: number; style?: React.CSSProperties }) {
  const fill = P[name]
  const stroke = STROKE[name]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ display: 'block', flex: 'none', ...style }}>
      {fill && (name === 'chevronDown' || name === 'chevronRight' || name === 'chevronLeft'
        ? <path d={fill} fill="none" stroke={color} strokeWidth={weight + 0.4} strokeLinecap="round" strokeLinejoin="round" />
        : <path d={fill} fill={color} fillRule="evenodd" />)}
      {stroke && <path d={stroke} fill="none" stroke={color} strokeWidth={weight * 0.85} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
})

/** The VELORA eclipse mark: a dark disc in a violet ring of light. */
export function Eclipse({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ flex: 'none' }}>
      <defs>
        <radialGradient id="ecl" cx="50%" cy="50%" r="50%">
          <stop offset=".52" stopColor="#B57BFF" stopOpacity="0" />
          <stop offset=".62" stopColor="#E6CCFF" />
          <stop offset=".74" stopColor="#8B3DFF" stopOpacity=".75" />
          <stop offset="1" stopColor="#6D28D9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill="url(#ecl)" />
      <circle cx="20" cy="20" r="11" fill="#0A0A0C" />
    </svg>
  )
}
