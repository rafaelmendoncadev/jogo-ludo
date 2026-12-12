#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
STAGE_DIR="$ROOT_DIR/build/linux-stage"
DIST_LINUX_DIR="$ROOT_DIR/dist/linux"
TARGET_DEB="$DIST_LINUX_DIR/jogo-ludo_${VERSION}_amd64.deb"
TMP_DEB="$ROOT_DIR/build/jogo-ludo_${VERSION}_amd64.deb.tmp"

echo "[linux] Versao alvo: $VERSION"

if [ ! -x "$ROOT_DIR/node_modules/electron/dist/electron" ]; then
  echo "[linux] Baixando runtime Electron..."
  node "$ROOT_DIR/node_modules/electron/install.js"
fi

echo "[linux] Compilando frontend (build/web) e backend (build/server)..."
npm run build
npm run build:server

echo "[linux] Validando arquivo .desktop..."
desktop-file-validate "$ROOT_DIR/linux/jogo-ludo.desktop"

echo "[linux] Preparando stage em $STAGE_DIR..."
rm -rf "$STAGE_DIR" "$TMP_DEB"
mkdir -p "$STAGE_DIR/DEBIAN"
mkdir -p "$STAGE_DIR/opt/jogo-ludo/resources/app"
mkdir -p "$STAGE_DIR/usr/bin"
mkdir -p "$STAGE_DIR/usr/share/applications"
mkdir -p "$STAGE_DIR/usr/share/icons/hicolor/scalable/apps"

# Copia runtime Electron
cp -a "$ROOT_DIR/node_modules/electron/dist/." "$STAGE_DIR/opt/jogo-ludo/"
rm -f "$STAGE_DIR/opt/jogo-ludo/resources/default_app.asar"

# Copia arquivos da aplicacao
APP_DIR="$STAGE_DIR/opt/jogo-ludo/resources/app"
cp -a "$ROOT_DIR/build/web" "$APP_DIR/build_web"
mkdir -p "$APP_DIR/build"
mv "$APP_DIR/build_web" "$APP_DIR/build/web"
cp -a "$ROOT_DIR/build/server" "$APP_DIR/build/server"
cp -a "$ROOT_DIR/drizzle" "$APP_DIR/drizzle"
cp "$ROOT_DIR/linux/main.cjs" "$APP_DIR/main.cjs"
cp "$ROOT_DIR/linux/icons/256x256/jogo-ludo.png" "$APP_DIR/jogo-ludo.png"

cat > "$APP_DIR/package.json" <<EOF
{
  "name": "jogo-ludo",
  "version": "$VERSION",
  "type": "module",
  "main": "main.cjs",
  "private": true
}
EOF

# Copia apenas dependencias de producao usadas pelo servidor Express + SQLite
echo "[linux] Empacotando dependencias de producao do servidor..."
node - "$ROOT_DIR" "$APP_DIR" <<'NODE_COPY'
const fs = require('node:fs');
const path = require('node:path');

const [rootDir, appDir] = process.argv.slice(2);
const srcModules = path.join(rootDir, 'node_modules');
const dstModules = path.join(appDir, 'node_modules');
fs.mkdirSync(dstModules, { recursive: true });

const roots = ['better-sqlite3', 'cors', 'drizzle-orm', 'express'];
const visited = new Set();

function copyPkg(pkgName) {
  if (visited.has(pkgName)) return;
  visited.add(pkgName);

  const pkgSrc = path.join(srcModules, pkgName);
  const pkgJsonPath = path.join(pkgSrc, 'package.json');
  if (!fs.existsSync(pkgJsonPath)) return;

  const pkgDst = path.join(dstModules, pkgName);
  fs.mkdirSync(path.dirname(pkgDst), { recursive: true });
  fs.cpSync(pkgSrc, pkgDst, { recursive: true, dereference: true });

  const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
  const deps = Object.keys(pkg.dependencies || {});
  for (const dep of deps) {
    copyPkg(dep);
  }
}

for (const r of roots) copyPkg(r);

// Mantem apenas prebuild linux-x64 do better-sqlite3 para reduzir tamanho do pacote
const prebuildsDir = path.join(dstModules, 'better-sqlite3', 'prebuilds');
if (fs.existsSync(prebuildsDir)) {
  for (const entry of fs.readdirSync(prebuildsDir)) {
    if (entry !== 'linux-x64.node') {
      fs.rmSync(path.join(prebuildsDir, entry), { recursive: true, force: true });
    }
  }
}
console.log('[linux] Pacotes copiados:', visited.size);
NODE_COPY

# Launcher, desktop entry e icones hicolor
install -m 0755 "$ROOT_DIR/linux/launcher.sh" "$STAGE_DIR/usr/bin/jogo-ludo"
install -m 0644 "$ROOT_DIR/linux/jogo-ludo.desktop" "$STAGE_DIR/usr/share/applications/jogo-ludo.desktop"
install -m 0644 "$ROOT_DIR/linux/icons/jogo-ludo.svg" "$STAGE_DIR/usr/share/icons/hicolor/scalable/apps/jogo-ludo.svg"

for sz in 16 32 48 64 128 256 512; do
  mkdir -p "$STAGE_DIR/usr/share/icons/hicolor/${sz}x${sz}/apps"
  install -m 0644 "$ROOT_DIR/linux/icons/${sz}x${sz}/jogo-ludo.png" \
    "$STAGE_DIR/usr/share/icons/hicolor/${sz}x${sz}/apps/jogo-ludo.png"
done

# Metadados Debian
INSTALLED_KB="$(du -sk "$STAGE_DIR/opt" "$STAGE_DIR/usr" | awk '{sum+=$1} END {print sum}')"
sed "s/__VERSION__/${VERSION}/g" "$ROOT_DIR/linux/debian/control.template" > "$STAGE_DIR/DEBIAN/control"
echo "Installed-Size: ${INSTALLED_KB}" >> "$STAGE_DIR/DEBIAN/control"
install -m 0755 "$ROOT_DIR/linux/debian/postinst" "$STAGE_DIR/DEBIAN/postinst"
install -m 0755 "$ROOT_DIR/linux/debian/postrm" "$STAGE_DIR/DEBIAN/postrm"

# Smoke test real do binario empacotado com banco SQLite temporario
echo "[linux] Executando smoke test do aplicativo Electron empacotado..."
SMOKE_DIR="$(mktemp -d)"
trap 'rm -rf "$SMOKE_DIR"' EXIT
SMOKE_DB="$SMOKE_DIR/ludo.sqlite"
LUDO_SMOKE_TEST=1 LUDO_DB_PATH="$SMOKE_DB" "$STAGE_DIR/opt/jogo-ludo/electron" --no-sandbox --disable-gpu
if [ ! -f "$SMOKE_DB" ]; then
  echo "[linux] ERRO: Banco SQLite nao foi criado durante smoke test." >&2
  exit 1
fi
echo "[linux] Smoke test aprovado e SQLite criado em $SMOKE_DB"

echo "[linux] Empacotando .deb com fakeroot dpkg-deb..."
mkdir -p "$DIST_LINUX_DIR"
fakeroot dpkg-deb -Zxz --build "$STAGE_DIR" "$TMP_DEB"

echo "[linux] Validando integridade do pacote .deb..."
dpkg-deb --info "$TMP_DEB"
dpkg-deb --contents "$TMP_DEB" >/dev/null

mv -f "$TMP_DEB" "$TARGET_DEB"
ls -lh "$TARGET_DEB"
echo "[linux] Pacote gerado com sucesso: $TARGET_DEB"
