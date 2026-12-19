# Single entry point for every command. Everything runs in Docker (rules/docker.md).
SHELL := /bin/sh
.DEFAULT_GOAL := help

export HOST_UID := $(shell id -u)
export HOST_GID := $(shell id -g)

COMPOSE       := docker compose --project-name messageboxv4 -f compose.yaml
COMPOSE_DEMO  := $(COMPOSE) -f compose.demo.yaml
TOOLS_COMPOSE := $(COMPOSE) --env-file /dev/null
CACHE         := docker compose -f infra/cache/compose.yaml
RUN           := $(TOOLS_COMPOSE) run --rm --no-deps tools

s    ?=
F    ?=
name ?= change

.PHONY: help env cache-up cache-down cache-status tools-build tools-verify app-inputs install mb4-lock-verify check typecheck lint lint-fix \
        format format-check test build up down restart logs ps sh db-generate db-migrate \
        tunnel tunnel-protected tunnel-down demo demo-down clean

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-17s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example if missing
	@test -f .env || cp .env.example .env

# ---------- machine-wide caches (once per machine) ----------
cache-up: ## Start shared npm (Verdaccio) + Docker Hub mirror caches
	$(CACHE) up -d --wait

cache-down: ## Stop shared caches (data is kept)
	$(CACHE) down

cache-status: ## Show cache containers
	$(CACHE) ps

# ---------- tooling ----------
tools-build: ## Build the pinned tools image (Node + pnpm), without .env
	$(TOOLS_COMPOSE) build tools

tools-verify: ## Verify tools versions, user, workdir and writable home
	$(RUN) /bin/sh -ec 'test "$$(node --version)" = v26.13.0; test "$$(pnpm --version)" = 12.16.1; test "$$(id -u)" = "$(HOST_UID)"; test "$$(id -g)" = "$(HOST_GID)"; test "$$(pwd)" = /workspace; test -w "$$HOME"; test -w /workspace; node --version; pnpm --version; id; pwd'

app-inputs:
	@for file in apps/api/src/main.ts apps/web/src/main.tsx packages/contracts/src/index.ts; do \
	  test -f "$$file" || { printf 'Missing application input: %s\n' "$$file" >&2; exit 1; }; \
	done

install: ## pnpm install inside the tools container
	$(RUN) pnpm install

mb4-lock-verify: ## Verify the workspace lock with a frozen install
	$(RUN) pnpm install --frozen-lockfile

# Require a current workspace install (make mb4-lock-verify) before verification.
check: override RUN := $(RUN) env pnpm_config_verify_deps_before_run=error npm_config_verify_deps_before_run=error
check: app-inputs mb4-migration-typecheck ## Typecheck + lint (default done-gate)
	$(RUN) pnpm run check

typecheck: app-inputs mb4-migration-typecheck ## Typecheck all packages
	$(RUN) pnpm run typecheck

lint: ## ESLint (cached)
	$(RUN) pnpm run lint

lint-fix: ## ESLint with --fix
	$(RUN) pnpm run lint:fix

format: ## Prettier write
	$(RUN) pnpm run format

format-check: ## Prettier check
	$(RUN) pnpm run format:check

export F TASK_ID RUN_ID SEED

test: ## Run one exact spec with a unique run ID and fixture seed
	$(TOOLS_COMPOSE) run --rm --no-deps -e F -e TASK_ID -e RUN_ID -e SEED tools /bin/sh docker/verification/messagebox-runners.sh unit

build: app-inputs ## Build all packages
	$(RUN) pnpm run build

sh: ## Shell inside the tools container
	$(RUN) /bin/sh

.PHONY: mb4-migration-typecheck mb4-restore-rehearsal mb4-import-dry-run
mb4-import-dry-run: ## Plan a sealed synthetic B import without target writes
	@$(MAKE) --no-print-directory -f migration/messagebox-v3/mb4-122/import.mk SHELL=/bin/sh dry-run

mb4-migration-typecheck: ## Typecheck the offline migration tooling
	$(RUN) pnpm exec tsc --noEmit -p migration/messagebox-v3/tsconfig.json

mb4-restore-rehearsal: ## Run the isolated synthetic restore with a fresh RUN_ID
	cd .. && exec env -i PATH=/usr/bin:/bin /bin/sh \
	  prog/docker/verification/restore-rehearsal/restore-profile.sh synthetic "$${RUN_ID:-}"

# ---------- local stack ----------
up: env ## Start db + api + web (dev, watch mode)
	$(COMPOSE) up -d --wait db api web

down: ## Stop the stack
	$(COMPOSE) --profile tunnel down

restart: ## Restart a service: make restart s=api
	$(COMPOSE) restart $(s)

logs: ## Follow logs: make logs s=api
	$(COMPOSE) logs -f --tail=100 $(s)

ps: ## Show stack status
	$(COMPOSE) ps

# ---------- database ----------
db-generate: ## Generate a migration from schema changes: make db-generate name=add_notes
	$(RUN) pnpm --filter @app/api exec drizzle-kit generate --name $(name)

db-migrate: ## Apply migrations
	$(COMPOSE) up -d --wait db
	$(COMPOSE) run --rm --no-deps tools pnpm --filter @app/api exec drizzle-kit migrate

# ---------- demo ----------
# Waits until cloudflared prints the trycloudflare.com URL. $(1) = service name.
define print_tunnel_url
i=0; while [ $$i -lt 40 ]; do \
  url=$$($(COMPOSE) logs $(1) 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n1); \
  if [ -n "$$url" ]; then echo "Public URL: $$url"; exit 0; fi; i=$$((i + 1)); sleep 1; \
done; echo "URL not found yet: make logs s=$(1)"; exit 1
endef

