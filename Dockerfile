# Sinna: production image for self-hosting (Algerian data centre, on-premise server, any VPS).
# Build:  docker build -t sinna .
# Run:    see docker-compose.yml and docs/deploy-algeria.md
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 STANDALONE=1
# Build-time placeholder only; the real URL is read at runtime.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build npx next build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S sinna && adduser -S sinna -G sinna
COPY --from=build --chown=sinna:sinna /app/.next/standalone ./
COPY --from=build --chown=sinna:sinna /app/.next/static ./.next/static
COPY --from=build --chown=sinna:sinna /app/public ./public
COPY --from=build --chown=sinna:sinna /app/drizzle ./drizzle
COPY --from=build --chown=sinna:sinna /app/scripts/migrate.mjs /app/scripts/activate-invoice.mjs ./scripts/
COPY --from=deps --chown=sinna:sinna /app/node_modules/pg ./node_modules/pg
COPY --from=deps --chown=sinna:sinna /app/node_modules/pg-protocol ./node_modules/pg-protocol
COPY --from=deps --chown=sinna:sinna /app/node_modules/pg-types ./node_modules/pg-types
COPY --from=deps --chown=sinna:sinna /app/node_modules/pg-connection-string ./node_modules/pg-connection-string
COPY --from=deps --chown=sinna:sinna /app/node_modules/pg-pool ./node_modules/pg-pool
COPY --from=deps --chown=sinna:sinna /app/node_modules/pg-int8 ./node_modules/pg-int8
COPY --from=deps --chown=sinna:sinna /app/node_modules/pgpass ./node_modules/pgpass
COPY --from=deps --chown=sinna:sinna /app/node_modules/postgres-array ./node_modules/postgres-array
COPY --from=deps --chown=sinna:sinna /app/node_modules/postgres-bytea ./node_modules/postgres-bytea
COPY --from=deps --chown=sinna:sinna /app/node_modules/postgres-date ./node_modules/postgres-date
COPY --from=deps --chown=sinna:sinna /app/node_modules/postgres-interval ./node_modules/postgres-interval
COPY --from=deps --chown=sinna:sinna /app/node_modules/split2 ./node_modules/split2
COPY --from=deps --chown=sinna:sinna /app/node_modules/xtend ./node_modules/xtend
USER sinna
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
# Apply pending migrations, then start the server.
CMD ["sh", "-c", "node scripts/migrate.mjs && node server.js"]
