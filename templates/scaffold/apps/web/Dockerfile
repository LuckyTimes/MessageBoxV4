# Production-like web image: static build served by nginx, /api proxied to the api service.
ARG NODE_IMAGE=node:26-trixie-slim

FROM ${NODE_IMAGE} AS build
ARG PNPM_VERSION=12.16.1
ARG NPM_REGISTRY=https://registry.npmjs.org/
ENV pnpm_config_registry=${NPM_REGISTRY} \
    npm_config_registry=${NPM_REGISTRY} \
    pnpm_config_store_dir=/pnpm/store
RUN --mount=type=cache,target=/root/.npm npm install --global "pnpm@${PNPM_VERSION}"
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --offline --frozen-lockfile --filter "@app/web..."
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN pnpm --filter @app/web run build

FROM nginx:1.30-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