tunnel: ## Public demo URL via Cloudflare quick tunnel (dev stack)
	$(COMPOSE) --profile tunnel up -d tunnel
	@$(call print_tunnel_url,tunnel)

tunnel-protected: ## Blocked until protected tunnel support is verified (MB4-084)
	@printf '%s\n' 'Protected tunnel is disabled: e-mail access protection has not been verified (MB4-084).' >&2
	@exit 1

tunnel-down: ## Stop tunnels
	$(COMPOSE) --profile tunnel rm -sf tunnel

demo: env db-migrate ## Production-like images (api + nginx web) + tunnel
	$(COMPOSE_DEMO) up -d --build --wait db api web
	TUNNEL_TARGET=http://web:8080 $(COMPOSE_DEMO) --profile tunnel up -d tunnel
	@$(call print_tunnel_url,tunnel)

demo-down: ## Stop demo stack
	$(COMPOSE_DEMO) --profile tunnel down

clean: ## Remove build outputs and node_modules (inside container)
	$(RUN) sh -c 'rm -rf node_modules apps/*/node_modules packages/*/node_modules apps/*/dist packages/*/dist .cache'

.PHONY: mb4-api-check mb4-api-build mb4-api-format
mb4-api-check:
	$(RUN) pnpm --filter @app/api --fail-if-no-match run typecheck
	$(RUN) pnpm exec tsc --noEmit -p apps/api/tsconfig.test.json
	$(RUN) pnpm exec eslint apps/api
mb4-api-build:
	$(RUN) pnpm --filter @app/api --fail-if-no-match run build
mb4-api-format:
	$(RUN) pnpm exec prettier --write apps/api/src apps/api/tsconfig.json

.PHONY: mb4-web-check mb4-web-build mb4-web-format
mb4-web-check:
	$(RUN) pnpm --filter @app/web --fail-if-no-match run typecheck
	$(RUN) pnpm exec eslint apps/web
mb4-web-build:
	$(RUN) pnpm --filter @app/web --fail-if-no-match run build
mb4-web-format:
	$(RUN) pnpm exec prettier --write apps/web/src apps/web/tsconfig.json

.PHONY: mb4-contracts-check mb4-contracts-build mb4-contracts-format
mb4-contracts-check:
	$(RUN) pnpm --filter @app/contracts --fail-if-no-match run typecheck
	$(RUN) pnpm exec tsc --noEmit -p packages/contracts/tsconfig.test.json
	$(RUN) pnpm exec eslint packages/contracts
mb4-contracts-build:
	$(RUN) pnpm --filter @app/contracts --fail-if-no-match run build
mb4-contracts-format:
	$(RUN) pnpm exec prettier --write packages/contracts/src packages/contracts/tsconfig.json

.PHONY: mb4-file-format mb4-file-lint mb4-api-image
mb4-file-format:
	$(TOOLS_COMPOSE) run --rm --no-deps -e F tools /bin/sh -ec 'test -n "$$F"; test -f "$$F"; pnpm exec prettier --write -- "$$F"'
mb4-file-lint:
	$(TOOLS_COMPOSE) run --rm --no-deps -e F tools /bin/sh -ec 'test -n "$$F"; test -f "$$F"; pnpm exec eslint -- "$$F"'
mb4-api-image:
	docker build --network=host --platform=linux/amd64 -f apps/api/Dockerfile -t messageboxv4-api:verification .

.PHONY: mb4-web-image
mb4-web-image:
	docker build --network=host --platform=linux/amd64 -f apps/web/Dockerfile -t messageboxv4-web:verification .

BROWSER_COMPOSE := $(TOOLS_COMPOSE) -f docker/verification/compose.browser.yaml --profile verification
export MB4_RUN_DIR
.PHONY: mb4-browser-build mb4-browser-image-verify
mb4-browser-build:
	docker build --network=host --platform=linux/amd64 -f docker/verification/browser.Dockerfile -t messageboxv4-browser:pw1.64.1-node26.13.0 .
mb4-browser-image-verify:
	$(BROWSER_COMPOSE) run --rm --no-deps -e DEBUG=pw:browser browser image-probe

.PHONY: mb4-api-http-smoke
mb4-api-http-smoke:
	$(TOOLS_COMPOSE) run --rm --no-deps -e RUN_ID tools /bin/sh docker/verification/messagebox-runners.sh http-smoke

export MB4_DB_RUN_ID
.PHONY: mb4-db-fixture-up mb4-db-fixture-bootstrap
mb4-db-fixture-up:
	docker compose --env-file /dev/null -f docker/verification/compose.database.yaml up -d --wait database
mb4-db-fixture-bootstrap:
	$(TOOLS_COMPOSE) run --rm --no-deps -e DATABASE_BOOTSTRAP_URL=postgres://mb4_fixture_admin:mb4_fixture_admin_only@127.0.0.1:15433/mb4_synthetic_verify -e MB4_RUNTIME_PASSWORD=mb4_fixture_runtime_only -e MB4_MIGRATION_PASSWORD=mb4_fixture_migrator_only tools node scripts/database/bootstrap-roles.mjs

export MB4_API_IMAGE MB4_WEB_IMAGE
.PHONY: mb4-browser-run-dir mb4-browser-prepare mb4-browser-test
mb4-browser-run-dir:
	@printf '%s' "$$MB4_RUN_DIR" | grep -Eq '^\.cache/messagebox-v4/MB4-[0-9]{3}/[a-zA-Z0-9_-]+$$'
	@test "$$(realpath -m "$$MB4_RUN_DIR")" = "$$(pwd)/$$MB4_RUN_DIR"
	@test ! -e "$$MB4_RUN_DIR"
	@mkdir -p "$$MB4_RUN_DIR/tmp" "$$MB4_RUN_DIR/home" "$$MB4_RUN_DIR/cache" "$$MB4_RUN_DIR/config" "$$MB4_RUN_DIR/runtime"
