# ==============================================================================
# Stage 1: Dependências e Prisma Client
# ==============================================================================
FROM mirror.gcr.io/library/node:22-alpine AS deps
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --prefer-offline --no-audit --fetch-retries=5 --fetch-retry-mintimeout=15000 --fetch-retry-maxtimeout=60000

COPY prisma ./prisma
RUN npx prisma generate

# Stage auxiliar: CLI isolada do Prisma (com todas as dependências transitivas)
FROM mirror.gcr.io/library/node:22-alpine AS prisma-cli
WORKDIR /opt/prisma-cli
RUN apk add --no-cache openssl \
  && npm init -y >/dev/null 2>&1 \
  && npm install --omit=dev prisma@6.19.3

# ==============================================================================
# Stage 2: Build de Produção (Next.js Standalone + Bundle do Seed)
# ==============================================================================
FROM mirror.gcr.io/library/node:22-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Dummy DATABASE_URL apenas para validação de módulo durante next build
ARG DATABASE_URL="postgresql://veritas:build@localhost:5432/veritas?schema=public"
ENV DATABASE_URL=$DATABASE_URL

RUN npm run build
RUN npx esbuild prisma/seed.ts --bundle --platform=node --external:@prisma/client --outfile=prisma/seed.cjs

# ==============================================================================
# Stage 3: Runtime Enxuto e Seguro (Non-root)
# ==============================================================================
FROM mirror.gcr.io/library/node:22-alpine AS runner
WORKDIR /app

RUN apk add --no-cache openssl curl

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Artefatos do Next.js standalone
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Schema Prisma, seed compilado e CLI Prisma isolada para sincronização no boot
COPY --from=builder --chown=nextjs:nodejs /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma/seed.cjs ./prisma/seed.cjs
COPY --from=prisma-cli --chown=nextjs:nodejs /opt/prisma-cli /opt/prisma-cli

# Entrypoint de inicialização
COPY --from=builder --chown=nextjs:nodejs /app/docker/entrypoint.sh ./docker/entrypoint.sh
RUN chmod +x ./docker/entrypoint.sh

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=5 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

ENTRYPOINT ["./docker/entrypoint.sh"]
