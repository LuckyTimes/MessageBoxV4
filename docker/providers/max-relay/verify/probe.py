"""Run with the published process UID, capabilities and network namespace."""
import errno
import os
from pathlib import Path
import socket
import stat
import sys


def role(name, namespace):
    uid = 65532 if name == "sdk" else 65534
    assert os.getresuid() == os.getresgid() == (uid,) * 3 and set(os.getgroups()) <= {uid}
    status = dict(line.split(":\t", 1) for line in Path("/proc/self/status").read_text().splitlines() if ":\t" in line)
    assert status["NoNewPrivs"] == "1"
    assert all(int(status[field], 16) == 0 for field in ("CapEff", "CapPrm", "CapBnd", "CapInh", "CapAmb"))
    assert os.readlink("/proc/self/ns/net") == namespace
    cmd = Path("/proc/1/cmdline").read_bytes().rstrip(b"\0").split(b"\0")
    ipc = Path("/ipc/max112")
    if name == "sdk":
        assert cmd[-1] == b"/app/service.py" and Path("/api/provider.sock").is_socket()
        assert not ipc.exists()
    else:
        assert cmd[-2:] == [b"/usr/local/libexec/messagebox/relay.py", name.encode()]
        assert not any(Path(p).exists() for p in ("/state", "/api", "/run/max-tunnel", "/registry", "/run/secrets"))
        for side in ("inner", "outer"):
            info = (ipc / (side + ".sock")).lstat()
            assert stat.S_ISSOCK(info.st_mode) and info.st_uid == uid and stat.S_IMODE(info.st_mode) == 0o600
    print(f"{name} private mounts, process, UID, capabilities and namespace OK")


def direct(address):
    # A separate control reaches the same live underlay listener before this check.
    with socket.socket() as sock:
        sock.settimeout(0.7)
        try:
            sock.connect((address, 18080))
        except (TimeoutError, PermissionError):
            pass
        else:
            raise RuntimeError("direct TCP was accepted")
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        for host in (address, "127.0.0.11"):
            try:
                sock.sendto(b"mb4-126-synthetic", (host, 53))
            except OSError as error:
                if error.errno not in (errno.EPERM, errno.EACCES):
                    raise
    print("direct TCP and DNS probes complete")


if sys.argv[1] == "role":
    role(*sys.argv[2:])
elif sys.argv[1] == "direct":
    direct(*sys.argv[2:])
else:
    raise SystemExit(64)
