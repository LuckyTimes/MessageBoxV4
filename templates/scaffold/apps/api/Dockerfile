# Production-like API image (used by `make demo`). Build context: repository root.
ARG NODE_IMAGE=node:26-trixie-slim

FROM ${NODE_IMAGE} AS base
ARG PNPM_VERSION=12.16.1
ARG NPM_REGISTRY=https://registry.npmjs.org/
ENV pnpm_config_registry=${NPM_REGISTRY} \
    npm_config_registry=${NPM_REGISTRY} \
    pnpm_config_store_dir=/pnpm/store
RUN --mount=type=cache,target=/root/.npm npm install --global "pnpm@${PNPM_VERSION}"
WORKDIR /repo

FROM base AS build
# Lockfile first → dependency layer is reused until the lockfile changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --offline --frozen-lockfile --filter "@app/api..."
RUN pnpm --filter @app/contracts run build && pnpm --filter @app/api run build
# Drop devDependencies in place.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --offline --frozen-lockfile --prod --filter "@app/api..."

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=build /repo/packages/contracts/node_modules ./packages/contracts/node_modules
COPY --from=build /repo/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /repo/apps/api/package.json ./apps/api/package.json
COPY --from=build /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /repo/apps/api/dist ./apps/api/dist
USER node
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
