SHELL := /bin/sh
VOICE_DIR := $(dir $(lastword $(MAKEFILE_LIST)))
export VOICE_BUNDLE VOICE_STATE MEDIA_ROOT

.PHONY: voice-bundle voice-serve
voice-bundle:
	python3 -B "$(VOICE_DIR)bundle.py"

voice-serve:
	python3 -B "$(VOICE_DIR)supervisor.py"
