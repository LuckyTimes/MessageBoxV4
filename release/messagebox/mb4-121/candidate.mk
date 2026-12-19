SHELL := /bin/sh
.DEFAULT_GOAL := inputs
.NOTPARALLEL:
.PHONY: inputs rehearse readback
export PYTHONDONTWRITEBYTECODE := 1
export MODE SOURCE_ID INDEX_SHA256 RUN CANDIDATE_ID READY_SHA256
kit121 := release/messagebox/mb4-121

# Only read files, copy the exact source set and hash bytes. No Docker or DB.
inputs:
	@python3 -B $(kit121)/seal.py

# Reserved for a separately authorized local synthetic run.
rehearse readback:
	@test "$(MODE)" = authorized-synthetic
	@flock .cache/messagebox-v4/dashboard-coordinator python3 -B $(kit121)/rehearsal.py $@
