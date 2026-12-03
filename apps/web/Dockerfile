FROM oven/bun:1.4.5-alpine AS build

WORKDIR /app

COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --filter @selection-qx/web

COPY apps/web apps/web
RUN bun run --cwd apps/web build

FROM nginx:1.30-alpine

# The nginx image substitutes environment variables in templates at startup.
ENV API_UPSTREAM=http://server:3000
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80
