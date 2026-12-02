# 0007. Minimal on-demand testing

- Status: Accepted
- Date: 2026-10-29

## Context
- Agents (notably Codex) over-produce tests and run full suites, burning usage limits and time.
- MVP code changes fast; most tests would be rewritten before they pay off.
- Strict types + lint + layered design already catch most defects early.

## Decision
- Tests only when the task asks, plus one regression test per bug fix.
- Default done-gate: `make check` (lint + typecheck).
- Targeted runs only; full suite only on request or when shared code changes (ask first).
- Vitest is the runner when tests exist.

## Alternatives considered
- TDD / coverage thresholds — valuable for stable products, too costly for hypothesis testing.

## Consequences
- Positive: lower cost per task, faster iterations.
- Negative: regressions possible in untested flows → manual demo check before sharing the tunnel URL.
- Revisit when the product passes validation (new ADR raising the bar).
