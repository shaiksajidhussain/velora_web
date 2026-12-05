# Releasing VELORA and in-app updates

The pieces:

- **GitHub Releases.** These hold the builds.
  - APKs go in `shaiksajidhussain/velora-android`.
  - IPAs go in `shaiksajidhussain/velora`.
  - Each release also carries `velora-release.json`, which lists the version, build, channel, size, SHA-256, notes and signer.
- **The update service.** This is `api/` and `server/ota/` in this repo, and it runs as Vercel functions on the free plan. It reads the releases, checks them, and answers the apps:

  | Endpoint | Purpose |
  |---|---|
  | `GET /api/updates/android?channel=stable&build=12` | Is there an update for this Android build? |
  | `GET /api/updates/ios?channel=stable&build=9` | The same for iOS. |
  | `GET /api/updates/releases?channel=alpha` | Every offered release, for the Download Centre. |
  | `GET /api/updates/config` | The remote config: check interval, minimum builds, paused. |
  | `GET /api/updates/announcements?platform=android&channel=beta` | Announcements. |
  | `GET /source.json` | The AltStore and SideStore source (iOS). |
  | `/api/admin/*` | The release dashboard at `#/admin`, which needs a signed-in session. |

  - Public responses are cached for 60 s in the browser and 5 min at the CDN, and support ETag/304.
  - If GitHub can't be reached, the service answers from its last good copy. With no copy at all, it returns 503.
  - A release is offered only if every check passes. A release is skipped if:
    - it is a draft;
    - an asset is missing or still uploading;
    - the size or SHA-256 doesn't match;
    - the tag and version disagree;
    - the channel and pre-release flag disagree;
    - or it has been withdrawn.
  - Only a build strictly higher than the caller's counts as an update, so a release can never offer a downgrade.
- **Remote config and announcements.** These are `ota/config.json` and `ota/announcements.json` in this repo. The dashboard edits them through the GitHub API.

## Channels and tags

| Channel | Tag | GitHub flag | Who gets it |
|---|---|---|---|
| stable | `v1.0.3` | release | everyone |
| beta | `v1.0.3-beta.12` | pre-release | beta and alpha |
| alpha | `v1.0.3-alpha.12` | pre-release | alpha |

## One-time setup

### 1. GitHub CLI (for release.sh)

```
brew install gh
gh auth login        # needs the repo scope for the two app repos
```

### 2. Android release signing (needs your approval)

- Today's APKs are signed with this Mac's **debug** key. In-app updates need one permanent key that never changes. Android refuses an update signed by a different key.
- After the switch, anyone with a debug-signed build must uninstall it and install the first release-signed build **once**. Uninstalling clears that install's data, so export anything you need first.
- From then on, every update installs over the top and keeps the user's data.

Create the key (this has not been done yet):

```
cd ../VELORA-Android
keytool -genkeypair -v -keystore ~/velora-release.jks -alias velora -keyalg RSA -keysize 4096 -validity 10000
cp keystore.properties.example keystore.properties   # fill in path, alias and passwords; the file is git-ignored
```

- Back up the `.jks` file and its passwords somewhere safe, outside git. **If you lose them, you can never update existing installs again.**
- Record the certificate's public fingerprint. It isn't secret, so commit it. `release.sh` refuses any APK that doesn't match it.

```
keytool -list -v -keystore ~/velora-release.jks -alias velora | grep 'SHA256:' | sed 's/.*SHA256: //; s/://g' | tr A-F a-f > release/android-signer.sha256
```

### 3. Hosting (Vercel, free plan)

1. Import `velora_web` into Vercel. `vercel.json` already holds the build settings and the `/source.json` rewrite.
2. Add these environment variables (Project → Settings → Environment Variables). Never put them in the repo.

   | Variable | Value |
   |---|---|
   | `GITHUB_TOKEN` | A fine-grained token for `velora`, `velora-android` and `velora_web` with **Contents: read and write**. Write access is needed only for the dashboard. With a read-only token, everything except the dashboard works. |
   | `ADMIN_PASSWORD_HASH` | The hash from `node scripts/hash-admin-password.mjs`. |
   | `ADMIN_SESSION_SECRET` | The secret the same script prints. |
   | `OTA_SITE_URL` | The site's real https URL: `https://veloramusic.vercel.app`. |

