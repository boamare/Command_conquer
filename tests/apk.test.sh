#!/bin/sh
# The APK offered on the website must contain exactly the current game files.
cd "$(dirname "$0")/.." || exit 1; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
unzip -q game/saltfront.apk -d "$T" && diff -r -x saltfront.apk -x vercel.json -x api -x package.json game "$T/assets/game" && cmp dist/saltfront.apk game/saltfront.apk && echo "apk is current"
