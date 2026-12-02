# Invoke with -f Makefile -f docker/verification/messagebox-local-auth-browser.mk.
override C_SECRET_DIR := .cache/messagebox-v4/MB4-068/controller-$(C_RUN_ID)
override MB4_RUN_DIR := .cache/messagebox-v4/MB4-068/$(C_RUN_ID)
override C_PROJECT := mb4-068-$(C_RUN_ID)
export C_SECRET_DIR C_RUN_ID MB4_RUN_DIR MB4_API_IMAGE MB4_WEB_IMAGE HOST_UID HOST_GID
C_COMPOSE := docker compose --project-directory . --project-name $(C_PROJECT) --env-file /dev/null -f docker/verification/compose.local-auth-browser.yaml
C_TOOLS := docker compose --project-directory . --project-name $(C_PROJECT) --env-file /dev/null -f compose.yaml
C_MOUNTS := -v $(CURDIR):/workspace:ro -v $(CURDIR)/$(C_SECRET_DIR):/workspace/$(C_SECRET_DIR) -v $(CURDIR)/$(MB4_RUN_DIR):/workspace/$(MB4_RUN_DIR)
C_LABELS := --label messagebox.owner=MB4-068 --label messagebox.run=$(C_RUN_ID)
C_ENV := -e C_RUN_ID -e C_SECRET_DIR -e MB4_RUN_DIR -e MB4_API_IMAGE -e MB4_WEB_IMAGE
C_NODE := $(C_TOOLS) run --rm --name $(C_PROJECT)-step --no-deps $(C_LABELS) $(C_MOUNTS) $(C_ENV) tools node
C_METADATA := {"Id":{{json .Id}},"Name":{{json .Name}},"Image":{{json .Image}},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"WorkingDir":{{json .Config.WorkingDir}},"User":{{json .Config.User}},"Project":{{json (index .Config.Labels "com.docker.compose.project")}},"Service":{{json (index .Config.Labels "com.docker.compose.service")}},"Networks":{{json .NetworkSettings.Networks}}}

.PHONY: mb4-local-auth-browser-prepare mb4-local-auth-browser-run
mb4-local-auth-browser-prepare:
	@set -eu; printf '%s' '$(C_RUN_ID)' | grep -Eq '^c068_[a-z0-9_]{1,32}$$'; \
	printf '%s' '$(MB4_API_IMAGE)' | grep -Eq '^sha256:[a-f0-9]{64}$$'; \
	printf '%s' '$(MB4_WEB_IMAGE)' | grep -Eq '^sha256:[a-f0-9]{64}$$'; \
	test '$(HOST_UID)' = 1000; test '$(HOST_GID)' = 1000; \
	test ! -e '$(C_SECRET_DIR)'; test ! -e '$(MB4_RUN_DIR)'; \
	test -z "$$(ss -H -ltn '( sport = :15434 )')"; \
	for suffix in api-1 proxy-1 web-1 relay-1 browser controller step; do \
	  if docker container inspect '$(C_PROJECT)'-$$suffix >/dev/null 2>&1; then exit 78; fi; \
	done
	$(MAKE) SHELL=/bin/sh mb4-browser-run-dir
	@mkdir -m 700 '$(C_SECRET_DIR)'; mkdir -m 700 '$(MB4_RUN_DIR)/gate' '$(MB4_RUN_DIR)/control' '$(MB4_RUN_DIR)/api-control'

