# 0009. Demo via Cloudflare Quick Tunnel

- Status: Accepted
- Date: 2026-10-29

## Context
- Need to show an MVP to people outside the local network without deploying.

## Decision
- `tunnel` service (profile `tunnel`) runs `cloudflare/cloudflared` with `tunnel --no-autoupdate --url http://web:5173`
  (or `http://web:8080` in demo mode). No account required; URL printed in logs (`make tunnel`).
- Optional access restriction: `--allowed-mail` from `TUNNEL_ALLOWED_MAIL` (cloudflared ≥ 2026.9.3).
- Vite `server.allowedHosts` includes `.trycloudflare.com`.

## Alternatives considered
- ngrok — account/limits; Cloudflare quick tunnel is free and accountless.
- Named Cloudflare tunnel — stable hostname, needs account + domain; use when demos become regular (new ADR).

## Consequences
- Positive: one command to share; nothing exposed when stopped.
- Negative: random URL each time, no SSE, ~200 concurrent requests, no uptime guarantee.
