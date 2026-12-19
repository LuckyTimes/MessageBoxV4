SHELL := /bin/sh
.PHONY: verify serve
verify serve:
	@exec env -i PATH=/usr/bin:/bin /bin/sh docker/verification/dialog-ingress-b/run.sh '' $@
