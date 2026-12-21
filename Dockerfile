# syntax=docker/dockerfile:1

FROM node:22-slim AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
COPY docs ./docs
RUN pnpm install --no-frozen-lockfile --ignore-scripts

# ---- static web app ----
FROM base AS web-build
RUN pnpm --filter @tideline/web build

FROM nginx:1.27-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80

# ---- signal bridge ----
FROM base AS bridge
WORKDIR /app/apps/bridge
ENV PORT=8787
EXPOSE 8787
CMD ["pnpm", "start"]
