# Finite TG95/MAX22 fixture execution only. Admission is coordinator-owned and mandatory.
.PHONY: mb4-native-telegram-test mb4-native-telegram-guard-negative mb4-native-selfcheck mb4-native-syntax
mb4-native-telegram-test:
	/bin/sh docker/verification/messagebox-native-telegram.sh telegram test

mb4-native-telegram-guard-negative:
	/bin/sh docker/verification/messagebox-native-telegram.sh telegram missing-proof

mb4-native-selfcheck:
	$(TOOLS_COMPOSE) run --rm --no-deps -e RUN_ID -e MB4_NATIVE_PROFILE=telegram tools node docker/verification/messagebox-native-selfcheck.mjs

mb4-native-syntax:
	$(TOOLS_COMPOSE) run --rm --no-deps tools /bin/sh -n docker/verification/messagebox-native-telegram.sh
	$(TOOLS_COMPOSE) run --rm --no-deps tools /bin/sh -n docker/verification/messagebox-runners.sh
.PHONY: mb4-native-max-test mb4-native-max-guard-negative mb4-native-max-selfcheck
mb4-native-max-test:
	/bin/sh docker/verification/messagebox-native-telegram.sh max test

mb4-native-max-guard-negative:
	/bin/sh docker/verification/messagebox-native-telegram.sh max missing-proof

mb4-native-max-selfcheck:
	$(TOOLS_COMPOSE) run --rm --no-deps -e RUN_ID -e MB4_NATIVE_PROFILE=max tools node docker/verification/messagebox-native-selfcheck.mjs

# Metadata adoption only: historical21 + separately derived1; never an SDK test.
export MB4_MAX_EVIDENCE_MODE ?= adopt
.PHONY: mb4-native-max-evidence
mb4-native-max-evidence:
	docker run --rm --pull=never --network none --read-only --user "$(HOST_UID):$(HOST_GID)" --cap-drop ALL --security-opt no-new-privileges=true --pids-limit 64 --memory 256m --cpus 1 --mount "type=bind,src=$(CURDIR),dst=/workspace,readonly" --workdir /workspace --env MB4_MAX_EVIDENCE_MODE --entrypoint node sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53 docker/verification/messagebox-max-evidence.mjs
