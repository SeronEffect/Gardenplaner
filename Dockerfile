# Base images via Google's Docker Hub mirror: CI pulls from Docker Hub hit its rate limit (429)
FROM mirror.gcr.io/library/node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod

FROM mirror.gcr.io/library/node:22-alpine3.23
# pg_dump for the backup before migrations (must match the Postgres 16 server; alpine 3.23 still has it, in community)
RUN apk add --no-cache postgresql16-client \
	&& printf '#!/bin/sh\ncd /app && exec node --experimental-strip-types --no-warnings scripts/set-password.ts "$@"\n' > /usr/local/bin/reset-password \
	&& chmod +x /usr/local/bin/reset-password
WORKDIR /app
ENV NODE_ENV=production \
	BACKUP_DIR=/backups \
	BODY_SIZE_LIMIT=5M
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/drizzle ./drizzle
# Server entry (origin per request, see scripts/origin.ts) and password tool:
#   docker compose exec app reset-password
COPY --from=build /app/scripts/serve.ts /app/scripts/origin.ts /app/scripts/set-password.ts ./scripts/
COPY --from=build /app/src/lib/server/auth.ts ./src/lib/server/
VOLUME /backups
EXPOSE 3000
# Backup (if needed), migrations and plant data run on startup (src/hooks.server.ts)
CMD ["node", "--experimental-strip-types", "--no-warnings", "scripts/serve.ts"]
