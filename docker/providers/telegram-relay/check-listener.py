"""Check that the assigned worker owns the TCP listener in its holder namespace."""
from pathlib import Path
import os
import socket
import sys


def worker_listens(address):
    # /proc/net/tcp represents IPv4 addresses in native byte order.
    expected = {socket.inet_aton(address)[::-1].hex().upper(), "00000000"}
    listeners = set()
    for line in Path("/proc/net/tcp").read_text().splitlines()[1:]:
        fields = line.split()
        host, port = fields[1].split(":")
        if host in expected and int(port, 16) == 8080 and fields[3] == "0A":
            listeners.add("socket:[" + fields[9] + "]")
    for fd in Path("/proc/1/fd").iterdir():
        try:
            if os.readlink(fd) in listeners:
                return True
        except FileNotFoundError:
            # Connections can close while the worker's descriptors are enumerated.
            continue
    return False


if __name__ == "__main__":
    sys.exit(0 if worker_listens(sys.argv[1]) else 1)
