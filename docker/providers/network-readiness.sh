#!/bin/sh
# Run in the platform-selected worker/SDK container before starting its launcher.
set -eu

exec python3 -I -S -B - "$@" <<'PY'
import ipaddress
import json
import math
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import time

ROLE_PROFILES = {
    "telegram": (10001, Path("/run/t107"), "public/status.json", 8),
    "max": (65532, Path("/run/max-tunnel"), "status.json", 15),
}
NETNS = "/proc/self/ns/net"
RESOLVER = Path("/etc/resolv.conf")
LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", re.ASCII)


def role_ok(uid):
    status = dict(line.split(":\t", 1) for line in
                  Path("/proc/self/status").read_text().splitlines() if ":\t" in line)
    caps = ("CapInh", "CapPrm", "CapEff", "CapBnd", "CapAmb")
    return (os.getresuid() == os.getresgid() == (uid, uid, uid)
            and set(os.getgroups()) <= {uid}
            and status.get("NoNewPrivs") == "1"
            and all(int(status[key], 16) == 0 for key in caps))


def mounts_ok(status_dir):
    needed = {"/", str(status_dir), str(RESOLVER)}
    found = set()
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        fields = line.split()
        target, options = fields[4], fields[5].split(",")
        if target.startswith(f"{status_dir}/"):
            return False
        if target in needed:
            if "ro" not in options or target in found:
                return False
            found.add(target)
    return found == needed


def regular_file(path, limit, *, trusted=False):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("invalid file")
        if trusted and (info.st_uid != 0 or info.st_mode & 0o022 or info.st_nlink != 1):
            raise ValueError("untrusted status file")
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError("oversized file")
    return data


def status_file(path, directory):
    for parent in {directory, path.parent}:
        info = parent.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
            raise ValueError("invalid status directory")
    return regular_file(path, 4096, trusted=True)


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("duplicate status fields")
    return fields


def age_ok(age, maximum):
    return type(age) in (int, float) and math.isfinite(age) and 0 <= age <= maximum


def read_status(provider, directory, filename, ttl):
    status = json.loads(status_file(directory / filename, directory),
                        object_pairs_hook=unique_fields)
    if not isinstance(status, dict) or status.get("isolated") is not True or status.get("ready") is not True:
        raise ValueError("network unavailable")
    namespace = os.readlink(NETNS)
    if provider == "telegram":
        stamp = status["updated_monotonic"]
        handshake = status["handshake_age"]
        age = time.monotonic() - stamp if type(stamp) in (int, float) else -1
        boot = Path("/proc/sys/kernel/random/boot_id").read_text().strip()
        generation = status["generation"]
        if (type(status["version"]) is int and status["version"] == 1
                and type(status["netns"]) is int and status["netns"] == os.stat(NETNS).st_ino
                and status["boot_id"] == boot and isinstance(generation, str)
                and re.fullmatch(r"[0-9a-f]{32}", generation)
                and age_ok(age, ttl) and age_ok(handshake, 180) and handshake + age <= 180):
            return namespace, generation
    else:
        stamp = status["updated_at"]
        age = time.time() - stamp if type(stamp) in (int, float) else -1
        if (age_ok(age, ttl) and status["network_namespace"] == namespace
                and status_file(directory / "isolated", directory) == namespace.encode("ascii")):
            return namespace, None
    raise ValueError("stale or foreign network")


def resolver_ok(resolver, name):
    address = ipaddress.IPv4Address(resolver)
    if address.is_loopback or address.is_link_local or not 0 < address.packed[0] < 224:
        return False
    labels = name.removesuffix(".").lower().split(".")
    if (len(name.removesuffix(".")) > 253 or len(labels) < 2
            or not all(LABEL.fullmatch(label) for label in labels)
            or not any("a" <= char <= "z" for char in labels[-1])):
        return False
    config = regular_file(RESOLVER, 4096).decode()
    directives = [line.split("#", 1)[0].split() for line in config.splitlines()]
    if [parts for parts in directives if parts and parts[0] == "nameserver"] != [["nameserver", str(address)]]:
        return False
    hosts_services = [
        line.split("#", 1)[0].split(":", 1)[1].split()
        for line in regular_file(Path("/etc/nsswitch.conf"), 16384).decode().splitlines()
        if line.split(":", 1)[0].strip() == "hosts" and ":" in line
    ]
    if hosts_services not in ([["files", "dns"]], [["dns"]]):
        return False
    aliases = (
        alias.rstrip(".").lower()
        for line in regular_file(Path("/etc/hosts"), 16384).decode().splitlines()
        for alias in line.split("#", 1)[0].split()[1:]
    )
    return ".".join(labels) not in aliases


def dns_ok(name, timeout):
    result = subprocess.run(
        [sys.executable, "-I", "-S", "-B", "-c",
         "import socket, sys; socket.getaddrinfo(sys.argv[1], 0, socket.AF_INET, socket.SOCK_STREAM)",
         name.removesuffix(".") + "."],
        env={}, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        timeout=timeout, check=False,
    )
    return result.returncode == 0


def readiness(args):
    if len(args) != 3 or args[0] not in ROLE_PROFILES:
        return "profile"
    provider, resolver, name = args
    uid, directory, filename, ttl = ROLE_PROFILES[provider]
    phase = "role"
    try:
        if not role_ok(uid):
            return phase
        phase = "mount"
        if not mounts_ok(directory):
            return phase
        if provider == "max" and os.environ.get("CONNECTOR_TUNNEL_STATUS_FILE") != str(directory / filename):
            return phase
        phase = "namespace"
        for scope in ("all", "default"):
            if Path(f"/proc/sys/net/ipv6/conf/{scope}/disable_ipv6").read_text().strip() != "1":
                return phase
        phase = "status"
        identity = read_status(provider, directory, filename, ttl)
        phase = "dns"
        if not resolver_ok(resolver, name) or not dns_ok(name, ttl):
            return phase
        phase = "status"
        if read_status(provider, directory, filename, ttl) != identity:
            return phase
    except (OSError, ValueError, KeyError, TypeError, OverflowError, RecursionError, subprocess.SubprocessError):
        return phase
    return None


reason = readiness(sys.argv[1:])
if reason:
    print(f"network_unavailable:{reason}", file=sys.stderr)
    raise SystemExit(78)
print("network_ready")
PY