3. Deploy. Then open `/api/admin/health` while signed in, or check that `/api/updates/config` answers.
4. Both apps point at `https://veloramusic.vercel.app` (set on 2026-12-05). The URL isn't secret, so it is committed.
   - Android: `velora.updateApi` in `VELORA-Android/gradle.properties`. For the emulator against the local dev server, pass `-Pvelora.updateApi=http://10.0.2.2:5173`.
   - iOS: the `VELORA_UPDATE_API` build setting of the app target (`App/BitChord.xcodeproj`), which fills the Info.plist key of the same name. Debug builds also take the launch argument `-velora.updateApi <url>`.

## Publishing a release

```
./release.sh android --channel beta --notes notes.md       # or ios, or all
```

1. The script checks the git tree is clean, the version and build are new, and the build is higher than every published one.
2. It runs the tests and builds the APK or IPA.
3. It verifies the binary:
   - Android: package, versionCode, versionName and signer.
   - iOS: bundle id, version and build. It also extracts the entitlements and privacy strings for AltStore.
4. It writes `velora-release.json` and creates a **draft** release with both files.
5. It downloads the files back and checks their size and SHA-256.
6. It asks before publishing. With `--draft-only`, it stops at the draft so you can publish it from the dashboard.
7. If `OTA_SITE_URL` is set, it confirms the service now offers the build.

Before each release, raise the build number:
- Android: `versionCode`, and `versionName` if needed, in `app/build.gradle.kts`. Keep them as the plain literal lines `versionCode = N` and `versionName = "x.y.z"`, which `release.sh` reads. Every build distributed before the OTA system (Drive, INKU, the website) was versionCode 1 and debug-signed. The first release-signed build is versionCode 2. Never reuse or lower a versionCode.
- iOS: `CURRENT_PROJECT_VERSION`, and `MARKETING_VERSION` if needed.

## Dashboard (`#/admin`)

Sign in with the admin password. From the dashboard you can:
- publish or unpublish releases (publishing re-runs every check);
- move a release between channels;
- edit release notes, which are saved to GitHub;
- withdraw a release from updates without deleting it;
- set minimum builds (below the minimum, the update is required) and the check interval;
- pause all update offers;
- edit announcements;
- preview the update popup and see download counts and service health.

Uploads aren't done in the browser. Vercel's request limit is 4.5 MB, so builds go up through `release.sh`.

Security:
- The session is an HttpOnly, Secure, SameSite=Strict cookie, signed with `ADMIN_SESSION_SECRET` and valid for 8 h.
- Write requests also need a same-origin `Origin` and the `x-velora-admin` header.
- After 5 wrong passwords, sign-in locks for 10 minutes.
- The GitHub token never leaves the server.

## Testing locally without publishing

1. Add each test build to a fixture folder. The folder is shaped like GitHub's API answers:

   ```
   node scripts/make-ota-fixture.mjs /tmp/ota http://10.0.2.2:5173 android app.apk 1.0.1 2 stable <signer-sha256>
   ```

2. Run `OTA_FIXTURE_DIR=/tmp/ota npm run dev`. The API then serves those releases, and the dev server serves their files under `/ota-fixtures/`, with Range support for resumed downloads.
3. Point the Android emulator at `http://10.0.2.2:5173`.

Tests: `npx vitest run server`.

## iOS limits (Apple's rules, not ours)

- Without a paid Apple Developer account, iOS installs only through AltStore or SideStore. Both sign the app with the user's own Apple ID.
- The app can detect a new version and open AltStore, SideStore or the IPA link. It cannot install the update itself.
- A free Apple ID allows 3 active sideloaded apps, and each must be refreshed every 7 days.
- AltStore checks the source's entitlements and privacy strings against the IPA. `release.sh` takes them from the build so they always match.

## Fallback

- Until the first GitHub release is published, the website and older builds use the current Google Drive and INKU links.
- Remove that fallback (`src/site/downloads.ts`) once GitHub Releases is live.
