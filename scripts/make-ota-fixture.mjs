#!/usr/bin/env node
// Builds a local fixture folder for OTA_FIXTURE_DIR, for testing updates without publishing anything.
//
//   node scripts/make-ota-fixture.mjs <dir> <base-url> <platform> <file> <version> <build> [channel] [signerSha256] [package]
//
// [package] defaults to com.velora.music; use com.velora.music.dev to test with the dev flavor,
// which installs beside a real VELORA instead of over it.
//
// Run it once per build (it appends to <dir>/<platform>/releases.json). The binary is copied to
// <dir>/<platform>/<file name>, which the dev server serves at <base-url>/ota-fixtures/<platform>/<name>.
// Example, for the Android emulator:  ... /tmp/ota http://10.0.2.2:5173 android app.apk 1.0.1 2 stable <sha>
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const [dir, base, platform, file, version, buildText, channel = 'stable', signer = '', pkg = 'com.velora.music'] = process.argv.slice(2)
if (!dir || !base || !['android', 'ios'].includes(platform) || !file || !version || !buildText) {
  console.error('usage: make-ota-fixture.mjs <dir> <base-url> <android|ios> <file> <version> <build> [channel] [signerSha256]')
  process.exit(1)
}
const build = Number(buildText)
const pdir = join(dir, platform)
mkdirSync(join(pdir, 'assets'), { recursive: true })
const list = existsSync(join(pdir, 'releases.json')) ? JSON.parse(readFileSync(join(pdir, 'releases.json'), 'utf8')) : []

const name = platform === 'android' ? `VELORA-Android-${version}-${build}.apk` : `VELORA-iOS-${version}-${build}.ipa`
copyFileSync(file, join(pdir, name))
const bytes = readFileSync(file)
const sha256 = createHash('sha256').update(bytes).digest('hex')
const size = statSync(file).size
const tag = channel === 'stable' ? `v${version}` : `v${version}-${channel}.${build}`
const date = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
const notes = `- Test build ${build} of ${version}\n- Served from a local fixture (${basename(file)})`

const meta = {
  schema: 1, platform, version, build, channel, date, minOS: platform === 'android' ? '8.0' : '17.0',
  file: { name, size, sha256 }, highlights: [`Test build ${build} of ${version}`], notes,
  ...(platform === 'android'
    ? { android: { packageName: pkg, signerSha256: signer, minSdk: 26 } }
    : { ios: { bundleIdentifier: pkg, entitlements: [], privacy: {} } }),
}
const id = 1000 + list.length * 10
writeFileSync(join(pdir, 'assets', String(id + 1)), JSON.stringify(meta, null, 2))
const asset = (aid, n, s, url, extra = {}) => ({ id: aid, name: n, size: s, state: 'uploaded', download_count: 0, browser_download_url: url, url: '', updated_at: date, ...extra })
list.unshift({
  id, tag_name: tag, name: `VELORA ${version} (${build})`, body: notes, draft: false, prerelease: channel !== 'stable',
  html_url: `${base}/#/download`, published_at: date, created_at: date,
  assets: [
    asset(id + 1, 'velora-release.json', Buffer.byteLength(JSON.stringify(meta, null, 2)), `${base}/ota-fixtures/${platform}/assets/${id + 1}`),
    asset(id + 2, name, size, `${base}/ota-fixtures/${platform}/${name}`, { digest: `sha256:${sha256}` }),
  ],
})
writeFileSync(join(pdir, 'releases.json'), JSON.stringify(list, null, 2))
console.log(`${tag}: ${name}, ${size} bytes, sha256 ${sha256}`)