mb4-browser-prepare:
	@printf '%s' "$$MB4_API_IMAGE" | grep -Eq '^sha256:[a-f0-9]{64}$$'
	@printf '%s' "$$MB4_WEB_IMAGE" | grep -Eq '^sha256:[a-f0-9]{64}$$'
	@test "$$(realpath "$$MB4_RUN_DIR")" = "$$(pwd)/$$MB4_RUN_DIR"
	$(BROWSER_COMPOSE) up -d --wait --no-deps --no-build fixture-api
	$(BROWSER_COMPOSE) up -d --wait --force-recreate --no-deps --no-build fixture-web
	@printf '{"synthetic":true,"origin":"http://web:8080","apiImage":"%s","webImage":"%s"}\n' "$$MB4_API_IMAGE" "$$MB4_WEB_IMAGE" > "$$MB4_RUN_DIR/fixture-manifest.json"
mb4-browser-test:
	$(BROWSER_COMPOSE) run --rm --no-deps -e F browser browser


.PHONY: mb4-dialog-ingress-b
mb4-dialog-ingress-b: ## Verify the isolated synthetic dialog ingress profile and rollback
	@exec env -i PATH=/usr/bin:/bin /bin/sh docker/verification/dialog-ingress-b/run.sh "$$F"

.PHONY: mb4-api-image-verify
mb4-api-image-verify:
	@printf '%s' "$$MB4_API_IMAGE" | grep -Eq '^sha256:[a-f0-9]{64}$$'
	docker run --rm --network none --entrypoint node "$$MB4_API_IMAGE" --input-type=module -e 'import {existsSync} from "node:fs"; import {createRequire} from "node:module"; const r=createRequire("/app/package.json"); if(process.getuid()===0||process.cwd()!=="/app"||existsSync("/app/src")||!existsSync("/app/dist/main.js"))throw new Error("Invalid runtime layout"); for(const p of ["typescript","vitest","@nestjs/cli"]){let found=false;try{r.resolve(p);found=true;}catch(e){if(e.code!=="MODULE_NOT_FOUND")throw e;}if(found)throw new Error("Dev dependency in runtime: "+p);} await import("@app/contracts"); process.stdout.write(JSON.stringify({status:"PASS",uid:process.getuid(),node:process.version,cwd:process.cwd(),contracts:true})+"\n");'

.PHONY: mb4-browser-dev-prepare
mb4-browser-dev-prepare:
	@test "$$(realpath "$$MB4_RUN_DIR")" = "$$(pwd)/$$MB4_RUN_DIR"
	@mkdir -p .cache/messagebox-v4/MB4-021/dev-home
	$(BROWSER_COMPOSE) up -d --no-deps --no-build fixture-web-dev
	@printf '{"synthetic":true,"origin":"http://web-dev:5173","apiImage":"%s","webImage":"sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53"}\n' "$$MB4_API_IMAGE" > "$$MB4_RUN_DIR/fixture-manifest.json"

.PHONY: mb4-gateway-http-smoke
mb4-gateway-http-smoke:
	docker run --rm --network messageboxv4-verification-browser --user "$(HOST_UID):$(HOST_GID)" --entrypoint node sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53 --input-type=module -e 'const cases=[["/messages/synthetic-dialog",200,"text/html"],["/assets/absent-messagebox.js",404,null],["/api/unknown-synthetic-route",404,"application/json"],["/api/health",200,"application/json"],["/api/health/ready",503,"application/json"]];const results=[];for(const [path,status,mime] of cases){const response=await fetch("http://web:8080"+path);if(response.status!==status||(mime&&!response.headers.get("content-type")?.includes(mime)))throw new Error("Gateway mismatch "+path);results.push({path,status:response.status,type:response.headers.get("content-type")});}process.stdout.write(JSON.stringify({status:"PASS",checks:results})+"\n");'

.PHONY: mb4-harness-selfcheck
mb4-harness-selfcheck:
	$(RUN) /bin/sh docker/verification/messagebox-runners.sh selfcheck

.PHONY: mb4-api-http-db-smoke
mb4-api-http-db-smoke:
	$(TOOLS_COMPOSE) run --rm --no-deps -e RUN_ID tools /bin/sh docker/verification/messagebox-runners.sh http-db-smoke

.PHONY: mb4-browser-security-inspect
mb4-browser-security-inspect:
	$(BROWSER_COMPOSE) run --rm --no-deps --entrypoint /bin/sh browser -ec 'id; ls -l /ms-playwright/chromium-1248/chrome-linux64/*sandbox*; cat /proc/self/attr/current; grep -E "NoNewPrivs|Seccomp|CapEff" /proc/self/status; cat /proc/sys/kernel/unprivileged_userns_clone /proc/sys/kernel/apparmor_restrict_unprivileged_userns'

.PHONY: mb4-process-selfcheck
mb4-process-selfcheck:
	docker run --rm --init --network none --user "$(HOST_UID):$(HOST_GID)" --cap-drop ALL --security-opt no-new-privileges --workdir /workspace -v "$(CURDIR):/workspace" -e RUN_ID --entrypoint /bin/sh messageboxv4-tools:local docker/verification/messagebox-runners.sh process-selfcheck

