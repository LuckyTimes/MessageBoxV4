.PHONY: mb4026-types
mb4026-types:
	$(RUN) pnpm --filter @app/api --fail-if-no-match run typecheck
	$(RUN) pnpm exec tsc --noEmit -p apps/api/tsconfig.test.json
