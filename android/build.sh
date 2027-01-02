#!/bin/bash
# Builds dist/saltfront.apk with Ubuntu's packaged Android tools (no Android Studio or Gradle needed):
#   apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk
set -euo pipefail
cd "$(dirname "$0")"; ROOT=$(cd .. && pwd); OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEY=${SALTFRONT_KEYSTORE:-$HOME/.saltfront/debug.keystore}; PASS=${SALTFRONT_KEYPASS:-android}
VER=$(sed -n "s/^SF.RELEASE = '\([0-9.]*\)'.*/\1/p" "$ROOT/game/data.js"); [ -n "$VER" ]; sed -i "s/versionName=\"[^\"]*\"/versionName=\"$VER\"/" AndroidManifest.xml; sed -i "s/filename=\\\\\"saltfront[^\\\\]*/filename=\\\\\"saltfront-$VER.apk/" "$ROOT/game/vercel.json" # one version number for app, website and download
mkdir -p "$OUT/classes" "$OUT/assets" "$ROOT/dist"; cp -r "$ROOT/game" "$OUT/assets/game"; rm -rf "$OUT/assets/game/api" "$OUT/assets/game/package.json" "$OUT/assets/game/saltfront.apk" "$OUT/assets/game/vercel.json" # website only
if [ ! -f "$KEY" ]; then mkdir -p "$(dirname "$KEY")"; keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -keypass "$PASS" -alias saltfront -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Saltfront Debug"; fi
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$OUT/classes" $(find src -name '*.java')
(cd "$OUT/classes" && dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" .)
aapt package -f -M AndroidManifest.xml -S res -A "$OUT/assets" -I "$JAR" -F "$OUT/raw.apk"
(cd "$OUT" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 "$OUT/raw.apk" "$OUT/aligned.apk"
apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" --out "$ROOT/dist/saltfront.apk" "$OUT/aligned.apk"
apksigner verify --verbose --min-sdk-version 24 "$ROOT/dist/saltfront.apk"; cp "$ROOT/dist/saltfront.apk" "$ROOT/game/saltfront.apk" # the website's download
ls -l "$ROOT/dist/saltfront.apk"
