# Shared dependency caches

One instance per machine, used by every project created from this template.

| Service           | Port              | Caches                           | Used by                                  |
|-------------------|-------------------|----------------------------------|------------------------------------------|
| `verdaccio`       | 4873              | npm packages (metadata + tarballs)| tools container, Docker builds (`NPM_REGISTRY`) |
| `registry-mirror` | 127.0.0.1:5000    | Docker Hub images (`docker.io/*`)| Docker daemon (`registry-mirrors`)       |

## Start / stop

```bash
make cache-up       # from any project root (or: docker compose -f infra/cache/compose.yaml up -d)
make cache-status
make cache-down     # data is kept in volumes devcache_verdaccio-storage / devcache_registry-storage
```

Tip: keep one copy of `infra/cache` outside projects (e.g. `~/devcache`) if you work on many projects;
the compose project name `devcache` prevents duplicates either way.

## One-time Docker daemon setup (Docker Hub mirror)

**Linux (Docker Engine):** merge `daemon.json.example` into `/etc/docker/daemon.json`, then
`sudo systemctl restart docker`. Check: `docker info | grep -A1 "Registry Mirrors"`.

**Docker Desktop (macOS/Windows):** Settings → Docker Engine → add the same keys, but use
`http://host.docker.internal:5000` in `registry-mirrors` and `host.docker.internal:5000` in `insecure-registries`. Apply & restart.

Restart the cache stack after a daemon restart if it is not up (`restart: unless-stopped` normally handles it).

## Gotchas

- The daemon mirror covers **only Docker Hub**. Images from `ghcr.io`, `quay.io`, `gcr.io` bypass it → prefer Docker Hub images.
- If the mirror is down, Docker falls back to Docker Hub automatically (slower, rate-limited).
- BuildKit with the default `docker` driver uses the daemon mirror. A custom `docker buildx create` builder
  (`docker-container` driver) does NOT — configure `buildkitd.toml` mirrors or use the default builder.
- Docker Hub anonymous pulls are rate-limited per IP. To authenticate the mirror, uncomment `environment`
  in `infra/cache/compose.yaml` and export `DOCKERHUB_USERNAME` + `DOCKERHUB_TOKEN`. Anyone who can reach the mirror then pulls
  with your identity → keep it on 127.0.0.1.
- Verdaccio port 4873 is published on all interfaces because containers reach it through `host-gateway`.
  Registration is disabled; on shared networks set `CACHE_BIND=<docker0 IP, usually 172.17.0.1>` (Linux) or firewall it.
- First install of a new package goes to npmjs; later installs (any project) are local. Tarballs are kept forever;
  metadata refreshes every 30 min (`maxage`).
- Clearing caches: `docker volume rm devcache_verdaccio-storage devcache_registry-storage` (after `make cache-down`).
