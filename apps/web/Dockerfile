# Tools image: the ONLY place where Node.js and pnpm exist for this project.
# Used by `make` targets (tools service) and as the dev image for api/web services.
ARG NODE_IMAGE=node:26-trixie-slim@sha256:5adad64f9a1fca2d51972caa65983634c8a774eb300d72b20f7f2a0f60368072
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
    && test "$(node --version)" = v26.13.0 \
    && test "$(pnpm --version)" = "${PNPM_VERSION}" \
    && rm -r /tmp/pnpm-bootstrap

# The container runs as the host UID/GID (compose `user:`), which may not exist in /etc/passwd.
# Give it a writable HOME.
RUN mkdir -p /tmp/home && chmod 1777 /tmp/home
ENV HOME=/tmp/home \
    PNPM_HOME=/tmp/home/.pnpm

WORKDIR /workspace

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/web apps/web
COPY docs/integrations/browser-reference.md docs/integrations/server-reference.md docs/integrations/
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN pnpm --filter @app/contracts build && pnpm --filter @app/web build \
    && test -s apps/web/dist/assets/browser-reference-*.md \
    && test -s apps/web/dist/assets/server-reference-*.md

FROM nginx:1.30-alpine@sha256:583b7f2fce1cdb8da5ad5c39ebd3c33b98b87d493190e548bdee1fa8c619c311 AS runtime
COPY apps/web/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off;"]
