SHELL := /bin/sh
MB4120_OUT ?= $(CURDIR)/.cache/messagebox-v4/MB4-120/current-max
MB4120_BASE := $(CURDIR)/.cache/messagebox-v4/MB4-117/implementation-01/primary
MB4120_FILES := $(CURDIR)/docker/providers/max-outbound
MB4120_PIN := sha256:1c92bec1ed1a553f958fe0c281d58fa09e25a4e1abcd69325229f9cc949b8554
.PHONY: mb4120-max-build
mb4120-max-build:
	test "$$(docker context inspect --format '{{.Endpoints.docker.Host}}')" = unix:///var/run/docker.sock
	mkdir -p "$(MB4120_OUT)/layout"
	printf '%s  %s\n' b5f94d95f60d158abee491c9b354da98aa27cc821aa35f2ba51f910e3f8861c0 "$(MB4120_BASE)/max.oci.tar" 7b7019feef7f97f7dc872bb8dd8cce2175c18dcb72ab86d7113f55e34d329440 "$(MB4120_BASE)/max/service.py" | sha256sum -c --strict
	tar -xf "$(MB4120_BASE)/max.oci.tar" -C "$(MB4120_OUT)/layout"
	@set -eu; for pass in primary replay; do \
	  dir="$(MB4120_OUT)/$$pass"; \
	  mkdir -p "$$dir/source"; \
	  cp "$(MB4120_BASE)/max/service.py" "$(MB4120_FILES)/outbound_delivery.py" "$$dir/source/"; \
	  patch --batch --forward --fuzz=0 -p1 -d "$$dir/source" < "$(MB4120_FILES)/delivery-origin.patch"; \
	  touch -d @0 "$$dir/source/"*.py; \
	  docker buildx build --platform linux/amd64 --network none --pull=false --no-cache --progress=plain \
	    --provenance=false --sbom=false --build-arg SOURCE_DATE_EPOCH=0 \
	    --build-context "accepted=oci-layout://$(MB4120_OUT)/layout@$(MB4120_PIN)" \
	    --output "type=oci,dest=$$dir/max.oci.tar,name=mb4-120-max:outbound,rewrite-timestamp=true" \
	    --metadata-file "$$dir/max.json" -f "$(MB4120_FILES)/image.Dockerfile" "$$dir/source"; \
	done
	cmp "$(MB4120_OUT)/primary/max.oci.tar" "$(MB4120_OUT)/replay/max.oci.tar"
	sha256sum "$(MB4120_OUT)/primary/max.oci.tar" "$(MB4120_OUT)/replay/max.oci.tar"
	docker image load --input "$(MB4120_OUT)/primary/max.oci.tar"
	digest=$$(jq -er '."containerimage.digest"' "$(MB4120_OUT)/primary/max.json"); \
	test "$$(docker image inspect --format '{{.Id}}' "mb4-120-max@$$digest")" = "$$digest"
