#!/bin/sh
set -eu

zstd_version=1.5.7+dfsg-1+deb13u1
shadow_version=1:4.17.4-2+deb13u1
set -- "libzstd1=$zstd_version" "login.defs=$shadow_version" "passwd=$shadow_version"
if [ "$(dpkg-query -W -f='${db:Status-Status}' zstd 2>/dev/null)" = installed ]; then
    set -- "$@" "zstd=$zstd_version"
fi

sources=$(mktemp /tmp/mb4-security.XXXXXX)
trap 'rm -f "$sources"' EXIT
printf '%s\n' 'deb [signed-by=/usr/share/keyrings/debian-archive-keyring.pgp] http://deb.debian.org/debian-security trixie-security main' > "$sources"
chmod 0644 "$sources"

apt_security() {
    apt-get -o "Dir::Etc::sourcelist=$sources" -o Dir::Etc::sourceparts=- "$@"
}

apt_security -o APT::Update::Error-Mode=any update
DEBIAN_FRONTEND=noninteractive apt_security install -y --no-install-recommends --no-remove --only-upgrade "$@"
for package do
    test "$(dpkg-query -W -f='${Version}' "${package%%=*}")" = "${package#*=}"
done
rm -rf /var/lib/apt/lists/*
