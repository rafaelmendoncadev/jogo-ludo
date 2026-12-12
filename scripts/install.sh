#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "Instalando dependências do Ludo Clube..."
npm install

mkdir -p data backups

if [ -f "scripts/db-migrate.ts" ]; then
  echo "Executando migrações e seed inicial..."
  npm run db:seed
fi

echo "Instalação concluída!"
