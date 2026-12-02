# API build tooling uses the MB4-015 admitted pnpm bootstrap.
ARG NODE_IMAGE=docker.io/library/node:26.13.1-trixie-slim@sha256:73c2e404ecdc6a8a8d7febe36ac62fab221fb61627659334a8855a2c198da7a0
FROM ${NODE_IMAGE} AS deps

# Keep in sync with package.json#packageManager (otherwise pnpm re-downloads itself on every run).
ARG PNPM_VERSION=12.16.1
ARG NPM_REGISTRY=https://registry.npmjs.org/

# D09 admits these exact archives and only pnpm's reviewed bootstrap script.
RUN --mount=type=cache,id=messageboxv4-tools-npm,target=/root/.npm \
    mkdir -p /tmp/pnpm-bootstrap \
    && npm pack --fetch-timeout=45000 --fetch-retries=0 --ignore-scripts --registry="${NPM_REGISTRY}" --pack-destination=/tmp/pnpm-bootstrap \
       "pnpm@${PNPM_VERSION}" "@pnpm/exe.linux-x64@${PNPM_VERSION}" \
    && node --input-type=module -e ' \
       import { readFileSync } from "node:fs"; \
       import { createHash } from "node:crypto"; \
       const files = [ \
         ["pnpm", "sha512-CR0d7nknV1Zhsl2rPCrjHK/BxU1rce1qZgDPDByxBDSkR+rhQBXxsj4ua+3u1535SpMuIWTSgyKA3OP7MvZW0Q=="], \
         ["pnpm-exe.linux-x64", "sha512-RK//8ZLcXGW8A2k8bQOXZDBN1Qu92zN4dYnG1bzj1zoQ1fkZ6jNzZ1AvXtsfGVma795CJtvoaF5bLXf4l/FIUw=="] \
       ]; \
       for (const [name, expected] of files) { \
         const bytes = readFileSync("/tmp/pnpm-bootstrap/" + name + "-" + process.env.PNPM_VERSION + ".tgz"); \
         if ("sha512-" + createHash("sha512").update(bytes).digest("base64") !== expected) throw new Error(name + " integrity mismatch"); \
       }' \
    && npm install --fetch-timeout=45000 --fetch-retries=0 --global --ignore-scripts --omit=optional --registry="${NPM_REGISTRY}" \
       "/tmp/pnpm-bootstrap/pnpm-${PNPM_VERSION}.tgz" \
       "/tmp/pnpm-bootstrap/pnpm-exe.linux-x64-${PNPM_VERSION}.tgz" \
    && node /usr/local/lib/node_modules/pnpm/install.js \
    && test "$(node --version)" = v26.13.1 \
    && test "$(pnpm --version)" = "${PNPM_VERSION}" \
    && rm -r /tmp/pnpm-bootstrap


WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN pnpm install --frozen-lockfile --registry="${NPM_REGISTRY}"

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @app/contracts build \
    && pnpm --filter @app/api build \
    && pnpm --filter @app/api deploy --prod --legacy /out

FROM docker.io/library/node:26.13.1-trixie-slim@sha256:73c2e404ecdc6a8a8d7febe36ac62fab221fb61627659334a8855a2c198da7a0 AS runtime
RUN --mount=type=bind,source=docker/install-trixie-security.sh,target=/tmp/install-trixie-security.sh,readonly /bin/sh /tmp/install-trixie-security.sh
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /out/package.json ./package.json
COPY --from=build --chown=node:node /out/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "--input-type=module", "-e", "const response = await fetch('http://127.0.0.1:' + (process.env.PORT || '3000') + '/api/health', { signal: AbortSignal.timeout(2000) }); process.exit(response.ok ? 0 : 1);"]
CMD ["node", "dist/main.js"]
