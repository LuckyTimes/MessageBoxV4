# Standalone entrypoint so this harness does not require a shared Makefile edit.
SHELL := /bin/sh
.DEFAULT_GOAL := qa044

.PHONY: qa044
qa044:
	@set -eu; umask 077; \
	case "$${RUN_ID:-}" in ""|[!a-zA-Z0-9]*|*[!a-zA-Z0-9_-]*) exit 2;; esac; \
	test "$${#RUN_ID}" -le 80 && test "$${SEED:-}" = MB4-D10-1; \
	root=.cache/messagebox-v4/MB4-021; out="$$root/$$RUN_ID"; \
	test "$$(realpath -m "$$out")" = "$$(pwd -P)/$$out"; \
	mkdir -p "$$root"; mkdir "$$out"; \
	src=/home/vladimir/Documents/MessageBox/worktrees/v3; \
	rev=c5148946340d06c9549ea3a539daab723c88fad5; \
	v3=apps/console/src/capabilities.ts; \
	cases=apps/console/src/capabilities.test.tsx; \
	v4=apps/api/src/modules/connections/domain/provider-contract.ts; \
	image=sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53; \
	printf 'run=%s\nseed=%s\nsource=%s\nv3=%s:%s\ncases=%s:%s\nv4=%s:%s\nimage=%s\n' \
	  "$$RUN_ID" "$$SEED" "$$src" "$$rev" "$$v3" "$$rev" "$$cases" "$$(git rev-parse HEAD)" "$$v4" "$$image" > "$$out/inputs.txt"; \
	git -C "$$src" show "$$rev:$$v3" > "$$out/v3-capabilities.ts"; \
	git -C "$$src" show "$$rev:$$cases" > "$$out/v3-capabilities.test.tsx"; \
	printf '%s\n' \
	  '6aa4e59672178600a6fe0134f118d063e8f73115fe34602123246d4ae9283300  v3-capabilities.ts' \
	  '25ded2f143589cb848997917ef074ed3a0bbfacb8226954d7b4db8db960f0ff8  v3-capabilities.test.tsx' \
	  | (cd "$$out" && sha256sum -c -); \
	cp "$$v4" "$$out/v4-provider-contract.ts"; \
	cp docker/verification/messagebox-canonical.mjs docker/verification/messagebox-differential.mjs \
	  docker/verification/messagebox-differential.mk "$$out/"; \
	(cd "$$out" && sha256sum inputs.txt *.ts *.tsx *.mjs *.mk > inputs.sha256); \
	(ulimit -f 2048; timeout -k 2s 30s docker run --rm --init --pull never --platform linux/amd64 \
	  --network none --read-only --user "$$(id -u):$$(id -g)" --cap-drop ALL \
	  --security-opt no-new-privileges --memory 128m --pids-limit 32 \
	  --cidfile "$$(pwd -P)/$$out/container.id" \
	  --mount "type=bind,src=$$(pwd -P)/$$out,dst=/workspace,readonly" \
	  --workdir /workspace --env RUN_ID="$$RUN_ID" --env SEED="$$SEED" \
	  --entrypoint node "$$image" messagebox-differential.mjs) \
	  > "$$out/result.json" 2> "$$out/stderr.log" && code=0 || code=$$?; \
	if test -s "$$out/container.id" && docker container inspect "$$(cat "$$out/container.id")" >/dev/null 2>&1; then \
	  docker rm -f "$$(cat "$$out/container.id")" > "$$out/cleanup.log" 2>&1 || :; code=1; \
	fi; \
	if test -s "$$out/stderr.log" || ! test -s "$$out/result.json"; then code=1; fi; \
	(cd "$$out" && sha256sum -c inputs.sha256) || code=1; \
	printf '%s\n' "$$code" > "$$out/exit-code.txt"; \
	printf 'QA-044 capability evidence: %s (exit %s)\n' "$$out" "$$code"; exit "$$code"
