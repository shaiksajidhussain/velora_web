#!/usr/bin/env python3
"""Writes velora-release.json for release.sh: the facts the update service and the apps check.

The format is ReleaseMeta in server/ota/model.ts; that file's metaProblems() is the authority
on what is accepted, and this script refuses to write anything it would reject.
"""
import argparse
import datetime
import json
import re
import sys

ANDROID_VERSIONS = {21: "5.0", 23: "6.0", 24: "7.0", 26: "8.0", 28: "9", 29: "10", 30: "11", 31: "12", 33: "13", 34: "14", 35: "15", 36: "16"}


def highlights_from(notes: str) -> list[str]:
    """The first few bullet points of the notes, without Markdown."""
    out = []
    for line in notes.splitlines():
        m = re.match(r"^\s*[-*•]\s+(.*\S)", line)
        if m:
            out.append(re.sub(r"[*_`]", "", m.group(1))[:140])
        if len(out) == 5:
            break
    return out


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("platform", choices=["android", "ios"])
    p.add_argument("out")
    p.add_argument("--version", required=True)
    p.add_argument("--build", type=int, required=True)
    p.add_argument("--channel", choices=["stable", "beta", "alpha"], required=True)
    p.add_argument("--file", required=True)
    p.add_argument("--size", type=int, required=True)
    p.add_argument("--sha256", required=True)
    p.add_argument("--notes", required=True)
    p.add_argument("--signer")
    p.add_argument("--min-sdk", type=int)
    p.add_argument("--min-os")
    p.add_argument("--entitlements")
    p.add_argument("--info")
    a = p.parse_args()

    if not re.fullmatch(r"\d+\.\d+(\.\d+)?", a.version):
        sys.exit(f"version {a.version} must look like 1.2.3")
    if not re.fullmatch(r"[0-9a-f]{64}", a.sha256):
        sys.exit("sha256 must be 64 lower-case hex digits")
    notes = open(a.notes, encoding="utf-8").read().strip()
    meta = {
        "schema": 1,
        "platform": a.platform,
        "version": a.version,
        "build": a.build,
        "channel": a.channel,
        "date": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "minOS": "",
        "file": {"name": a.file, "size": a.size, "sha256": a.sha256},
        "highlights": highlights_from(notes),
        "notes": notes,
    }
    if a.platform == "android":
        if not a.signer or not re.fullmatch(r"[0-9a-f]{64}", a.signer):
            sys.exit("--signer (the signing certificate's SHA-256) is required")
        sdk = a.min_sdk or 26
        meta["minOS"] = ANDROID_VERSIONS.get(sdk, f"API {sdk}")
        meta["android"] = {"packageName": "com.velora.music", "signerSha256": a.signer, "minSdk": sdk}
    else:
        meta["minOS"] = a.min_os or "17.0"
        ents = sorted({l.strip() for l in open(a.entitlements) if l.strip()} - {"application-identifier", "com.apple.developer.team-identifier", "get-task-allow"}) if a.entitlements else []
        info = json.load(open(a.info)) if a.info else {}
        privacy = {k: v for k, v in info.items() if k.endswith("UsageDescription")}
        meta["ios"] = {"bundleIdentifier": "com.velora.music", "entitlements": ents, "privacy": privacy}

    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    main()
