#!/bin/bash
# VELORA release pipeline: builds, verifies and publishes an app to GitHub Releases, where the
# update service (/api/updates/*) and the website pick it up.
#
#   ./release.sh android [--channel stable|beta|alpha] [--notes notes.md] [--skip-tests] [--draft-only] [--yes]
#   ./release.sh ios     [same options]
#   ./release.sh all     [same options]   (Android, then iOS; each has its own version and build)
#
# Each run:
#   1. reads the version and build from the app project and checks they are new (no existing tag,
#      build above every published build, clean git tree on the release branch);
#   2. runs the tests (unless --skip-tests) and builds the APK or IPA;
#   3. verifies it: package/bundle id, version and build inside the binary, and for Android the
#      signing certificate against release/android-signer.sha256 (the public fingerprint);
#   4. writes velora-release.json (version, build, channel, size, SHA-256, notes, highlights…);
#   5. creates a DRAFT GitHub release and uploads both files;
#   6. downloads them back and checks size and SHA-256 against what was built;
#   7. asks before publishing (or stops at the draft with --draft-only);
#   8. checks the update service now offers it (when OTA_SITE_URL is set).
# Nothing is offered to anyone until step 7, and the service ignores any release that fails the
# same checks. Needs: gh (signed in: `gh auth login`), python3, and for Android the release
# keystore in VELORA-Android/keystore.properties. No secret is read or printed by this script.
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(pwd)
DEV=$(cd .. && pwd)
ANDROID_DIR=${VELORA_ANDROID_DIR:-$DEV/VELORA-Android}
IOS_DIR=${VELORA_IOS_DIR:-$DEV/Velora}
OWNER=${OTA_OWNER:-shaiksajidhussain}
ANDROID_REPO=$OWNER/velora-android
IOS_REPO=$OWNER/velora
ANDROID_BRANCH=${VELORA_ANDROID_BRANCH:-velora/android}
IOS_BRANCH=${VELORA_IOS_BRANCH:-main}
OUT=$ROOT/release/out

CHANNEL=stable; NOTES=""; SKIP_TESTS=0; DRAFT_ONLY=0; YES=0
TARGET=${1:-}; shift || true
while [ $# -gt 0 ]; do
  case $1 in
    --channel) CHANNEL=$2; shift 2 ;;
    --notes) NOTES=$2; shift 2 ;;
    --skip-tests) SKIP_TESTS=1; shift ;;
    --draft-only) DRAFT_ONLY=1; shift ;;
    --yes) YES=1; shift ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done
case $TARGET in android|ios|all) ;; *) sed -n '2,8p' "$0"; exit 2 ;; esac
case $CHANNEL in stable|beta|alpha) ;; *) echo "channel must be stable, beta or alpha" >&2; exit 2 ;; esac

step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
die() { printf '\033[31mrelease: %s\033[0m\n' "$*" >&2; exit 1; }
need() { command -v "$1" >/dev/null || die "$1 is required ($2)"; }

need gh "brew install gh, then gh auth login"
need python3 "Xcode command line tools"
gh auth status >/dev/null 2>&1 || die "gh isn't signed in: run gh auth login"
mkdir -p "$OUT"

# The tag for a version on a channel: v1.2.0, v1.2.0-beta.<build>, v1.2.0-alpha.<build>.
tag_for() { [ "$3" = stable ] && echo "v$1" || echo "v$1-$3.$2"; }

# The highest build already released (published or draft) on a repo, read from each release's metadata.
highest_build() {
  local repo=$1 max=0 tag b
  for tag in $(gh release list -R "$repo" --limit 30 --json tagName -q '.[].tagName' 2>/dev/null); do
    b=$(gh release download "$tag" -R "$repo" -p velora-release.json -O - 2>/dev/null | python3 -c 'import json,sys;print(json.load(sys.stdin)["build"])' 2>/dev/null || echo 0)
    [ "$b" -gt "$max" ] && max=$b
  done
  echo "$max"
}

check_git() {
  local dir=$1 branch=$2
  [ -z "$(git -C "$dir" status --porcelain)" ] || die "$dir has uncommitted changes: commit them first so the release matches a commit"
  [ "$(git -C "$dir" branch --show-current)" = "$branch" ] || die "$dir is not on $branch"
  # The tag is made on GitHub at this exact commit, so GitHub must have it.
  git -C "$dir" fetch -q origin
  [ -n "$(git -C "$dir" branch -r --contains HEAD)" ] || die "$dir's HEAD isn't pushed: push it first so the release tag matches the build"
}

release_notes() {
  local dir=$1 file=$2
  if [ -n "$NOTES" ]; then cp "$NOTES" "$file"; return; fi
  # Otherwise the commit subjects since the last release tag, as a starting point.
  local last; last=$(git -C "$dir" describe --tags --abbrev=0 2>/dev/null || true)
  { echo "## What's new"; echo; git -C "$dir" log --no-merges --format='- %s' ${last:+$last..}HEAD | head -30; } > "$file"
}

