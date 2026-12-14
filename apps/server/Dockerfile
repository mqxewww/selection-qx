FROM oven/bun:1.4.5-alpine

WORKDIR /app

# Every workspace manifest is needed for the frozen lockfile check.
COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --production --filter @selection-qx/server

COPY apps/server apps/server

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/app/data/selectionqx.sqlite

# Database and uploads.
RUN mkdir /app/data && chown bun:bun /app/data
VOLUME /app/data

USER bun
WORKDIR /app/apps/server
EXPOSE 3000

# The server applies pending migrations when it starts.
CMD ["bun", "run", "start"]
