#!/usr/bin/env bash
# Build an installable Android APK on this computer, with no Expo account and
# no Android Studio. Needs Node 20+, a JDK (17 or newer), curl and unzip.
# Tested on Linux; macOS should work too.
#
#   scripts/build-apk.sh
#
# The first run downloads the Android SDK into $ANDROID_HOME (default
# ~/android-sdk, about 3 GB once the NDK is in) and takes 15 to 30 minutes.
# Later runs take a few minutes. The APK ends up at build/limber-up.apk.
#
# By default it builds for 64-bit and 32-bit ARM phones. For 64-bit only
# (quicker and smaller, fine for most phones from the last several years):
#
#   ABIS=arm64-v8a scripts/build-apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/android-sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
ABIS="${ABIS:-arm64-v8a,armeabi-v7a}"
OUT=build/limber-up.apk

# Command-line tools 19.0: later releases replace sdkmanager with a new CLI.
case "$(uname -s)" in
  Darwin) os=mac ;;
  *) os=linux ;;
esac
TOOLS_URL="https://dl.google.com/android/repository/commandlinetools-${os}-13114758_latest.zip"

sdkmanager="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "$sdkmanager" ]; then
  echo "› Installing the Android command-line tools into $ANDROID_HOME"
  tmp="$(mktemp -d)"
  curl -fsSL --retry 3 -o "$tmp/tools.zip" "$TOOLS_URL"
  unzip -q "$tmp/tools.zip" -d "$tmp"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  rm -rf "$ANDROID_HOME/cmdline-tools/latest"
  mv "$tmp/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm -rf "$tmp"
fi

# Gradle fetches the platform, build tools, NDK and CMake it needs by itself,
# as long as the SDK licences have been accepted.
yes | "$sdkmanager" --licenses > /dev/null || true

[ -d node_modules ] || npm ci

# android/ isn't committed: it's generated from app.json every time.
# Prebuild also rewrites the npm "android" and "ios" scripts, so put
# package.json back once it's done.
backup="$(mktemp)"
cp package.json "$backup"
trap 'cp "$backup" package.json; rm -f "$backup"' EXIT
echo "› Generating the native Android project"
CI=1 EXPO_NO_GIT_STATUS=1 EXPO_NO_TELEMETRY=1 \
  npx expo prebuild --platform android --clean --no-install

echo "› Building the APK ($ABIS)"
(
  cd android
  ./gradlew --no-daemon \
    -Dorg.gradle.jvmargs="-Xmx4g -XX:MaxMetaspaceSize=1g" \
    assembleRelease -PreactNativeArchitectures="$ABIS" \
    -Pexpo.useLegacyPackaging=true  # compress native libraries: a much smaller APK
)

mkdir -p build
cp android/app/build/outputs/apk/release/app-release.apk "$OUT"
echo "✓ $OUT ($(du -h "$OUT" | cut -f1))"