.PHONY: mb4-php-oracle
mb4-php-oracle:
	$(TOOLS_COMPOSE) run --rm --no-deps -e RUN_ID tools node docker/verification/messagebox-php-oracle.mjs prepare
	@set -eu; command -v timeout >/dev/null; \
	name="mb4-021-php-$$RUN_ID"; out=".cache/messagebox-v4/MB4-021/$$RUN_ID"; \
	if docker container inspect "$$name" >/dev/null 2>&1; then exit 1; fi; \
	trap 'docker rm -f "$$name" >/dev/null 2>&1 || :' EXIT HUP INT TERM; \
	set +e; \
	(ulimit -f 2048; timeout -k 2s 30s docker run --rm --init --pull never --name "$$name" --platform linux/amd64 --network none --read-only --user "$(HOST_UID):$(HOST_GID)" --cap-drop ALL --security-opt no-new-privileges \
	  --mount "type=bind,src=$(CURDIR)/.cache/messagebox-v4/MB4-025/email-oracle/oracle.php,dst=/input/oracle.php,readonly" \
	  --mount "type=bind,src=$(CURDIR)/.cache/messagebox-v4/MB4-025/email-oracle/cases.json,dst=/input/cases.json,readonly" \
	  --entrypoint php docker.io/library/php@sha256:d3a60f0f036cc0a408f0a5c63f58bf68557180a8fb5d2d8049d222139054d810 /input/oracle.php) > "$$out/stdout.json" 2> "$$out/stderr.log"; \
	code=$$?; printf '%s\n' "$$code" > "$$out/exit-code.txt"
	$(TOOLS_COMPOSE) run --rm --no-deps -e RUN_ID tools node docker/verification/messagebox-php-oracle.mjs finalize

# MB4-102 finite Telegram native fixture targets.
MB4_TG_BASE := python:3.12.12-slim-bookworm@sha256:593bd06efe90efa80dc4eee3948be7c0fde4134606dd40d8dd8dbcade98e669c
MB4_TG_INSPECT := docker inspect --format '[{"Id":{{json .Id}},"Image":{{json .Image}},"State":{{json .State}},"Config":{"User":{{json .Config.User}},"WorkingDir":{{json .Config.WorkingDir}},"Labels":{{json .Config.Labels}}},"HostConfig":{"NetworkMode":{{json .HostConfig.NetworkMode}},"ReadonlyRootfs":{{json .HostConfig.ReadonlyRootfs}},"Privileged":{{json .HostConfig.Privileged}},"CapAdd":{{json .HostConfig.CapAdd}},"CapDrop":{{json .HostConfig.CapDrop}},"SecurityOpt":{{json .HostConfig.SecurityOpt}}},"Mounts":{{json .Mounts}}}]'
MB4_TG_CACHE := .cache/messagebox-v4/MB4-102/ssh-resume-20261111/derived-fixtures/telegram
MB4_TG_META := docker run --rm --pull=never --platform=linux/amd64 --network none --read-only --cap-drop ALL --security-opt no-new-privileges=true --user "$(HOST_UID):$(HOST_GID)" --tmpfs /tmp:rw,noexec,nosuid,size=64m -e RUN_ID --mount "type=bind,src=$(CURDIR)/.cache/messagebox-v4/MB4-102/completion-20261111,dst=/workspace/.cache/messagebox-v4/MB4-102/completion-20261111,readonly" --mount "type=bind,src=$(CURDIR)/$(MB4_TG_CACHE),dst=/workspace/$(MB4_TG_CACHE)" --workdir /workspace --entrypoint python $(MB4_TG_BASE) -I $(MB4_TG_CACHE)/prepare-context.py

.PHONY: mb4-native-telegram-context mb4-native-telegram-acquire mb4-native-telegram-build mb4-native-telegram-probe
mb4-native-telegram-context:
	$(MB4_TG_META) source

mb4-native-telegram-acquire:
	/bin/sh $(MB4_TG_CACHE)/run-acquire.sh

mb4-native-telegram-build:
	$(MB4_TG_META) complete
	docker build --network=none --platform=linux/amd64 --pull=false -f docker/providers/telegram-fixture.Dockerfile --iidfile "$(MB4_TG_CACHE)/image.id" -t messageboxv4-telegram-fixture:cp312-20261111 "$(MB4_TG_CACHE)/context"
	docker image inspect "$$(cat "$(MB4_TG_CACHE)/image.id")" > "$(MB4_TG_CACHE)/image-inspect.json"

mb4-native-telegram-probe:
	@set -eu; \
	case "$${RUN_ID:-}" in ""|*[!A-Za-z0-9_-]*) printf 'Invalid RUN_ID\n' >&2; exit 2;; esac; \
	test "$${#RUN_ID}" -le 64; \
	run="$(MB4_TG_CACHE)/runs/$$RUN_ID"; mkdir -p "$(MB4_TG_CACHE)/runs"; mkdir -m 755 "$$run"; \
	image="$$(cat "$(MB4_TG_CACHE)/image.id")"; \
	printf '%s' "$$image" | grep -Eq '^sha256:[0-9a-f]{64}$$'; \
	cid="$$(docker create --pull=never --platform=linux/amd64 --init --network none --read-only --user 10001:10001 --cap-drop ALL --security-opt no-new-privileges=true --pids-limit 128 --memory 1g --cpus 2 --label messagebox.task=MB4-102 --label "messagebox.run=$$RUN_ID" --mount "type=bind,src=$(CURDIR)/$$run,dst=/run/fixture,readonly" --tmpfs /scratch:rw,noexec,nosuid,size=256m,uid=10001,gid=10001,mode=0700 --env HTTP_PROXY= --env HTTPS_PROXY= --env ALL_PROXY= --env http_proxy= --env https_proxy= --env all_proxy= --env HOME=/scratch --env TMPDIR=/scratch --env CONNECTOR_TUNNEL_STATUS_FILE=/fixture/deny-status.json --workdir /fixture "$$image" probe)"; \
	trap 'docker rm -f "$$cid" > "$$run/cleanup.log"' 0; \
	printf '%s\n' "$$cid" > "$$run/container.id"; \
	$(MB4_TG_INSPECT) "$$cid" > "$$run/docker-inspect.json"; \
	$(MB4_TG_META) attest; \
	set +e; timeout --signal=TERM --kill-after=5s 650s docker start --attach "$$cid" > "$$run/stdout.log" 2> "$$run/stderr.log"; attached=$$?; set -e; \
	printf '%s\n' "$$attached" > "$$run/attach.exit"; \
	if test "$$(docker inspect --format '{{.State.Running}}' "$$cid")" = true; then docker stop --time 5 "$$cid" > "$$run/stop.log"; fi; $(MB4_TG_INSPECT) "$$cid" > "$$run/docker-inspect-final.json"; \
	code="$$(docker inspect --format '{{.State.ExitCode}}' "$$cid")"; \
	printf '%s\n' "$$code" > "$$run/container.exit"; \
	test "$$attached" -eq 0; test "$$code" -eq 0
