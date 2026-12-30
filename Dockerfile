FROM node:26-alpine AS build
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web ./
COPY LICENSE ./
# The files keep the modes they had on the host (a NAS share may give 600 or 700): readable by everyone here, so
# the app, which runs as `node`, can read what the final image copies from this stage.
RUN npm run build && npm prune --omit=dev && chmod -R a+rX,go-w /app

FROM node:26-alpine
# The client of PostgreSQL is for `opentrenerino backup` and `opentrenerino restore`; its version is the database's.
RUN apk upgrade --no-cache \
  && apk add --no-cache postgresql18-client tzdata \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4500 NODE_OPTIONS=--max-old-space-size=256 MIGRATIONS_DIR=/app/migrations BACKUP_DIR=/backups
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/build build
COPY --from=build /app/package.json /app/server.mjs /app/LICENSE ./
COPY --from=build /app/migrations migrations
COPY --from=build /app/scripts/cli.mjs /app/scripts/import-assistant.mjs /app/scripts/export-assistant.sql scripts/
# Administration of the server: `docker compose exec app opentrenerino help`.
RUN printf '#!/bin/sh\nexec node /app/scripts/cli.mjs "$@"\n' > /usr/local/bin/opentrenerino && chmod 755 /usr/local/bin/opentrenerino \
  && mkdir -m 700 /backups && chown node:node /backups
ARG COMMIT=
ENV OPENTRENERINO_COMMIT=$COMMIT
USER node
EXPOSE 4500 4501
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:4500/healthz || exit 1
CMD ["node", "server.mjs"]
