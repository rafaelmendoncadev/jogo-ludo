#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/share/android-toolchain/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
GRADLE_BIN="${GRADLE_BIN:-$HOME/.local/share/android-toolchain/gradle-8.11.1/bin/gradle}"
APKSIGNER="$ANDROID_HOME/build-tools/35.0.0/apksigner"

SIGNING_PROPS="$HOME/.config/jogo-ludo/signing.properties"
if [ ! -f "$SIGNING_PROPS" ]; then
  echo "[android] ERRO: Arquivo de assinatura nao encontrado em $SIGNING_PROPS" >&2
  exit 1
fi

echo "[android] Compilando frontend offline (build/web)..."
npm run build

echo "[android] Sincronizando build/web -> android/app/src/main/assets/web..."
WEB_ASSETS="$ROOT_DIR/android/app/src/main/assets/web"
rm -rf "$WEB_ASSETS"
mkdir -p "$WEB_ASSETS"
cp -a "$ROOT_DIR/build/web/." "$WEB_ASSETS/"

echo "[android] Compilando APK Release assinado (v$VERSION)..."
"$GRADLE_BIN" -p "$ROOT_DIR/android" --no-daemon assembleRelease

RAW_APK="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$RAW_APK" ]; then
  echo "[android] ERRO: APK release nao encontrado em $RAW_APK" >&2
  exit 1
fi

echo "[android] Verificando assinatura criptografica com apksigner..."
"$APKSIGNER" verify --verbose --print-certs "$RAW_APK"

mkdir -p "$ROOT_DIR/dist/android"
TARGET_APK="$ROOT_DIR/dist/android/jogo-ludo-${VERSION}.apk"
TMP_APK="$ROOT_DIR/build/jogo-ludo-${VERSION}.apk.tmp"
cp "$RAW_APK" "$TMP_APK"
"$APKSIGNER" verify "$TMP_APK"
mv -f "$TMP_APK" "$TARGET_APK"

ls -lh "$TARGET_APK"
echo "[android] APK gerado e assinado com sucesso: $TARGET_APK"