# Creates the draft, uploads, verifies the round trip, then publishes on approval.
publish() {
  local repo=$1 tag=$2 title=$3 notes=$4 bin=$5 meta=$6 sha=$7 platform=$8 branch=$9  # branch: the app checkout
  step "Creating draft release $tag on $repo"
  gh release view "$tag" -R "$repo" >/dev/null 2>&1 && die "$tag already exists on $repo"
  local pre=(); [ "$CHANNEL" != stable ] && pre=(--prerelease)
  # Tagged at the commit that was built (the local branch may push to another name, e.g. velora/android -> main).
  gh release create "$tag" -R "$repo" --draft --target "$(git -C "$branch" rev-parse HEAD)" --title "$title" --notes-file "$notes" ${pre[@]+"${pre[@]}"} "$bin" "$meta"

  step "Verifying the uploaded assets"
  local check; check=$(mktemp -d)
  gh release download "$tag" -R "$repo" -D "$check" -p "$(basename "$bin")" -p velora-release.json
  [ "$(shasum -a 256 "$check/$(basename "$bin")" | cut -d' ' -f1)" = "$sha" ] || die "uploaded binary doesn't match the build: release left as a draft"
  cmp -s "$check/velora-release.json" "$meta" || die "uploaded metadata doesn't match: release left as a draft"
  rm -rf "$check"
  echo "Draft verified: $(gh release view "$tag" -R "$repo" --json url -q .url)"

  if [ "$DRAFT_ONLY" = 1 ]; then echo "Stopping at the draft (--draft-only). Publish it from the dashboard or with: gh release edit $tag -R $repo --draft=false"; return; fi
  if [ "$YES" != 1 ]; then
    read -r -p "Publish $title to the $CHANNEL channel now? Users will be offered it. [y/N] " ok
    [ "$ok" = y ] || [ "$ok" = Y ] || { echo "Left as a draft."; return; }
  fi
  gh release edit "$tag" -R "$repo" --draft=false
  echo "Published."

  if [ -n "${OTA_SITE_URL:-}" ]; then
    step "Checking the update service"
    local seen=""
    for _ in 1 2 3 4 5 6; do
      seen=$(curl -fsS "$OTA_SITE_URL/api/updates/$platform?channel=$CHANNEL" | python3 -c 'import json,sys;l=json.load(sys.stdin).get("latest") or {};print(l.get("id",""))' || true)
      [ "$seen" = "$platform:$tag" ] && break
      sleep 60
    done
    [ "$seen" = "$platform:$tag" ] && echo "The service offers $tag." || echo "The service doesn't offer $tag yet (its cache holds answers up to 5 minutes): check $OTA_SITE_URL/api/updates/$platform"
  fi
}

