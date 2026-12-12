#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
DEB_FILE="$ROOT_DIR/dist/linux/jogo-ludo_${VERSION}_amd64.deb"
APK_FILE="$ROOT_DIR/dist/android/jogo-ludo-${VERSION}.apk"
ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
JAVA_HOME="${JAVA_HOME:-$HOME/.local/share/android-toolchain/jdk-17}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
APKSIGNER="$ANDROID_HOME/build-tools/35.0.0/apksigner"
AAPT2="$ANDROID_HOME/build-tools/35.0.0/aapt2"

echo "[validate] Validando instaladores da versao $VERSION..."

if [ ! -f "$DEB_FILE" ]; then
  echo "[validate] ERRO: Instalador DEB ausente: $DEB_FILE" >&2
  exit 1
fi
dpkg-deb --info "$DEB_FILE" >/dev/null
DEB_CONTENTS="$(dpkg-deb --contents "$DEB_FILE")"
grep -q "./usr/share/applications/jogo-ludo.desktop" <<< "$DEB_CONTENTS"
grep -q "./usr/bin/jogo-ludo" <<< "$DEB_CONTENTS"
grep -q "./opt/jogo-ludo/resources/app/main.cjs" <<< "$DEB_CONTENTS"
desktop-file-validate "$ROOT_DIR/linux/jogo-ludo.desktop"
echo "[validate] DEB OK: $DEB_FILE ($(du -h "$DEB_FILE" | cut -f1))"

if [ ! -f "$APK_FILE" ]; then
  echo "[validate] ERRO: Instalador APK ausente: $APK_FILE" >&2
  exit 1
fi
"$APKSIGNER" verify --verbose --print-certs "$APK_FILE" >/dev/null
BADGING="$("$AAPT2" dump badging "$APK_FILE")"
echo "$BADGING" | grep -q "name='br.com.techzone.jogoludo'"
echo "$BADGING" | grep -q "versionName='${VERSION}'"
echo "[validate] APK OK: $APK_FILE ($(du -h "$APK_FILE" | cut -f1))"

echo "[validate] Todos os instaladores estao integros e validados!"
