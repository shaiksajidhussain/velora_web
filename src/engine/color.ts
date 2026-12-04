// sRGB helpers, mirroring AppearanceTheme.swift's RGB.

export type RGB = { r: number; g: number; b: number }

export const fromHex = (hex: number): RGB => ({ r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 })

export function parseHex(s: string): RGB | null {
  const t = s.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(t)) return null
  return fromHex(parseInt(t, 16))
}

export const toHex = (c: RGB): string =>
  '#' + [c.r, c.g, c.b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()

export const luminance = (c: RGB) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b

export const scaled = (c: RGB, f: number, lift = 0): RGB => ({
  r: Math.min(1, c.r * f + lift), g: Math.min(1, c.g * f + lift), b: Math.min(1, c.b * f + lift),
})

export const rgba = (c: RGB, a = 1) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`

export const mix = (a: RGB, b: RGB, t: number): RGB => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t })

/** The same colour with its hue turned by `amount` (a fraction of the wheel), as BackgroundEngine's hueShifted. */
export function hueShift(c: RGB, amount: number): RGB {
  const max = Math.max(c.r, c.g, c.b), min = Math.min(c.r, c.g, c.b), d = max - min
  let h = 0
  if (d) {
    if (max === c.r) h = ((c.g - c.b) / d) % 6
    else if (max === c.g) h = (c.b - c.r) / d + 2
    else h = (c.r - c.g) / d + 4
    h /= 6
  }
  const s = max ? d / max : 0, v = max
  h = (h + amount + 1) % 1
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s)
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6]
  return { r, g, b }
}
