// Release dashboard sign-in. Server-side only: the password is checked against a scrypt hash in
// ADMIN_PASSWORD_HASH, and the session is an HttpOnly, Secure, SameSite=Strict cookie signed with
// ADMIN_SESSION_SECRET. Nothing secret reaches the browser. Writes also need a same-origin header,
// so a page elsewhere can't drive the dashboard with the cookie.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const COOKIE = 'velora_admin'
const SESSION_HOURS = 8

export const authConfigured = () => !!process.env.ADMIN_PASSWORD_HASH && (process.env.ADMIN_SESSION_SECRET ?? '').length >= 32

/** "scrypt$<salt hex>$<hash hex>", as `node scripts/hash-admin-password.mjs` prints. */
export function hashPassword(password: string, salt = randomBytes(16)): string {
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 32).toString('hex')}`
}

export function verifyPassword(password: string, stored: string | undefined): boolean {
  const [kind, saltHex, hashHex] = (stored ?? '').split('$')
  if (kind !== 'scrypt' || !saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function sign(payload: string, secret: string) { return createHmac('sha256', secret).update(payload).digest('base64url') }

export function sessionCookie(now = Date.now(), secret = process.env.ADMIN_SESSION_SECRET ?? ''): string {
  const exp = now + SESSION_HOURS * 3600_000
  const payload = `${exp}.${randomBytes(9).toString('base64url')}`
  return `${COOKIE}=${payload}.${sign(payload, secret)}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}`
}

export const clearCookie = () => `${COOKIE}=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`

export function validSession(req: Request, now = Date.now(), secret = process.env.ADMIN_SESSION_SECRET ?? ''): boolean {
  if (!secret) return false
  const raw = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  if (!raw) return false
  const parts = raw.split('.')
  if (parts.length !== 3) return false
  const [exp, nonce, mac] = parts
  const good = Buffer.from(sign(`${exp}.${nonce}`, secret))
  const given = Buffer.from(mac)
  return good.length === given.length && timingSafeEqual(good, given) && Number(exp) > now
}

/** A write must come from the dashboard itself: our header, and an Origin (if sent) of this host. */
export function sameOrigin(req: Request): boolean {
  if (req.headers.get('x-velora-admin') !== '1') return false
  const origin = req.headers.get('origin')
  if (!origin) return true
  try { return new URL(origin).host === new URL(req.url).host } catch { return false }
}

// A small in-memory brake on password guessing (per warm instance; GitHub token scopes and the
// strong password are the real protection).
const attempts = new Map<string, { n: number; until: number }>()
export function throttled(ip: string, now = Date.now()): boolean {
  const a = attempts.get(ip)
  return !!a && a.n >= 5 && a.until > now
}
export function noteFailure(ip: string, now = Date.now()) {
  const a = attempts.get(ip)
  if (!a || a.until < now) attempts.set(ip, { n: 1, until: now + 10 * 60_000 })
  else a.n++
}
export function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
}