include docker/verification/messagebox-native.mk

.PHONY: mb4-call-format mb4-call-check
mb4-call-format:
	$(RUN) pnpm exec prettier --write apps/api/src/modules/calls packages/contracts/src/messagebox/call-control.ts apps/api/test/integration/call-control.spec.ts apps/api/test/integration/call-control-races.spec.ts apps/api/test/fixtures/call-control-http.ts apps/api/vitest.config.ts
mb4-call-check:
	$(RUN) pnpm --filter @app/api run build
	$(RUN) pnpm --filter @app/contracts run build
	$(RUN) pnpm --filter @app/api run typecheck
	$(RUN) pnpm exec eslint apps/api/src/modules/calls packages/contracts/src/messagebox/call-control.ts apps/api/test/integration/call-control.spec.ts apps/api/test/integration/call-control-races.spec.ts apps/api/test/fixtures/call-control-http.ts apps/api/vitest.config.ts

.PHONY: mb4-call-db-generate mb4-call-db-migrate
mb4-call-db-generate:
	$(TOOLS_COMPOSE) run --rm --no-deps -e DATABASE_MIGRATION_URL=postgres://mb4_migrator:mb4_fixture_migrator_only@127.0.0.1:15433/mb4_synthetic_verify tools node scripts/database/generate.mjs
mb4-call-db-migrate:
	$(TOOLS_COMPOSE) run --rm --no-deps -e DATABASE_MIGRATION_URL=postgres://mb4_migrator:mb4_fixture_migrator_only@127.0.0.1:15433/mb4_synthetic_verify tools node scripts/database/migrate.mjs

.PHONY: mb4-call-diagnose
mb4-call-diagnose:
	$(RUN) pnpm exec vitest run apps/api/test/integration/call-control.spec.ts --project api --maxWorkers=1 --passWithNoTests=false --allowOnly=false --reporter verbose

.PHONY: mb4-call-route-smoke
mb4-call-route-smoke:
	$(RUN) node .cache/messagebox-v4/mb4-063/compiled-route-smoke.mjs

.PHONY: mb4-integration-admin-check
mb4-integration-admin-check:
	$(RUN) pnpm --filter @app/contracts --fail-if-no-match run typecheck
	$(RUN) pnpm --filter @app/api --fail-if-no-match run typecheck
	$(RUN) pnpm exec eslint apps/api/test/integration/integration-admin.spec.ts packages/contracts/src/messagebox/integration-admin.ts apps/api/src/modules/integrations/domain/integration-admin.ts apps/api/src/modules/integrations/application/integration-admin.ts apps/api/src/modules/integrations/application/integration-admin.port.ts apps/api/src/modules/integrations/infrastructure/integration-admin-adapter.ts apps/api/src/modules/integrations/infrastructure/persistence/integration-admin.table.ts apps/api/src/modules/integrations/integrations.module.ts apps/api/src/modules/integrations/index.ts apps/api/src/modules/administration/application/integration-admin.ts apps/api/src/modules/administration/presentation/integration-admin.controller.ts apps/api/src/modules/administration/administration.module.ts apps/api/src/app.module.ts

.PHONY: mb4-cabinet-sso-format mb4-cabinet-sso-check
mb4-cabinet-sso-format:
	$(RUN) pnpm exec prettier --write apps/api/test/integration/cabinet-sso.spec.ts packages/contracts/src/messagebox/cabinet-sso.ts packages/contracts/src/index.ts apps/api/src/modules/integrations/domain/cabinet-sso.ts apps/api/src/modules/integrations/application/cabinet-local-authority.ts apps/api/src/modules/integrations/application/cabinet-sso.port.ts apps/api/src/modules/integrations/application/cabinet-sso.ts apps/api/src/modules/integrations/infrastructure/cabinet-assertion-verifier.ts apps/api/src/modules/integrations/infrastructure/cabinet-bootstrap-reader.ts apps/api/src/modules/integrations/infrastructure/cabinet-sso-adapter.ts apps/api/src/modules/integrations/infrastructure/persistence/cabinet-sso.table.ts apps/api/src/modules/integrations/infrastructure/persistence/integration-admin.table.ts apps/api/src/modules/integrations/integrations.module.ts apps/api/src/modules/integrations/index.ts apps/api/src/platform/database/database.module.ts apps/api/src/platform/database/tenant-admission.ts apps/api/src/modules/access/application/access-context.ts apps/api/src/modules/access/application/access-authentication.ts apps/api/src/modules/access/access.module.ts apps/api/src/app.module.ts apps/api/src/modules/integration-entrypoints/index.ts apps/api/src/modules/integration-entrypoints/integration-entrypoints.module.ts apps/api/src/modules/integration-entrypoints/application/cabinet-authority.ts apps/api/src/modules/integration-entrypoints/application/cabinet-sso.use-case.ts apps/api/src/modules/integration-entrypoints/application/cabinet-revocation.ts apps/api/src/modules/integration-entrypoints/application/cabinet-browser-policy.ts apps/api/src/modules/integration-entrypoints/presentation/cabinet-sso-privacy.ts apps/api/src/modules/integration-entrypoints/presentation/cabinet-sso.controller.ts
