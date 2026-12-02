.PHONY: mb4020-types
mb4020-types:
	$(RUN) pnpm --filter @app/api --fail-if-no-match run typecheck
	$(RUN) pnpm exec tsc --noEmit -p apps/api/tsconfig.test.json
