FROM node:26-alpine AS build
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web ./
RUN npm run build && npm prune --omit=dev

FROM node:26-alpine
# The client of PostgreSQL is for `opentrenerino backup` and `opentrenerino restore`; its version is the database's.
RUN apk upgrade --no-cache \
  && apk add --no-cache postgresql18-client tzdata \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4500 NODE_OPTIONS=--max-old-space-size=256 MIGRATIONS_DIR=/app/migrations BACKUP_DIR=/backups
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/build build
COPY apps/web/package.json apps/web/server.mjs ./
COPY apps/web/migrations migrations
COPY apps/web/scripts/cli.mjs apps/web/scripts/import-assistant.mjs apps/web/scripts/export-assistant.sql scripts/
COPY LICENSE ./
# Administration of the server: `docker compose exec app opentrenerino help`.
RUN printf '#!/bin/sh\nexec node /app/scripts/cli.mjs "$@"\n' > /usr/local/bin/opentrenerino && chmod 755 /usr/local/bin/opentrenerino \
  && mkdir -m 700 /backups && chown node:node /backups
ARG COMMIT=
ENV OPENTRENERINO_COMMIT=$COMMIT
USER node
EXPOSE 4500
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:4500/healthz || exit 1
CMD ["node", "server.mjs"]
