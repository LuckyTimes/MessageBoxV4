"""Validate Platform's observed resources before opening a Telegram relay socket."""
import os
from pathlib import Path
import re
import stat
import sys

IPC = Path("/ipc/t107")
RELAY = "/usr/local/libexec/messagebox/relay.py"
RELAY_UID = 65534


def unavailable(reason):
    print(f"telegram_relay_unavailable:{reason}", file=sys.stderr)
    raise SystemExit(78)


def check_ipc():
    mounts = {}
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        fields = line.split()
        if fields[4] in ("/", str(IPC)):
            if fields[4] in mounts:
                unavailable("ipc")
            mounts[fields[4]] = fields[5].split(",")
    if "ro" not in mounts.get("/", ()) or "rw" not in mounts.get(str(IPC), ()):
        unavailable("ipc")
    info = IPC.lstat()
    if not stat.S_ISDIR(info.st_mode) or os.environ.get("TELEGRAM_RELAY_IPC_ID") != f"{info.st_dev}:{info.st_ino}":
        unavailable("ipc")
    return info


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ("init", "inner", "outer"):
        unavailable("role")
    role = sys.argv[1]
    info = check_ipc()
    if role == "init":
        if os.getuid() != 0:
            unavailable("role")
        if (info.st_uid, info.st_gid) == (0, 0):
            try:
                if any(IPC.iterdir()):
                    unavailable("ipc")
                IPC.chmod(0o700)
                os.chown(IPC, RELAY_UID, RELAY_UID)
            except PermissionError:
                # A concurrent initializer can already have transferred the volume.
                if IPC.lstat().st_uid != RELAY_UID:
                    raise
            info = IPC.lstat()
    if (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode)) != (RELAY_UID, RELAY_UID, 0o700):
        unavailable("ipc")
    if role == "init":
        return
    if os.getresuid() != (RELAY_UID,) * 3 or os.getresgid() != (RELAY_UID,) * 3:
        unavailable("role")
    inner = os.environ.get("TELEGRAM_RELAY_INNER_NETNS", "")
    outer = os.environ.get("TELEGRAM_RELAY_OUTER_NETNS", "")
    if inner == outer or not all(re.fullmatch(r"net:\[[1-9][0-9]*\]", ns) for ns in (inner, outer)):
        unavailable("namespace")
    if os.readlink("/proc/self/ns/net") != (inner if role == "inner" else outer):
        unavailable("namespace")
    os.umask(0o077)
    os.execv(sys.executable, [sys.executable, "-I", "-S", "-B", RELAY, role])


if __name__ == "__main__":
    try:
        main()
    except OSError:
        unavailable("resource")
