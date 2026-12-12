#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
DEB_PATH="${1:-$ROOT_DIR/dist/linux/jogo-ludo_${VERSION}_amd64.deb}"

if [ ! -f "$DEB_PATH" ]; then
  echo "[install-linux] Pacote .deb nao encontrado em: $DEB_PATH" >&2
  exit 1
fi

echo "[install-linux] Validando pacote $DEB_PATH..."
dpkg-deb --info "$DEB_PATH" >/dev/null

echo "[install-linux] Instalando pacote via apt-get/dpkg (preserva ~/.local/share/jogo-ludo)..."
if [ "$(id -u)" -eq 0 ]; then
  apt-get install -y --reinstall "$DEB_PATH"
elif sudo -n true 2>/dev/null; then
  sudo apt-get install -y --reinstall "$DEB_PATH"
elif [ -t 0 ]; then
  sudo apt-get install -y --reinstall "$DEB_PATH"
else
  echo "[install-linux] ERRO: Privilegios sudo necessarios para instalar o pacote .deb." >&2
  echo "[install-linux] Execute manualmente: sudo apt-get install -y --reinstall \"$DEB_PATH\" && ./scripts/install-linux.sh" >&2
  exit 2
fi

# Configura atalho na area de trabalho do usuario
DESKTOP_DIR=""
if command -v xdg-user-dir >/dev/null 2>&1; then
  DESKTOP_DIR="$(xdg-user-dir DESKTOP || true)"
fi
if [ -z "$DESKTOP_DIR" ] || [ ! -d "$DESKTOP_DIR" ]; then
  for candidate in "$HOME/Área de trabalho" "$HOME/Desktop"; do
    if [ -d "$candidate" ]; then
      DESKTOP_DIR="$candidate"
      break
    fi
  done
fi

if [ -n "$DESKTOP_DIR" ] && [ -d "$DESKTOP_DIR" ]; then
  SHORTCUT="$DESKTOP_DIR/jogo-ludo.desktop"
  cp "/usr/share/applications/jogo-ludo.desktop" "$SHORTCUT"
  chmod +x "$SHORTCUT"
  if command -v gio >/dev/null 2>&1; then
    gio set "$SHORTCUT" metadata::trusted true 2>/dev/null || true
  fi
  echo "[install-linux] Atalho criado/atualizado em: $SHORTCUT"
fi

echo "[install-linux] Instalacao concluida com sucesso!"
