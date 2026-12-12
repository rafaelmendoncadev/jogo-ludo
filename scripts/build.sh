#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "Verificando tipos TypeScript..."
npm run typecheck

echo "Gerando build de produção..."
npm run build

echo "Build concluído com sucesso em dist/."
