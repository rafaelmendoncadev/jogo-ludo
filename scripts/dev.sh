#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

mkdir -p data backups

echo "Iniciando Ludo Clube (API + Frontend)..."
exec npm run dev