mb4-cabinet-sso-check:
	$(RUN) pnpm --filter @app/contracts --fail-if-no-match run typecheck
	$(RUN) pnpm --filter @app/api --fail-if-no-match run typecheck
	$(RUN) pnpm exec eslint apps/api/test/integration/cabinet-sso.spec.ts packages/contracts/src/messagebox/cabinet-sso.ts packages/contracts/src/index.ts apps/api/src/modules/integrations/domain/cabinet-sso.ts apps/api/src/modules/integrations/application/cabinet-local-authority.ts apps/api/src/modules/integrations/application/cabinet-sso.port.ts apps/api/src/modules/integrations/application/cabinet-sso.ts apps/api/src/modules/integrations/infrastructure/cabinet-assertion-verifier.ts apps/api/src/modules/integrations/infrastructure/cabinet-bootstrap-reader.ts apps/api/src/modules/integrations/infrastructure/cabinet-sso-adapter.ts apps/api/src/modules/integrations/infrastructure/persistence/cabinet-sso.table.ts apps/api/src/modules/integrations/infrastructure/persistence/integration-admin.table.ts apps/api/src/modules/integrations/integrations.module.ts apps/api/src/modules/integrations/index.ts apps/api/src/platform/database/database.module.ts apps/api/src/platform/database/tenant-admission.ts apps/api/src/modules/access/application/access-context.ts apps/api/src/modules/access/application/access-authentication.ts apps/api/src/modules/access/access.module.ts apps/api/src/app.module.ts apps/api/src/modules/integration-entrypoints/index.ts apps/api/src/modules/integration-entrypoints/integration-entrypoints.module.ts apps/api/src/modules/integration-entrypoints/application/cabinet-authority.ts apps/api/src/modules/integration-entrypoints/application/cabinet-sso.use-case.ts apps/api/src/modules/integration-entrypoints/application/cabinet-revocation.ts apps/api/src/modules/integration-entrypoints/application/cabinet-browser-policy.ts apps/api/src/modules/integration-entrypoints/presentation/cabinet-sso-privacy.ts apps/api/src/modules/integration-entrypoints/presentation/cabinet-sso.controller.ts

.PHONY: mb4-cabinet-sso-db-generate mb4-cabinet-sso-db-migrate mb4-cabinet-sso-runtime
mb4-cabinet-sso-db-generate:
	$(TOOLS_COMPOSE) run --rm --no-deps tools node scripts/database/generate.mjs
mb4-cabinet-sso-db-migrate:
	$(TOOLS_COMPOSE) run --rm --no-deps -e DATABASE_MIGRATION_URL=postgres://mb4_migrator:mb4_fixture_migrator_only@127.0.0.1:15433/mb4_synthetic_verify tools node scripts/database/migrate.mjs
mb4-cabinet-sso-runtime:
	$(RUN) node .cache/messagebox-v4/mb4-082/continuation-owner-extra/http-db.mjs

.PHONY: mb4-cabinet-sso-cleanup008
mb4-cabinet-sso-cleanup008:
	$(RUN) node .cache/messagebox-v4/mb4-082/continuation-owner-extra/cleanup-login008.mjs

# MB4-083 own scoped checks and synthetic runtime.
.PHONY: mb4-dialog-check mb4-dialog-format mb4-dialog-build mb4-dialog-http
mb4-dialog-format:
	$(RUN) pnpm exec prettier --write $(MB4_DIALOG_FILES)
mb4-dialog-check:
	$(RUN) pnpm --filter @app/contracts build
	$(RUN) pnpm --filter @app/api typecheck
	$(RUN) pnpm exec eslint $(MB4_DIALOG_FILES)
mb4-dialog-build:
	$(RUN) pnpm --filter @app/contracts build
	$(RUN) pnpm --filter @app/api build
mb4-dialog-http:
	$(RUN) node .cache/messagebox-v4/mb4-083/http-db.mjs

MB4_DIALOG_FILES := apps/api/src/modules/integration-entrypoints/presentation/dialog-credential-boundary.ts apps/api/src/modules/messaging/domain/contact-json.decoder.ts apps/api/src/modules/messaging/presentation/contact-body-parser.ts apps/api/src/modules/messaging/index.ts apps/api/test/integration/dialog-embed-api.spec.ts apps/api/src/modules/integration-entrypoints/application/dialog-transfer.ts apps/api/src/modules/messaging/application/session-state.facade.ts apps/api/src/modules/messaging/infrastructure/persistence/session-state.query.ts apps/api/src/modules/messaging/application/dialog-transfer.ts apps/api/src/modules/messaging/application/dialog-transfer-use-cases.ts apps/api/src/modules/messaging/application/dialog-transfer-operation.ts apps/api/src/modules/messaging/application/get-transfer-state.ts apps/api/src/modules/integration-entrypoints/application/dialog-binding.ts packages/contracts/src/messagebox/dialog-embed-api.ts packages/contracts/src/index.ts apps/api/src/modules/integrations/application/dialog-embed-api.port.ts apps/api/src/modules/integrations/application/dialog-embed-api.ts apps/api/src/modules/integrations/domain/dialog-embed-api.ts apps/api/src/modules/integrations/infrastructure/dialog-embed-api-adapter.ts apps/api/src/modules/integrations/infrastructure/dialog-assertion-verifier.ts apps/api/src/modules/integrations/infrastructure/persistence/dialog-embed-api.table.ts apps/api/src/modules/integrations/integrations.module.ts apps/api/src/modules/integrations/index.ts apps/api/src/modules/access/application/access-authentication.ts apps/api/src/modules/integration-entrypoints/application/dialog-embed-api.ts apps/api/src/modules/integration-entrypoints/application/dialog-scope.ts apps/api/src/modules/integration-entrypoints/application/cabinet-authority.ts apps/api/src/modules/integration-entrypoints/application/cabinet-revocation.ts apps/api/src/modules/integration-entrypoints/presentation/dialog-embed-api.controller.ts apps/api/src/modules/integration-entrypoints/integration-entrypoints.module.ts

