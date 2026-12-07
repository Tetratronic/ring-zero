# syntax=docker/dockerfile:1
# NestJS API — built from the repository root (see compose.yaml: context: .)
FROM node:24-bookworm-slim

# OpenSSL is required by the Prisma query engine
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Same pnpm version as package.json#devEngines
RUN npm install -g pnpm@12.15.0

WORKDIR /app
RUN mkdir -p /app/apps/api/uploads /app/apps/web && chown -R node:node /app

USER node

# Workspace manifests first so the dependency layer is cached
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node apps/api/package.json apps/api/
COPY --chown=node:node apps/web/package.json apps/web/

RUN HUSKY=0 pnpm install --frozen-lockfile

COPY --chown=node:node apps/api apps/api

WORKDIR /app/apps/api
RUN pnpm exec prisma generate && pnpm run build

ENV NODE_ENV=production
EXPOSE 3001

# Apply schema migrations and idempotent application data (categories and admin from env).
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm run db:seed && exec node dist/src/main.js"]
