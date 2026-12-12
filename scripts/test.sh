#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[test] 1/4 Typecheck frontend..."
npm run typecheck

echo "[test] 2/4 Typecheck backend..."
npx tsc -p tsconfig.server.json --noEmit

echo "[test] 3/4 Suite de testes automatizados (Vitest)..."
npm test

echo "[test] 4/4 Build frontend e backend..."
npm run build
npm run build:server

echo "[test] Todos os testes e verificacoes passaram!"
