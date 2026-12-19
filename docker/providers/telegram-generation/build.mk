SHELL := /bin/sh
WORK ?= $(CURDIR)/.cache/messagebox-v4/MB4-102/telegram-generation
SOURCE := $(CURDIR)/docker/providers/telegram-generation
BASE := mb4-117-telegram@sha256:90477d4d366936741698904ae42b2f11c0151acf1e6cdea92d0b634c55602ea9
TARGET := mb4-102-telegram:inbound-20261212

.PHONY: build
build:
	@set -eu; \
	  test "$$(docker context inspect --format '{{.Endpoints.docker.Host}}')" = unix:///var/run/docker.sock; \
	  test "$$(docker image inspect --format '{{.Id}}' "$(BASE)")" = "$(word 2,$(subst @, ,$(BASE)))"; \
	  case "$(WORK)" in "$(CURDIR)/.cache/messagebox-v4/MB4-102/"*) ;; *) exit 64 ;; esac; \
	  mkdir "$(WORK)"; \
	  mkdir "$(WORK)/base" "$(WORK)/fixed" "$(WORK)/candidate"; \
	  cid=$$(docker create --network none "$(BASE)"); \
	  trap 'docker rm "$$cid" >/dev/null' EXIT; \
	  for path in worker.py telegram_creation_order.py; do \
	    docker cp "$$cid:/opt/telegram/$$path" "$(WORK)/fixed/$$path"; \
	    chmod 0644 "$(WORK)/fixed/$$path"; \
	  done; \
	  cd "$(WORK)/fixed"; \
	  printf '%s  %s\n' \
	    05ce47fa4ca0ff9b7b1db50b2d3f1441ab228df114970b22df3561ad82e6b674 worker.py \
	    0d1e6554accd8b9a9815b4826f051e15053296e40a72ed450df65ecf8435f7dc telegram_creation_order.py | sha256sum --strict -c; \
	  patch --batch --forward --fuzz=0 -p1 < "$(SOURCE)/updates.patch"; \
	  touch -d @0 worker.py telegram_creation_order.py; \
	  docker image save -o "$(WORK)/base.tar" "$(BASE)"; \
	  tar -xf "$(WORK)/base.tar" -C "$(WORK)/base"; \
	  for pass in primary replay; do \
	    docker buildx build --platform linux/amd64 --network none --pull=false --no-cache --progress=plain \
	      --provenance=false --sbom=false --build-arg SOURCE_DATE_EPOCH=0 \
	      --build-context "accepted=oci-layout://$(WORK)/base@$(word 2,$(subst @, ,$(BASE)))" \
	      --output "type=oci,dest=$(WORK)/$$pass.oci.tar,name=$(TARGET),rewrite-timestamp=true" \
	      --metadata-file "$(WORK)/$$pass.json" -f "$(SOURCE)/Dockerfile" "$(WORK)/fixed"; \
	  done; \
	  cmp "$(WORK)/primary.oci.tar" "$(WORK)/replay.oci.tar"; \
	  sha256sum "$(WORK)/primary.oci.tar" "$(WORK)/replay.oci.tar"; \
	  tar -xf "$(WORK)/primary.oci.tar" -C "$(WORK)/candidate"; \
	  primary=$$(jq -er '."containerimage.digest"' "$(WORK)/primary.json"); \
	  base=$(word 2,$(subst @, ,$(BASE))); \
	  for pair in "base:$$base" "candidate:$$primary"; do \
	    directory=$${pair%%:*}; manifest=$${pair#*:}; \
	    cd "$(WORK)/$$directory/blobs/sha256"; \
	    file=$${manifest#sha256:}; \
	    { printf '%s  %s\n' "$$file" "$$file"; \
	      jq -er '[.config.digest, .layers[].digest][] | sub("^sha256:"; "") | .+"  "+.' "$$file"; \
	    } | sha256sum --strict -c; \
	  done; \
	  baseline="$(WORK)/base/blobs/sha256/$${base#sha256:}"; \
	  candidate="$(WORK)/candidate/blobs/sha256/$${primary#sha256:}"; \
	  jq -e --slurpfile base "$$baseline" \
	    '[.layers[0:-1][] | {digest,size,mediaType}] == [$$base[0].layers[] | {digest,size,mediaType}]' "$$candidate"; \
	  previous=$$(jq -er '.config.digest | sub("^sha256:"; "")' "$$baseline"); \
	  available=$$(jq -er '.config.digest | sub("^sha256:"; "")' "$$candidate"); \
	  jq -e --slurpfile base "$(WORK)/base/blobs/sha256/$$previous" \
	    '.config == $$base[0].config and .os == $$base[0].os and .architecture == $$base[0].architecture and .rootfs.diff_ids[0:-1] == $$base[0].rootfs.diff_ids' \
	    "$(WORK)/candidate/blobs/sha256/$$available"; \
	  docker image load -i "$(WORK)/primary.oci.tar"; \
	  test "$$(docker image inspect --format '{{.Id}}' "mb4-102-telegram@$$primary")" = "$$primary"; \
	  printf '%s\n' "$$primary"

