FROM oven/bun:1.4.5-slim AS source
WORKDIR /app
COPY package.json bun.lock tsconfig.json ./
COPY packages packages
COPY apps/api apps/api
COPY apps/worker apps/worker
COPY apps/cli apps/cli
COPY apps/ops apps/ops
COPY apps/web/package.json apps/web/package.json
COPY apps/react-template/package.json apps/react-template/package.json
COPY apps/sandbox-template/package.json apps/sandbox-template/package.json

FROM source AS api-deps
RUN bun install --frozen-lockfile --production --ignore-scripts --filter @crafter/api --filter @crafter/db

FROM source AS worker-deps
RUN bun install --frozen-lockfile --production --ignore-scripts --filter @crafter/worker --filter @crafter/cli

FROM oven/bun:1.4.5-slim AS runtime
WORKDIR /app
ARG APP_VERSION=dev
ENV NODE_ENV=production APP_VERSION=$APP_VERSION
USER bun

FROM runtime AS api
COPY --from=api-deps /app /app
EXPOSE 3001 9464
CMD ["bun", "apps/api/src/main.ts"]

FROM runtime AS worker
COPY --from=worker-deps /app /app
EXPOSE 9465
CMD ["bun", "apps/worker/src/main.ts"]

FROM source AS ops-deps
RUN bun install --frozen-lockfile --production --ignore-scripts --filter @crafter/ops

FROM postgres:17-bookworm AS ops
WORKDIR /app
ENV NODE_ENV=production
COPY --from=oven/bun:1.4.5-slim /usr/local/bin/bun /usr/local/bin/bun
COPY --from=ops-deps /app /app
USER postgres
ENTRYPOINT []
CMD ["bun", "apps/ops/src/backup-job.ts"]