mb4-local-auth-browser-run: mb4-local-auth-browser-prepare
	@set -eu; \
	owned_id() { \
	  kind=$$1; file='$(C_SECRET_DIR)'/$$kind.id; name='$(C_PROJECT)'-$$kind; \
	  case "$$kind" in api|proxy|web|relay) name=$$name-1 ;; esac; \
	  if test ! -s "$$file"; then docker inspect --format '{{.Id}}' "$$name" > "$$file" 2>/dev/null; fi; \
	  test -s "$$file" || return 2; id=$$(cat "$$file"); test -n "$$id" || return 2; \
	  identity=$$(docker inspect --format '{{index .Config.Labels "messagebox.owner"}}|{{index .Config.Labels "messagebox.run"}}|{{index .Config.Labels "com.docker.compose.project"}}' "$$id" 2>/dev/null); \
	  test "$$identity" = 'MB4-068|$(C_RUN_ID)|$(C_PROJECT)' || return 1; printf '%s' "$$id"; \
	}; \
	cleanup() { \
	  original=$$?; trap - EXIT HUP INT TERM; set +e; resource_failure=0; \
	  : > '$(MB4_RUN_DIR)/cleanup-resources.ndjson'; \
	  for operation in stop remove; do \
	    if test "$$operation" = stop; then kinds='browser controller step api web proxy relay'; else kinds='browser controller step proxy api web relay'; fi; \
	    for kind in $$kinds; do \
	      id=$$(owned_id "$$kind"); checked=$$?; test "$$checked" -ne 2 || continue; \
	      if test "$$checked" -ne 0; then resource_failure=1; continue; fi; \
	      if test "$$operation" = stop; then docker stop --time 5 "$$id" >/dev/null 2>&1; else docker rm "$$id" >/dev/null 2>&1; fi; actual=$$?; \
	      printf '{"resource":"%s","id":"%s","operation":"%s","exit":%s}\n' "$$kind" "$$id" "$$operation" "$$actual" >> '$(MB4_RUN_DIR)/cleanup-resources.ndjson'; \
	      test "$$actual" -eq 0 || resource_failure=1; \
	    done; \
	  done; \
	  $(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs cleanup; database=$$?; \
	  printf '{"resourceFailure":%s,"databaseExit":%s}\n' "$$resource_failure" "$$database" > '$(MB4_RUN_DIR)/cleanup-exits.json'; \
	  test "$$database" -eq 0 && test "$$resource_failure" -eq 0 || original=1; \
	  exit "$$original"; \
	}; \
	trap cleanup EXIT; trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM; \
	$(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs prepare; \
	$(C_NODE) docker/verification/messagebox-browser-execution.mjs prepare-public; \
	docker network inspect 'messageboxv4-verification-browser' --format '{{json .}}' > '$(C_SECRET_DIR)/network-before.json'; \
	$(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs preflight; \
	$(C_COMPOSE) up -d --no-recreate --no-build --no-deps api; \
	api=$$($(C_COMPOSE) ps -q api); test -n "$$api"; printf '%s' "$$api" > '$(C_SECRET_DIR)/api.id'; \
	docker inspect --format '$(C_METADATA)' "$$api" > '$(C_SECRET_DIR)/api.json'; \
	docker network inspect 'messageboxv4-verification-browser' --format '{{json .}}' > '$(C_SECRET_DIR)/network.json'; \
	$(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs admit; \
	$(C_COMPOSE) up -d --no-recreate --no-build --no-deps proxy; \
	proxy=$$($(C_COMPOSE) ps -q proxy); test -n "$$proxy"; printf '%s' "$$proxy" > '$(C_SECRET_DIR)/proxy.id'; \
	docker inspect --format '$(C_METADATA)' "$$proxy" > '$(C_SECRET_DIR)/proxy.json'; \
	$(C_COMPOSE) up -d --no-recreate --no-build --no-deps relay; \
	for attempt in $$(seq 1 20); do test ! -f '$(MB4_RUN_DIR)/relay-ready.json' || break; sleep 1; done; \
	test -f '$(MB4_RUN_DIR)/relay-ready.json'; \
	relay=$$($(C_COMPOSE) ps -q relay); test -n "$$relay"; printf '%s' "$$relay" > '$(C_SECRET_DIR)/relay.id'; \
	docker inspect --format '$(C_METADATA)' "$$relay" > '$(C_SECRET_DIR)/relay.json'; \
	docker inspect --format '$(C_METADATA)' "$$api" > '$(C_SECRET_DIR)/api.json'; \
	docker network inspect 'messageboxv4-verification-browser' --format '{{json .}}' > '$(C_SECRET_DIR)/network.json'; \
	$(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs reverse-admit; \
	docker exec "$$api" node /admission/db-proxy.mjs preflight > '$(MB4_RUN_DIR)/db-preflight.json'; \
	for attempt in $$(seq 1 20); do test ! -f '$(MB4_RUN_DIR)/relay-ready.json' || break; sleep 1; done; \
	test -f '$(MB4_RUN_DIR)/relay-ready.json'; \
	$(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs permit; \
	$(C_COMPOSE) up -d --wait --wait-timeout 60 --no-recreate --no-build --no-deps api; \
	$(C_COMPOSE) up -d --wait --wait-timeout 45 --no-recreate --no-build --no-deps web; \
	web=$$($(C_COMPOSE) ps -q web); test -n "$$web"; printf '%s' "$$web" > '$(C_SECRET_DIR)/web.id'; \
	docker inspect --format '$(C_METADATA)' "$$web" > '$(C_SECRET_DIR)/web.json'; \
	$(C_NODE) docker/verification/messagebox-local-auth-fixture.mjs admit-web; \
	$(C_TOOLS) run -d --no-deps $(C_LABELS) --name '$(C_PROJECT)-controller' $(C_MOUNTS) $(C_ENV) tools node docker/verification/messagebox-local-auth-fixture.mjs serve > '$(C_SECRET_DIR)/controller.id'; \
	printf '{"synthetic":true,"origin":"http://web:8080","apiImage":"%s","webImage":"%s"}\n' '$(MB4_API_IMAGE)' '$(MB4_WEB_IMAGE)' > '$(MB4_RUN_DIR)/fixture-manifest.json'; \
	$(C_COMPOSE) run -d --no-deps --name '$(C_PROJECT)-browser' -e F=apps/web/test/browser/local-auth-navigation.spec.ts browser browser > '$(C_SECRET_DIR)/browser.id'; \
	browser=$$(cat '$(C_SECRET_DIR)/browser.id'); timeout 200s docker wait "$$browser" > '$(MB4_RUN_DIR)/browser.exit'; \
	test "$$(cat '$(MB4_RUN_DIR)/browser.exit')" = 0

.PHONY: mb4-local-auth-browser-privacy
mb4-local-auth-browser-privacy:
	$(C_COMPOSE) run --no-deps --name $(C_PROJECT)-privacy -e F=apps/web/test/browser/local-auth-navigation.spec.ts browser browser