release_android() {
  step "Android: reading the version"
  local gradle=$ANDROID_DIR/app/build.gradle.kts
  local version build
  version=$(sed -nE 's/^[[:space:]]*versionName = "([^"]+)".*/\1/p' "$gradle" | head -1)
  build=$(sed -nE 's/^[[:space:]]*versionCode = ([0-9]+).*/\1/p' "$gradle" | head -1)
  [ -n "$version" ] && [ -n "$build" ] || die "couldn't read versionName/versionCode from $gradle"
  local tag; tag=$(tag_for "$version" "$build" "$CHANNEL")
  echo "VELORA Android $version ($build), $CHANNEL, tag $tag"
  check_git "$ANDROID_DIR" "$ANDROID_BRANCH"
  local max; max=$(highest_build "$ANDROID_REPO")
  [ "$build" -gt "$max" ] || die "versionCode $build isn't above the last released build $max: raise it in app/build.gradle.kts"

  [ -f "$ANDROID_DIR/keystore.properties" ] || die "no keystore.properties: release builds must be signed with the release key (see docs/RELEASING.md)"
  local expected; expected=$(tr -d ' \n:' < "$ROOT/release/android-signer.sha256" 2>/dev/null | tr 'A-F' 'a-f' || true)
  [ ${#expected} = 64 ] || die "release/android-signer.sha256 is missing: record the release certificate's SHA-256 there first"

  if [ "$SKIP_TESTS" = 0 ]; then step "Android: tests"; (cd "$ANDROID_DIR" && ./gradlew -q :sharedUi:jvmTest); fi
  step "Android: building"
  (cd "$ANDROID_DIR" && ./gradlew -q :app:assembleProdRelease)
  local apk=$ANDROID_DIR/app/build/outputs/apk/prod/release/app-prod-universal-release.apk
  [ -f "$apk" ] || die "no universal APK at $apk"

  step "Android: verifying the APK"
  local tools; tools=$(ls -d "${ANDROID_HOME:-$HOME/Library/Android/sdk}"/build-tools/* | sort -V | tail -1)
  "$tools/apksigner" verify "$apk" || die "the APK's signature doesn't verify"
  local signer; signer=$("$tools/apksigner" verify --print-certs "$apk" | sed -nE 's/^(Signer #1|V[0-9.]+ Signer:?) certificate SHA-256 digest: ([0-9a-f]+)$/\2/p' | head -1)
  [ "$signer" = "$expected" ] || die "the APK is signed with $signer, not the release key $expected"
  local badging; badging=$("$tools/aapt2" dump badging "$apk")
  grep -q "package: name='com.velora.music' versionCode='$build' versionName='$version'" <<<"$badging" || die "the APK's package, versionCode or versionName isn't com.velora.music $version ($build)"
  local minsdk; minsdk=$(sed -nE "s/^minSdkVersion:'([0-9]+)'.*/\1/p" <<<"$badging")

  local name=VELORA-Android-$version-$build.apk
  cp "$apk" "$OUT/$name"
  local sha size; sha=$(shasum -a 256 "$OUT/$name" | cut -d' ' -f1); size=$(stat -f%z "$OUT/$name")
  release_notes "$ANDROID_DIR" "$OUT/notes-android.md"
  python3 "$ROOT/release/metadata.py" android "$OUT/velora-release.android.json" --version "$version" --build "$build" --channel "$CHANNEL" \
    --file "$name" --size "$size" --sha256 "$sha" --notes "$OUT/notes-android.md" --signer "$signer" --min-sdk "$minsdk"
  local meta=$OUT/velora-release.json; cp "$OUT/velora-release.android.json" "$meta"
  echo "$name  $size bytes  sha256 $sha"
  publish "$ANDROID_REPO" "$tag" "VELORA Android $version ($build)" "$OUT/notes-android.md" "$OUT/$name" "$meta" "$sha" android "$ANDROID_DIR"
}

release_ios() {
  step "iOS: reading the version"
  local pbx=$IOS_DIR/App/BitChord.xcodeproj/project.pbxproj
  local version build
  version=$(sed -nE 's/.*MARKETING_VERSION = ([0-9.]+);.*/\1/p' "$pbx" | sort -u)
  build=$(sed -nE 's/.*CURRENT_PROJECT_VERSION = ([0-9]+);.*/\1/p' "$pbx" | sort -u)
  [ "$(wc -l <<<"$version")" -eq 1 ] && [ "$(wc -l <<<"$build")" -eq 1 ] || die "the app and its extensions must share one MARKETING_VERSION and CURRENT_PROJECT_VERSION"
  local tag; tag=$(tag_for "$version" "$build" "$CHANNEL")
  echo "VELORA iOS $version ($build), $CHANNEL, tag $tag"
  check_git "$IOS_DIR" "$IOS_BRANCH"
  local max; max=$(highest_build "$IOS_REPO")
  [ "$build" -gt "$max" ] || die "CURRENT_PROJECT_VERSION $build isn't above the last released build $max"

  if [ "$SKIP_TESTS" = 0 ]; then step "iOS: tests"; (cd "$IOS_DIR" && scripts/kit-test.sh); fi
  step "iOS: building the IPA"
  (cd "$IOS_DIR" && scripts/make-ipa.sh)
  local ipa=$IOS_DIR/build/VELORA-$version-$build.ipa
  [ -f "$ipa" ] || die "no IPA at $ipa"

  step "iOS: verifying the IPA"
  local x; x=$(mktemp -d)
  ditto -x -k "$ipa" "$x"
  local app=$x/Payload/BitChord.app
  [ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")" = com.velora.music ] || die "bundle identifier isn't com.velora.music"
  [ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Info.plist")" = "$version" ] || die "the IPA's version isn't $version"
  [ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$app/Info.plist")" = "$build" ] || die "the IPA's build isn't $build"
  local minos; minos=$(/usr/libexec/PlistBuddy -c 'Print MinimumOSVersion' "$app/Info.plist")
  # Every entitlement of the app and its extensions, and its privacy strings, for the AltStore source.
  local ents=$OUT/entitlements.txt; : > "$ents"
  for b in "$app" "$app"/PlugIns/*.appex; do codesign -d --entitlements :- "$b" 2>/dev/null | plutil -convert json -o - - | python3 -c 'import json,sys;[print(k) for k in json.load(sys.stdin)]' >> "$ents"; done
  plutil -convert json -o "$OUT/info.json" "$app/Info.plist"
  rm -rf "$x"

  local name=VELORA-iOS-$version-$build.ipa
  cp "$ipa" "$OUT/$name"
  local sha size; sha=$(shasum -a 256 "$OUT/$name" | cut -d' ' -f1); size=$(stat -f%z "$OUT/$name")
  release_notes "$IOS_DIR" "$OUT/notes-ios.md"
  python3 "$ROOT/release/metadata.py" ios "$OUT/velora-release.ios.json" --version "$version" --build "$build" --channel "$CHANNEL" \
    --file "$name" --size "$size" --sha256 "$sha" --notes "$OUT/notes-ios.md" --min-os "$minos" --entitlements "$ents" --info "$OUT/info.json"
  local meta=$OUT/velora-release.json; cp "$OUT/velora-release.ios.json" "$meta"
  echo "$name  $size bytes  sha256 $sha"
  publish "$IOS_REPO" "$tag" "VELORA iOS $version ($build)" "$OUT/notes-ios.md" "$OUT/$name" "$meta" "$sha" ios "$IOS_DIR"
}

case $TARGET in
  android) release_android ;;
  ios) release_ios ;;
  all) release_android; release_ios ;;
esac
