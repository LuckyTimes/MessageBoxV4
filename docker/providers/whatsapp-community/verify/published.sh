#!/bin/sh
set -eu
inputs=$1
manifest=$2
go_child=$3
parent=${4:-"$PWD/.cache/messagebox-v4/MB4-131"}
overlay=$PWD/docker/providers/whatsapp-community
go_image=docker.io/library/golang:1.26.5-bookworm@"$go_child"
(
	cd -- "$inputs"
	printf '%s  INPUTS.sha256\n' "$manifest" | sha256sum --strict -c
	test -z "$(find . ! -type d ! -type f -print)"
	test "$(find . -type f | wc -l)" -eq "$(($(wc -l < INPUTS.sha256) + 1))"
	sha256sum --strict --quiet -c INPUTS.sha256
)
test "$(docker image inspect --platform linux/amd64 --format '{{.Id}}' "$go_image")" = "$go_child"
mkdir -p -- "$parent"
work=$(mktemp -d -- "$parent/native.XXXXXXXX")
cid=
cleanup() {
	rc=$?
	trap - EXIT
	if [ -n "$cid" ]; then docker rm -v "$cid" >/dev/null || rc=1; fi
	rm -f -- "$work/whatsapp"
	rmdir -- "$work" || rc=1
	exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
image=$(docker compose --env-file /dev/null --project-name mb4-131-source -f compose.yaml config --images whatsapp)
test "$(docker image inspect --platform linux/amd64 --format '{{.Id}}' "$image")" = "${image##*@}"
cid=$(docker create --pull=never --platform linux/amd64 --network none --read-only "$image")
docker cp "$cid:/whatsapp" "$work/whatsapp"
printf 'runtime %s\n' "$image"
sha256sum -- "$work/whatsapp"

docker run --rm --pull=never --platform linux/amd64 --network none --user "$(id -u):$(id -g)" \
	--read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 256 --cpus 2 --memory 7g \
	--tmpfs "/scratch:rw,exec,nosuid,nodev,size=4g,uid=$(id -u),gid=$(id -g)" \
	-v "$inputs/source:/original:ro" -v "$inputs/proxy:/proxy:ro" -v "$overlay:/overlay:ro" -v "$work/whatsapp:/published:ro" \
	-e CGO_ENABLED=0 -e GOOS=linux -e GOARCH=amd64 -e GOAMD64=v1 -e GOTOOLCHAIN=local -e GOENV=off -e GOWORK=off \
	-e GOPROXY=file:///proxy -e GOSUMDB=off -e 'GOVCS=*:off' -e GOFLAGS=-mod=readonly -e GOMAXPROCS=2 \
	-e GOCACHE=/scratch/cache -e GOPATH=/scratch/go -e TMPDIR=/scratch/tmp -e HOME=/scratch \
	"$go_image" /bin/sh -ec '
	test "$(go env GOVERSION)" = go1.26.5
	mkdir -p /scratch/src "$TMPDIR"
	cp -R /original/. /scratch/src/
	cd /scratch/src
	git apply --whitespace=error /overlay/gateway.patch
	git apply --whitespace=error /overlay/lookup.patch
	cp /overlay/community_*.go /overlay/resolve_current.go .
	go build -trimpath -buildvcs=false -o /scratch/whatsapp .
	go mod verify
	cmp /published /scratch/whatsapp
	printf "%s\n" "Independent build matches the shipped executable byte for byte"
	cp /overlay/verify/*_test.go .
	go test -trimpath -buildvcs=false -count=1 -v -run "^(TestCommunityWire|TestHierarchy|TestPrivateUnixListener|TestAuthenticationAndAccountBinding|TestInboundConversationAndAuthor)" .
'
