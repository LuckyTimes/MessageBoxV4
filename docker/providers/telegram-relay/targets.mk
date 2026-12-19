MB4_TELEGRAM_TRANSPORT_OUTPUT ?= $(MB4_PROVIDER_OUTPUT)/telegram-transport
MB4_TELEGRAM_RELAY_SRC := docker/providers/telegram-relay
MB4_TELEGRAM_TUNNEL_EXPORT := .cache/messagebox-v4/MB4-102/source-intake/c5148946340d06c9549ea3a539daab723c88fad5/solutions/telegram/deploy/tunnel
MB4_TELEGRAM_PROFILE := .cache/messagebox-v4/MB4-055/network-profiles-stage-a-20261128/source/telegram
MB4_TELEGRAM_NET_BASE := sha256:e60bf1fee44e9ae531d7455317d39fb1d986a4d184dc869051c20514cfae6c3a

.PHONY: mb4-telegram-transport-build
mb4-telegram-transport-build: ## Build the pinned Telegram relay and gateway from the local D09 layouts
	@set -eu; cd "$(MB4_TELEGRAM_TUNNEL_EXPORT)"; \
	  printf '%s  %s\n' e07ea2e54ddc4600ade2e99b0144b848110fe99072a89057c1de106957e6f0aa relay.py \
	    1c27c6fc5a10830d9f4783e45847e54c725e828017f2b1979d709a3633a5688d compose.tunnel.yaml | sha256sum -c --strict; \
	  test "$$(git hash-object --no-filters relay.py)" = 46ad0cb7ab418d0552f7e359a77c20a0e5936db5; \
	  test "$$(git hash-object --no-filters compose.tunnel.yaml)" = b36b89b6ae55b598269a0ab64a036e331f74d1c5
	@cmp -- "$(MB4_TELEGRAM_TUNNEL_EXPORT)/relay.py" "$(MB4_TELEGRAM_RELAY_SRC)/relay.py"
	@mkdir -p "$(MB4_TELEGRAM_TRANSPORT_OUTPUT)"
	@set -eu; for role in relay gateway; do \
	  docker buildx build --platform linux/amd64 --network=none --pull=false --no-cache --provenance=false --sbom=false \
	    --build-arg SOURCE_DATE_EPOCH=0 --target "$$role" \
	    --build-context "docker.io/library/python:3.12.12-slim-bookworm@$(MB4_PYTHON_CHILD)=oci-layout://$(MB4_PYTHON_LAYOUT)@$(MB4_PYTHON_CHILD)" \
	    --build-context "profile-base=oci-layout://$(CURDIR)/$(MB4_PROVIDER_PROBES)/profile-base@$(MB4_TELEGRAM_NET_BASE)" \
	    --build-context "telegram-profile=$(CURDIR)/$(MB4_TELEGRAM_PROFILE)" \
	    --output "type=oci,dest=$(MB4_TELEGRAM_TRANSPORT_OUTPUT)/$$role.oci.tar,name=mb4-102-telegram-$$role:d09,rewrite-timestamp=true" \
	    --metadata-file "$(MB4_TELEGRAM_TRANSPORT_OUTPUT)/$$role.json" "$(MB4_TELEGRAM_RELAY_SRC)"; \
	done
