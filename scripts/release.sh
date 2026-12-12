#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

BUMP="${1:-}"
COMMIT_MSG="${2:-}"

if [ -n "$BUMP" ]; then
  echo "[release] Atualizando versao ($BUMP)..."
  node "$ROOT_DIR/scripts/sync-version.mjs" "$BUMP"
else
  node "$ROOT_DIR/scripts/sync-version.mjs"
fi

VERSION="$(node -p "require('./package.json').version")"
echo "[release] Iniciando ciclo de publicacao para v$VERSION..."

# ETAPA A — VALIDACAO
"$ROOT_DIR/scripts/test.sh"

# ETAPA C & D — COMPILACAO LINUX E ANDROID (nao substitui artefatos validos em caso de erro)
"$ROOT_DIR/scripts/build-linux.sh"
"$ROOT_DIR/scripts/build-android.sh"
"$ROOT_DIR/scripts/validate-dist.sh"

# ETAPA B — COMMIT E PUSH
git add -A
if ! git diff --cached --quiet; then
  MSG="${COMMIT_MSG:-release: publicar Jogo de Ludo v${VERSION} para Linux e Android}"
  git commit -m "$MSG"
fi
git push origin main

# Publica/atualiza release no GitHub com os dois instaladores
DEB_FILE="$ROOT_DIR/dist/linux/jogo-ludo_${VERSION}_amd64.deb"
APK_FILE="$ROOT_DIR/dist/android/jogo-ludo-${VERSION}.apk"
TAG="v${VERSION}"

if command -v gh >/dev/null 2>&1; then
  if gh release view "$TAG" >/dev/null 2>&1; then
    gh release upload "$TAG" "$DEB_FILE" "$APK_FILE" --clobber
  else
    gh release create "$TAG" "$DEB_FILE" "$APK_FILE" \
      --title "Jogo de Ludo ${TAG}" \
      --notes "Pacotes oficiais da versão ${VERSION} para Linux (amd64 .deb) e Android (.apk assinado)."
  fi
fi

# Instala atualizacao Linux localmente quando houver permissao sudo ou root
if [ "$(id -u)" -eq 0 ] || sudo -n true 2>/dev/null || [ -t 0 ]; then
  "$ROOT_DIR/scripts/install-linux.sh" "$DEB_FILE"
else
  echo "[release] AVISO: Instalacao Linux requer sudo interativo. Execute: ./scripts/install-linux.sh"
fi

# Instala no Android conectado via ADB se houver dispositivo pronto
ADB_BIN="${ANDROID_HOME:-$HOME/Android/Sdk}/platform-tools/adb"
if [ -x "$ADB_BIN" ] && "$ADB_BIN" get-state >/dev/null 2>&1; then
  echo "[release] Dispositivo Android detectado via ADB, instalando APK..."
  "$ADB_BIN" install -r "$APK_FILE"
fi

echo "[release] Ciclo completo concluido para v${VERSION}!"
