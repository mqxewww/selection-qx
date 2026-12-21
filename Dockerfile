# Docker Hardened Images: the dev variant has a shell to build, the runtime one has only Bun (no shell, non-root).
FROM dhi.io/bun:1.4.5-alpine3.24-dev AS web

WORKDIR /app

# Every workspace manifest is needed for the frozen lockfile check.
COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --filter @selection-qx/web

COPY apps/web apps/web
RUN bun run --cwd apps/web build

FROM dhi.io/bun:1.4.5-alpine3.24-dev AS server

WORKDIR /app

COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --production --filter @selection-qx/server

COPY apps/server apps/server
# The runtime image has no shell to create the data folder, owned by its non-root user.
RUN mkdir data && chown 65532:65532 data

FROM dhi.io/bun:1.4.5-alpine3.24

WORKDIR /app
COPY --from=server /app ./
COPY --from=web /app/apps/web/dist apps/web/dist

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/app/data/selectionqx.sqlite

# Database and uploads.
VOLUME /app/data

WORKDIR /app/apps/server
EXPOSE 3000

# The server applies pending migrations when it starts.
CMD ["bun", "src/index.ts"]