.PHONY: mb4-dialog-generate mb4-dialog-migrate
mb4-dialog-generate:
	$(TOOLS_COMPOSE) run --rm --no-deps -e DATABASE_MIGRATION_URL=postgres://mb4_migrator:mb4_fixture_migrator_only@127.0.0.1:15433/mb4_synthetic_verify tools node scripts/database/generate.mjs
mb4-dialog-migrate:
	$(TOOLS_COMPOSE) run --rm --no-deps -e DATABASE_MIGRATION_URL=postgres://mb4_migrator:mb4_fixture_migrator_only@127.0.0.1:15433/mb4_synthetic_verify tools node scripts/database/migrate.mjs

.PHONY: mb4-dialog-route-audit mb4-dialog-metadata
mb4-dialog-route-audit:
	$(RUN) node .cache/messagebox-v4/mb4-083/route-audit.mjs
mb4-dialog-metadata:
	$(RUN) node .cache/messagebox-v4/mb4-083/metadata.mjs
# Offline provider bundles have one SHA-256 manifest per runtime. Base layouts contain
# the selected linux/amd64 OCI children admitted by D09.
MB4_PROVIDER_INPUTS ?= $(CURDIR)/.cache/messagebox-v4/MB4-102/inputs
mb4-provider-build-max: MB4_PROVIDER_OUTPUT ?= $(CURDIR)/.cache/messagebox-v4/MB4-133/build
MB4_WHATSAPP_BUNDLE := $(CURDIR)/.cache/messagebox-v4/MB4-135/whatsapp-v3-01
mb4-provider-build-whatsapp: MB4_PROVIDER_OUTPUT ?= $(MB4_WHATSAPP_BUNDLE)/build
mb4-provider-build-whatsapp mb4-whatsapp-community-verify: MB4_PROVIDER_INPUTS = $(MB4_WHATSAPP_BUNDLE)/inputs
mb4-provider-build-whatsapp: MB4_GO_LAYOUT = $(MB4_WHATSAPP_BUNDLE)/../native-recovery-01/input/golang-layout
MB4_PROVIDER_OUTPUT ?= $(CURDIR)/.cache/messagebox-v4/MB4-102/build
MB4_PYTHON_LAYOUT ?= $(CURDIR)/.cache/messagebox-v4/MB4-102/max-runtime-package-stage-a-20261128/evidence/base-layout
MB4_GO_LAYOUT ?= $(CURDIR)/.cache/messagebox-v4/MB4-102/whatsapp-runtime-package-stage-a-20261128/evidence/base-layout
MB4_PYTHON_CHILD := sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301
MB4_GO_CHILD := sha256:0d327c83532d3cdeeeebab56ce85962bf09cb89545355b10207c7771b0c3713f
MB4_PROVIDER_PIN_telegram := 43f76772a53e74c57469b2a743d879654bcfd19b5204e63cdce78ab1722d6ef4
MB4_PROVIDER_PIN_max := 89696ae4088dc837238c0ca3755fe2d51efb3c8cfc745397fc60df827b0c90e1
MB4_PROVIDER_PIN_whatsapp := af1101cfa5c21e9bfbc7b8e6782ca08e5e3cbda821be3d7b604779a637bbb2e9
MB4_PROVIDER_NAME_max := mb4-133-max:calls
MB4_PROVIDER_NAME_whatsapp := mb4-135-whatsapp:rich-content
MB4_PROVIDER_BUILDS := mb4-provider-build-telegram mb4-provider-build-max mb4-provider-build-whatsapp

.PHONY: $(MB4_PROVIDER_BUILDS)
$(MB4_PROVIDER_BUILDS): mb4-provider-build-%:
	@set -eu; cd "$(MB4_PROVIDER_INPUTS)/$*"; \
	  printf '%s  INPUTS.sha256\n' "$(MB4_PROVIDER_PIN_$*)" | sha256sum -c --strict; \
	  test -z "$$(find . ! -type d ! -type f -print)"; \
	  test "$$(find . -type f | wc -l)" -eq "$$(($$(wc -l < INPUTS.sha256) + 1))"; \
	  sha256sum -c --strict --quiet INPUTS.sha256
	@mkdir -p "$(MB4_PROVIDER_OUTPUT)"
	docker buildx build --platform linux/amd64 --network none --pull=false --progress=plain \
	  --provenance=false --sbom=false --build-arg SOURCE_DATE_EPOCH=0 \
	  --build-context "docker.io/library/python:3.12.12-slim-bookworm@$(MB4_PYTHON_CHILD)=oci-layout://$(MB4_PYTHON_LAYOUT)@$(MB4_PYTHON_CHILD)" \
	  --build-context "docker.io/library/golang:1.26.5-bookworm@$(MB4_GO_CHILD)=oci-layout://$(MB4_GO_LAYOUT)@$(MB4_GO_CHILD)" \
	  --build-context "provider-files=$(CURDIR)/docker/providers" \
	  --output "type=oci,dest=$(MB4_PROVIDER_OUTPUT)/$*.oci.tar,name=$(or $(MB4_PROVIDER_NAME_$*),mb4-102-$*:d09),rewrite-timestamp=true" \
	  --metadata-file "$(MB4_PROVIDER_OUTPUT)/$*.json" -f "docker/providers/$*.Dockerfile" "$(MB4_PROVIDER_INPUTS)/$*"

