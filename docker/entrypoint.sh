#!/bin/sh
set -e

echo "[veritas] Sincronizando schema Prisma com PostgreSQL..."
/opt/prisma-cli/node_modules/.bin/prisma db push --schema=./prisma/schema.prisma --skip-generate --accept-data-loss

if [ "$SEED_ON_START" = "true" ]; then
  echo "[veritas] Executando seed inicial (idempotente)..."
  node ./prisma/seed.cjs
fi

echo "[veritas] Iniciando servidor Next.js standalone na porta ${PORT:-3000}..."
exec node server.js
