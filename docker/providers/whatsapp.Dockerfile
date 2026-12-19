# MB4-102 uses a verified offline context with source/, proxy/ and notices/.
# The named base override in the stage verifier supplies this exact local OCI child.
FROM docker.io/library/golang:1.26.5-bookworm@sha256:0d327c83532d3cdeeeebab56ce85962bf09cb89545355b10207c7771b0c3713f AS build
ARG SOURCE_DATE_EPOCH
ENV GOOS=linux GOARCH=amd64 GOAMD64=v1 CGO_ENABLED=0 GOTOOLCHAIN=local \
    GOENV=off GOWORK=off GOPROXY=file:///proxy GOSUMDB=off GOVCS=*:off \
    GOFLAGS=-mod=readonly GOMAXPROCS=2 HOME=/tmp GOCACHE=/tmp/build-cache GOPATH=/tmp/go
WORKDIR /src
RUN --network=none chown 65532:65532 /src && install -d -m 0755 /runtime-dirs && \
    install -d -m 0700 -o 65532 -g 65532 /out /runtime-dirs/state /runtime-dirs/api
COPY --chown=65532:65532 source/ /src/
COPY --from=provider-files whatsapp-community/gateway.patch whatsapp-community/lookup.patch whatsapp-community/community_*.go whatsapp-community/resolve_current.go /community/
COPY <<'GO' /tmp/whatsapp-entrypoint.go
package main

import (
	"fmt"
	"os"
	"syscall"
)

const (
	state = "/state"
	api = "/api"
	registry = "/run/secrets/whatsapp-bindings.json"
)

func deny(reason string) {
	fmt.Fprintln(os.Stderr, "runtime_unavailable:"+reason)
	os.Exit(78)
}

func readOnly(path string) bool {
	var filesystem syscall.Statfs_t
	// Linux ST_RDONLY is bit 0 of the statfs mount flags.
	return syscall.Statfs(path, &filesystem) == nil && filesystem.Flags&1 != 0
}

func privateDirectory(path string) os.FileInfo {
	info, err := os.Lstat(path)
	if err != nil || !info.IsDir() || info.Mode().Perm() != 0700 || readOnly(path) {
		deny("private_mount")
	}
	owner := info.Sys().(*syscall.Stat_t)
	if owner.Uid != 65532 || owner.Gid != 65532 {
		deny("private_mount")
	}
	return info
}

func main() {
	if len(os.Args) > 2 || (len(os.Args) == 2 && os.Args[1] != "--healthcheck") {
		deny("arguments")
	}
	if os.Geteuid() != 65532 || os.Getegid() != 65532 || !readOnly("/") {
		deny("runtime_identity")
	}
	if os.SameFile(privateDirectory(state), privateDirectory(api)) {
		deny("private_mount")
	}
	info, err := os.Lstat(registry)
	if err != nil || !info.Mode().IsRegular() || info.Size() == 0 ||
		info.Size() > 1048576 || !readOnly(registry) {
		deny("registry")
	}
	for _, name := range []string{
		"CONNECTOR_SERVICE_TOKENS", "CONNECTOR_SERVICE_TOKEN", "CONNECTOR_ALLOWED_ACCOUNTS",
	} {
		os.Unsetenv(name)
	}
	for name, value := range map[string]string{
		"CONNECTOR_STATE_DIR": state,
		"CONNECTOR_SOCKET_PATH": api + "/provider.sock",
		"CONNECTOR_SERVICE_TOKENS_FILE": registry,
	} {
		os.Setenv(name, value)
	}
	// The inherited descriptor fences the writer even if the controller dies during startup.
	if len(os.Args) == 1 {
		fd, err := syscall.Open(state, syscall.O_RDONLY|syscall.O_DIRECTORY|syscall.O_NOFOLLOW, 0)
		if err != nil || syscall.Flock(fd, syscall.LOCK_EX|syscall.LOCK_NB) != nil {
			deny("state_busy")
		}
	}
	if err := syscall.Exec("/whatsapp", append([]string{"/whatsapp"}, os.Args[1:]...), os.Environ()); err != nil {
		deny("exec")
	}
}
GO
USER 65532:65532
RUN --network=none --mount=type=tmpfs,target=/tmp/compile \
    --mount=type=bind,source=proxy,target=/proxy \
    set -eu; \
    export GOPATH=/tmp/compile/go GOCACHE=/tmp/compile/cache GOTMPDIR=/tmp/compile; \
    git apply --whitespace=error /community/gateway.patch; \
    git apply --whitespace=error /community/lookup.patch; \
    cp /community/community_*.go /community/resolve_current.go .; \
    test "$(go env GOVERSION)" = go1.26.5; \
    echo 'MB4-102 build environment'; \
    go env -json GOVERSION GOOS GOARCH GOAMD64 CGO_ENABLED GOTOOLCHAIN GOENV GOWORK GOPROXY GOSUMDB GOFLAGS; \
    echo 'MB4-102 module graph'; \
    go list -m all; \
    echo 'MB4-102 module edges'; \
    go mod graph; \
    echo 'MB4-102 verify modules'; \
    go mod download; \
    go mod verify; \
    go build -trimpath -buildvcs=false -o /out/whatsapp .; \
    go build -trimpath -buildvcs=false -o /out/whatsapp-entrypoint /tmp/whatsapp-entrypoint.go; \
    echo 'MB4-102 private hook types'; \
    go doc -u github.com/polymorfa/hypermeow.Client | grep -E 'nodeHandlers[[:space:]]+map\[string\]nodeHandler$'; \
    go doc -u github.com/polymorfa/hypermeow.nodeHandler | grep -Fx 'type nodeHandler func(ctx context.Context, node *waBinary.Node)'; \
    go doc -u github.com/purpshell/meowcaller.Client | grep -E 'eng[[:space:]]+\*engine$'; \
    go doc -u github.com/purpshell/meowcaller.engine | grep -E 'rawCallHookErr[[:space:]]+error$'; \
    go version -m /out/whatsapp /out/whatsapp-entrypoint

FROM scratch
ARG SOURCE_DATE_EPOCH
LABEL org.opencontainers.image.title="MessageBox WhatsApp runtime" \
      org.opencontainers.image.version="MB4-131-cap108" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5"
COPY --from=build /out/whatsapp /out/whatsapp-entrypoint /
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=build /usr/local/go/LICENSE /usr/local/go/PATENTS /usr/share/doc/messagebox-whatsapp/go/
COPY --from=build /usr/share/doc/ca-certificates/copyright /usr/share/doc/messagebox-whatsapp/ca-certificates/copyright
COPY notices/ /usr/share/doc/messagebox-whatsapp/
COPY --from=provider-files THIRD_PARTY_NOTICES.md /usr/share/doc/messagebox-whatsapp/runtime-notices.md
COPY --from=build /runtime-dirs/ /
USER 65532:65532
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=5s --timeout=4s --start-period=5s --retries=3 \
    CMD ["/whatsapp-entrypoint", "--healthcheck"]
ENTRYPOINT ["/whatsapp-entrypoint"]