.PHONY: mb4-provider-runtime-control
mb4-provider-runtime-control: ## Supervise an allocated native SDK using the deployment owner's instance and account
	@exec /bin/sh docker/providers/runtime-controller.sh assigned \
	  "$${MB4_RUNTIME_ACTION:?set MB4_RUNTIME_ACTION}" "$${MB4_RUNTIME_DIRECTORY:?set MB4_RUNTIME_DIRECTORY}" \
	  "$${MB4_RUNTIME_TENANT:?set MB4_RUNTIME_TENANT}" "$${MB4_RUNTIME_ACCOUNT:?set MB4_RUNTIME_ACCOUNT}"

.PHONY: mb4-provider-runtime-verify mb4-provider-runtime-deny
mb4-provider-runtime-deny: ## Check all three pinned images refuse absent private resources
	@set -eu; for provider in telegram max whatsapp; do \
	  image=$$(docker compose --env-file /dev/null --project-name mb4-102-verifier -f compose.yaml config --images "$$provider"); \
	  test "$$(docker image inspect --format '{{.Id}}' "$$image")" = "$${image##*@}"; \
	  case "$$provider" in \
	    telegram|max) expected=network_unavailable:mount ;; \
	    whatsapp) expected=runtime_unavailable:private_mount ;; \
	  esac; \
	  rc=0; output=$$(docker run --rm --pull=never --platform linux/amd64 --network none --read-only \
	    --cap-drop ALL --security-opt no-new-privileges --pids-limit 64 --memory 256m "$$image" 2>&1) || rc=$$?; \
	  test "$$rc" = 78 && test "$$output" = "$$expected" || { echo "$$provider unexpected gate result ($$rc)" >&2; exit 1; }; \
	  printf '%s %s %s exit=%s\n' "$$provider" "$$image" "$$output" "$$rc"; \
	done

# Role-specific Make/Docker probes are supplied with the pinned local synthetic inputs.
MB4_PROVIDER_PROBES := .cache/messagebox-v4/MB4-102/verification
mb4-provider-runtime-verify: mb4-provider-runtime-deny ## Verify ABI, private mounts, generation and network faults offline
	@set -eu; manifest="$(MB4_PROVIDER_PROBES)/VERIFICATION.sha256"; \
	  printf '%s  %s\n' 'f7c5a933d85ed68ffcb7a7d0cba9c6ca0bd4827afc1dbcd04bfd73be372df640' "$$manifest" | sha256sum -c --strict; \
	  sha256sum -c --quiet --strict "$$manifest"; \
	  (cd .cache/messagebox-v4/MB4-102/inputs/whatsapp && sha256sum -c --quiet --strict INPUTS.sha256); \
	  run=$${RUN_ID:-$$(date -u +%s%N)}; case "$$run" in ''|*[!0-9]*) exit 64 ;; esac; \
	  for role in native go-abi network; do \
	    $(MAKE) --no-print-directory -f "$(MB4_PROVIDER_PROBES)/role-checks.mk" SHELL=/bin/sh RUN_ID="$$run" "$$role"; \
	  done

include docker/providers/max-relay/targets.mk
include docker/providers/telegram-relay/targets.mk

.PHONY: mb4-whatsapp-community-verify
mb4-whatsapp-community-verify: ## Compare the shipped WhatsApp executable and exercise its private community gateway on synthetic IQs
	@/bin/sh docker/providers/whatsapp-community/verify/published.sh "$(MB4_PROVIDER_INPUTS)/whatsapp" "$(MB4_PROVIDER_PIN_whatsapp)" "$(MB4_GO_CHILD)" "$(MB4_WHATSAPP_VERIFY_OUTPUT)"

.PHONY: mb4-max-call-address-verify
mb4-max-call-address-verify: ## Exercise the pinned MAX Prepare route with synthetic direct and unsupported addresses
	@set -eu; image=$$(docker compose --env-file /dev/null -f compose.yaml config --images max-local); \
	  test "$$image" = "$$(docker compose --env-file /dev/null -f compose.yaml config --images max)"; \
	  test "$$(docker image inspect --platform linux/amd64 --format '{{.Id}}' "$$image")" = "$${image##*@}"; \
	  docker run --rm --init --pull=never --platform linux/amd64 --network none --read-only \
	    --user 65532:65532 --cap-drop ALL --security-opt no-new-privileges --pids-limit 96 --memory 384m \
	    --tmpfs /tmp:rw,nosuid,nodev,noexec,mode=1777,size=32m -e PYTHONDONTWRITEBYTECODE=1 -e PYTHONPATH=/app \
	    -v "$(CURDIR)/docker/providers/max-calls/verify.py:/verify.py:ro" --entrypoint python "$$image" /verify.py

# Isolated synthetic maintenance only. Authority is mounted by the operator.
.PHONY: mb4-history-cleanup mb4-telegram-media-repair
mb4-history-cleanup: ## Preview reviewed WhatsApp history by default
	@$(TOOLS_COMPOSE) run --rm --pull never --no-deps -T tools node apps/api/dist/maintenance/maintenance-main.js whatsapp

mb4-telegram-media-repair: ## Read metadata for verified Telegram resources
	@$(TOOLS_COMPOSE) run --rm --pull never --no-deps -T tools node apps/api/dist/maintenance/maintenance-main.js telegram
