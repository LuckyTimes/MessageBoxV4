MB4_MAX_RELAY_OUTPUT ?= $(CURDIR)/.cache/messagebox-v4/MB4-126
MB4_MAX_RELAY_SRC := docker/providers/max-relay
MB4_MAX_RELAY_EXPORT := .cache/messagebox-v4/MB4-102/source-intake/c5148946340d06c9549ea3a539daab723c88fad5/solutions/max/deploy/tunnel/relay.py
MB4_MAX_RELAY_SHA := 336c9ebcf20a3a81bd59a1da910f4affbf71385f787825619449af21a41099a8
MB4_MAX_RELAY_BLOB := ccb16ab465cbd07d2f4ebd65d91fb1514acde146
MB4_MAX_RELAY_BUILD := docker buildx build --platform linux/amd64 --network=none --pull=false --no-cache --progress=plain \
  --provenance=false --sbom=false --build-arg SOURCE_DATE_EPOCH=0
MB4_MAX_PROFILE_BASE := $(CURDIR)/$(MB4_PROVIDER_PROBES)/profile-base
MB4_MAX_PROFILE_CHILD := sha256:e60bf1fee44e9ae531d7455317d39fb1d986a4d184dc869051c20514cfae6c3a

.PHONY: mb4-max-relay-build mb4-max-relay-fixture mb4-max-relay-verify
mb4-max-relay-build: ## Build the pinned MAX transport from the offline D09 layout
	@set -eu; for file in "$(MB4_MAX_RELAY_EXPORT)" "$(MB4_MAX_RELAY_SRC)/relay.py"; do \
	  printf '%s  %s\n' "$(MB4_MAX_RELAY_SHA)" "$$file" | sha256sum -c --strict; \
	  test "$$(git hash-object --no-filters "$$file")" = "$(MB4_MAX_RELAY_BLOB)"; \
	done
	@mkdir -p "$(MB4_MAX_RELAY_OUTPUT)"
	$(MB4_MAX_RELAY_BUILD) \
	  --build-context "docker.io/library/python:3.12.12-slim-bookworm@$(MB4_PYTHON_CHILD)=oci-layout://$(MB4_PYTHON_LAYOUT)@$(MB4_PYTHON_CHILD)" \
	  --output "type=oci,dest=$(MB4_MAX_RELAY_OUTPUT)/relay.oci.tar,name=mb4-126-max-relay:d09,rewrite-timestamp=true" \
	  --metadata-file "$(MB4_MAX_RELAY_OUTPUT)/relay.json" "$(MB4_MAX_RELAY_SRC)"

mb4-max-relay-fixture:
	@mkdir -p "$(MB4_MAX_RELAY_OUTPUT)"
	$(MB4_MAX_RELAY_BUILD) \
	  --build-context "profile-base=oci-layout://$(MB4_MAX_PROFILE_BASE)@$(MB4_MAX_PROFILE_CHILD)" \
	  --build-context "max-profile=$(CURDIR)/.cache/messagebox-v4/MB4-055/network-profiles-stage-a-20261128/source/max" \
	  --build-context "profile-probes=$(CURDIR)/$(MB4_PROVIDER_PROBES)/profile" \
	  --build-context "max-relay=$(CURDIR)/$(MB4_MAX_RELAY_SRC)" \
	  --output "type=oci,dest=$(MB4_MAX_RELAY_OUTPUT)/fixture.oci.tar,name=mb4-126-max-fixture:offline,rewrite-timestamp=true" \
	  --metadata-file "$(MB4_MAX_RELAY_OUTPUT)/fixture.json" "$(MB4_MAX_RELAY_SRC)/verify"

mb4-max-relay-verify: ## Exercise the published MAX roles and SDK on a private synthetic WireGuard peer
	@/bin/sh "$(MB4_MAX_RELAY_SRC)/verify/run.sh" "$(MB4_MAX_RELAY_OUTPUT)"
