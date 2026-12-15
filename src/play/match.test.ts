import { describe, expect, it } from 'vitest'
import { judge, pickAlternative } from './match'
const o = { title: 'Butta Bomma (From "Ala Vaikunthapurramuloo")', artist: 'Armaan Malik', duration: 199 }
describe('same-song matching', () => {
  it('accepts a genuine re-upload', () => expect(judge(o, { id: 'a', title: 'Butta Bomma Full Video Song | Ala Vaikunthapurramuloo', artist: 'Armaan Malik', duration: 201 }).ok).toBe(true))
  it('rejects remix, cover, live, karaoke, slowed', () => {
    for (const t of ['Butta Bomma (Remix)', 'Butta Bomma cover by Sam', 'Butta Bomma Live Concert', 'Butta Bomma Karaoke', 'Butta Bomma slowed reverb'])
      expect(judge(o, { id: 'x', title: t, artist: 'Armaan Malik', duration: 199 }).ok).toBe(false)
  })
  it('rejects tributes, piano/guitar versions, other-language versions and other artists', () => {
    for (const [t, a] of [['Butta Bomma (Piano)', 'Armaan Malik'], ['Butta Bomma - Tribute', 'Pop Legends'], ['Butta Bomma (Tamil)', 'Armaan Malik'], ['Butta Bomma', 'Some Cover Singer'], ['Butta Bomma', 'Unknown']])
      expect(judge(o, { id: 'x', title: t, artist: a, duration: 199 }).ok).toBe(false)
  })
  it('rejects a different song, or a different length', () => {
    expect(judge(o, { id: 'x', title: 'Samajavaragamana', artist: 'Sid Sriram', duration: 199 }).ok).toBe(false)
    expect(judge(o, { id: 'x', title: 'Butta Bomma', artist: 'Armaan Malik', duration: 330 }).ok).toBe(false)
  })
  it('does not pick the failed video and returns null when nothing fits', () => {
    expect(pickAlternative(o, [{ id: 'bad', title: 'Butta Bomma', artist: 'Armaan Malik', duration: 199 }], 'bad')).toBeNull()
    expect(pickAlternative(o, [{ id: 'z', title: 'Other song', artist: 'Someone', duration: 199 }], 'bad')).toBeNull()
  })
  it('keeps a remix original matched to remix uploads only', () => {
    const r = { title: 'Butta Bomma (Remix)', artist: 'DJ X', duration: 180 }
    expect(judge(r, { id: 'a', title: 'Butta Bomma Remix', artist: 'DJ X', duration: 181 }).ok).toBe(true)
    expect(judge(r, { id: 'b', title: 'Butta Bomma', artist: 'DJ X', duration: 181 }).ok).toBe(false)
  })
})
