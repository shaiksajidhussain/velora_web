import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const video = (id: string, embeddable = true, dur = 'PT3M30S') => ({ id, snippet: { title: `T ${id} &amp; co`, channelTitle: 'Artist - Topic', thumbnails: { high: { url: `https://i/${id}.jpg` } } }, contentDetails: { duration: dur }, status: { embeddable, privacyStatus: 'public' } })
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))

let mod: typeof import('./official')
beforeEach(async () => { vi.resetModules(); mod = await import('./official') })
afterEach(() => vi.unstubAllGlobals())

describe('official YouTube handler', () => {
  it('refuses without a key or adapter, and rejects bad input', async () => {
    expect((await mod.handlePlay('search', 'abc', 'IN', undefined)).status).toBe(501)
    expect((await mod.handlePlay('nope', '', 'IN', 'k')).status).toBe(400)
    expect((await mod.handlePlay('search', 'a', 'IN', 'k')).status).toBe(400)
  })
  it('searches (100 units), then reads durations/embeddable flags (1 unit), drops non-embeddable and tiny/huge videos, and caches', async () => {
    const f = vi.fn((u: URL) => u.pathname.endsWith('/search') ? json({ items: [{ id: { videoId: 'a' } }, { id: { videoId: 'b' } }, { id: { videoId: 'c' } }, { id: { videoId: 'd' } }] })
      : json({ items: [video('a'), video('b', false), video('c', true, 'PT5S'), video('d', true, 'PT5H')] }))
    vi.stubGlobal('fetch', f)
    const r = await mod.handlePlay('search', 'telugu hits', 'IN', 'KEY')
    expect(r.status).toBe(200); expect(r.body.items?.map((x) => x.id)).toEqual(['a'])
    expect(r.body.items![0]).toMatchObject({ title: 'T a & co', artist: 'Artist', duration: 210 })
    expect(r.body.quota).toMatchObject({ searchUsed: 1, unitsUsed: 101 })
    const params = (f.mock.calls[0][0] as URL).searchParams
    expect(params.get('videoEmbeddable')).toBe('true'); expect(params.get('videoCategoryId')).toBe('10'); expect(params.get('key')).toBe('KEY')
    await mod.handlePlay('search', 'Telugu Hits', 'IN', 'KEY')                 // same query: served from the server cache
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('trending costs 1 unit and no search quota', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ items: [video('x'), video('y')] })))
    const r = await mod.handlePlay('trending', '', 'IN', 'KEY')
    expect(r.body.items).toHaveLength(2); expect(r.body.quota).toMatchObject({ searchUsed: 0, unitsUsed: 1 })
  })
  it('stops calling Google once the daily search budget is used, and answers 429', async () => {
    const f = vi.fn((u: URL) => u.pathname.endsWith('/search') ? json({ items: [{ id: { videoId: 'a' } }] }) : json({ items: [video('a')] })); vi.stubGlobal('fetch', f)
    let last = 200
    for (let i = 0; i < 100; i++) last = (await mod.handlePlay('search', `query number ${i}`, 'IN', 'KEY')).status
    expect(last).toBe(429)
    const before = f.mock.calls.length
    expect((await mod.handlePlay('search', 'one more', 'IN', 'KEY')).status).toBe(429)
    expect(f.mock.calls.length).toBe(before)                                    // no call reached Google
    expect(mod.quota().exhausted).toBe(true)
  })
  it('turns Google’s quotaExceeded into 429 and stays blocked for the day', async () => {
    const f = vi.fn(() => json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403)); vi.stubGlobal('fetch', f)
    expect((await mod.handlePlay('search', 'first try', 'IN', 'KEY')).status).toBe(429)
    expect((await mod.handlePlay('search', 'second try', 'IN', 'KEY')).status).toBe(429)
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('never lets the key into a response', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ items: [video('z')] })))
    const r = await mod.handlePlay('trending', '', 'IN', 'SECRET-KEY')
    expect(JSON.stringify(r)).not.toContain('SECRET-KEY')
  })
})
