# syntax=docker/dockerfile:1
# Next.js frontend — built from the repository root (see compose.yaml: context: .)
FROM node:24-bookworm-slim

RUN npm install -g pnpm@12.15.0

WORKDIR /app
RUN mkdir -p /app/apps/api /app/apps/web && chown -R node:node /app

USER node

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node apps/api/package.json apps/api/
COPY --chown=node:node apps/web/package.json apps/web/

RUN HUSKY=0 pnpm install --frozen-lockfile

COPY --chown=node:node apps/web apps/web

# NEXT_PUBLIC_* values are inlined into the client bundle at build time
ARG NEXT_PUBLIC_API_URL=/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app/apps/web
RUN pnpm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
