SHELL := /bin/sh
.DEFAULT_GOAL := help
.NOTPARALLEL:
.PHONY: help dry-run import interrupt resume readback review
export PYTHONDONTWRITEBYTECODE := 1
export MODE SOURCE_ID INDEX_SHA256 RUN CANDIDATE_ID READY_SHA256 JOB RECEIPT_SHA256

help:
	@echo "MB4-122 synthetic only. Supply the MB4-121 source, index, run, candidate, ready pins and a fresh JOB. Resume requires the latest RECEIPT_SHA256. Review refuses unresolved holds."

# Same exclusive lock and run namespace as the MB4-121 assembly.
dry-run import interrupt resume readback review:
	@test "$$MODE" = authorized-synthetic
	@flock -n .cache/messagebox-v4/dashboard-coordinator python3 -B migration/messagebox-v3/mb4-122/import_b.py $@
