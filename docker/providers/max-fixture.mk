# MB4-102 finite MAX native fixture targets; explicit -f activation only.
MB4_MAX_BASE := python:3.12.12-slim-bookworm@sha256:593bd06efe90efa80dc4eee3948be7c0fde4134606dd40d8dd8dbcade98e669c
MB4_MAX_INSPECT := docker inspect --format '[{"Id":{{json .Id}},"Image":{{json .Image}},"State":{{json .State}},"Config":{"User":{{json .Config.User}},"WorkingDir":{{json .Config.WorkingDir}},"Labels":{{json .Config.Labels}}},"HostConfig":{"NetworkMode":{{json .HostConfig.NetworkMode}},"ReadonlyRootfs":{{json .HostConfig.ReadonlyRootfs}},"Privileged":{{json .HostConfig.Privileged}},"CapAdd":{{json .HostConfig.CapAdd}},"CapDrop":{{json .HostConfig.CapDrop}},"SecurityOpt":{{json .HostConfig.SecurityOpt}}},"Mounts":{{json .Mounts}}}]'
MB4_MAX_CACHE := .cache/messagebox-v4/MB4-102/ssh-resume-20261111/derived-fixtures/max
MB4_MAX_META := docker run --rm --pull=never --platform=linux/amd64 --network none --read-only --cap-drop ALL --security-opt no-new-privileges=true --user "$(HOST_UID):$(HOST_GID)" --tmpfs /tmp:rw,noexec,nosuid,size=64m -e RUN_ID --mount "type=bind,src=$(CURDIR)/.cache/messagebox-v4/MB4-102/completion-20261111,dst=/workspace/.cache/messagebox-v4/MB4-102/completion-20261111,readonly" --mount "type=bind,src=$(CURDIR)/$(MB4_MAX_CACHE),dst=/workspace/$(MB4_MAX_CACHE)" --workdir /workspace --entrypoint python $(MB4_MAX_BASE) -I $(MB4_MAX_CACHE)/prepare-context.py

.PHONY: mb4-native-max-context mb4-native-max-acquire mb4-native-max-build mb4-native-max-probe
mb4-native-max-context:
	$(MB4_MAX_META) source

mb4-native-max-acquire:
	/bin/sh $(MB4_MAX_CACHE)/run-acquire.sh

mb4-native-max-build:
	$(MB4_MAX_META) complete
	docker build --network=none --platform=linux/amd64 --pull=false -f docker/providers/max-fixture.Dockerfile --iidfile "$(MB4_MAX_CACHE)/image.id" -t messageboxv4-max-fixture:cp312-20261111 "$(MB4_MAX_CACHE)/context"
	docker image inspect "$$(cat "$(MB4_MAX_CACHE)/image.id")" > "$(MB4_MAX_CACHE)/image-inspect.json"

mb4-native-max-probe:
	@set -eu; \
	case "$${RUN_ID:-}" in ""|*[!A-Za-z0-9_-]*) printf 'Invalid RUN_ID\n' >&2; exit 2;; esac; \
	test "$${#RUN_ID}" -le 64; \
	run="$(MB4_MAX_CACHE)/runs/$$RUN_ID"; mkdir -p "$(MB4_MAX_CACHE)/runs"; mkdir -m 755 "$$run"; \
	image="$$(cat "$(MB4_MAX_CACHE)/image.id")"; \
	printf '%s' "$$image" | grep -Eq '^sha256:[0-9a-f]{64}$$'; \
	cid="$$(docker create --pull=never --platform=linux/amd64 --init --network none --read-only --user 10001:10001 --cap-drop ALL --security-opt no-new-privileges=true --pids-limit 128 --memory 1g --cpus 2 --label messagebox.task=MB4-102 --label "messagebox.run=$$RUN_ID" --mount "type=bind,src=$(CURDIR)/$$run,dst=/run/fixture,readonly" --tmpfs /scratch:rw,noexec,nosuid,size=256m,uid=10001,gid=10001,mode=0700 --env HTTP_PROXY= --env HTTPS_PROXY= --env ALL_PROXY= --env http_proxy= --env https_proxy= --env all_proxy= --env HOME=/scratch --env TMPDIR=/scratch --env CONNECTOR_TUNNEL_STATUS_FILE=/fixture/deny-status.json --workdir /fixture "$$image" probe)"; \
	trap 'docker rm -f "$$cid" > "$$run/cleanup.log"' 0; \
	printf '%s\n' "$$cid" > "$$run/container.id"; \
	$(MB4_MAX_INSPECT) "$$cid" > "$$run/docker-inspect.json"; \
	$(MB4_MAX_META) attest; \
	set +e; timeout --signal=TERM --kill-after=5s 650s docker start --attach "$$cid" > "$$run/stdout.log" 2> "$$run/stderr.log"; attached=$$?; set -e; \
	printf '%s\n' "$$attached" > "$$run/attach.exit"; \
	if test "$$(docker inspect --format '{{.State.Running}}' "$$cid")" = true; then docker stop --time 5 "$$cid" > "$$run/stop.log"; fi; $(MB4_MAX_INSPECT) "$$cid" > "$$run/docker-inspect-final.json"; \
	code="$$(docker inspect --format '{{.State.ExitCode}}' "$$cid")"; \
	printf '%s\n' "$$code" > "$$run/container.exit"; \
	test "$$attached" -eq 0; test "$$code" -eq 0
