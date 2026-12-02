#!/bin/sh
set -e

if [ -d "./prisma/migrations" ] && [ "$(ls -A ./prisma/migrations 2>/dev/null)" ]; then
  echo "[veritas] Aplicando migrações Prisma (migrate deploy)..."
  /opt/prisma-cli/node_modules/.bin/prisma migrate deploy --schema=./prisma/schema.prisma
else
  echo "[veritas] Sincronizando schema Prisma com PostgreSQL (modo seguro, sem perda de dados)..."
  /opt/prisma-cli/node_modules/.bin/prisma db push --schema=./prisma/schema.prisma --skip-generate
fi

if [ "$SEED_ON_START" = "true" ]; then
  echo "[veritas] Executando seed inicial (idempotente)..."
  node ./prisma/seed.cjs
fi

echo "[veritas] Iniciando servidor Next.js standalone na porta ${PORT:-3000}..."
exec node server.js
