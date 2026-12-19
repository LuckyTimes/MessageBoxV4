"""MAX fixed-peer datagram transport. No payloads or keys are logged."""
from __future__ import annotations

import argparse
import errno
import fcntl
import os
from pathlib import Path
import selectors
import signal
import socket
import stat
import time

MAX_DATAGRAM = 65507
IPC = Path("/ipc/max112")
WG = ("127.0.0.1", 51885)
INNER = ("127.0.0.1", 51884)
REMOTE = ("185.246.220.240", 51883)
RETRY_ERRORS = {errno.EAGAIN, errno.ENOBUFS, errno.ENOENT, errno.ECONNREFUSED,
                errno.ENETUNREACH, errno.EHOSTUNREACH, errno.EINTR}


class OwnedSocket:
    """Lifetime flock proves stale-path ownership even following SIGKILL."""
    def __init__(self, directory: Path, name: str):
        self.path = directory / (name + ".sock")
        self.lock_path = directory / (name + ".lock")
        self.lock = -1
        self.sock: socket.socket | None = None
        self.identity: tuple[int, int] | None = None

    @staticmethod
    def identity_of(path: Path) -> tuple[int, int]:
        info = path.lstat()
        if not stat.S_ISSOCK(info.st_mode) or info.st_uid != os.geteuid():
            raise RuntimeError("refusing unowned or non-socket IPC path")
        return info.st_dev, info.st_ino

    def __enter__(self) -> socket.socket:
        directory = self.path.parent.lstat()
        if (not stat.S_ISDIR(directory.st_mode) or directory.st_uid != os.geteuid()
                or stat.S_IMODE(directory.st_mode) != 0o700):
            raise RuntimeError("IPC directory must be owned mode 0700")
        self.lock = os.open(self.lock_path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
        info = os.fstat(self.lock)
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid()
                or info.st_nlink != 1 or stat.S_IMODE(info.st_mode) != 0o600):
            os.close(self.lock)
            self.lock = -1
            raise RuntimeError("unsafe IPC lock")
        try:
            fcntl.flock(self.lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            if os.path.lexists(self.path):
                previous = self.identity_of(self.path)
                if self.identity_of(self.path) != previous:
                    raise RuntimeError("IPC inode changed")
                self.path.unlink()
            self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
            self.sock.bind(str(self.path))
            self.identity = self.identity_of(self.path)
            os.chmod(self.path, 0o600)
            self.sock.setblocking(False)
            self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 262144)
            self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 262144)
            return self.sock
        except BaseException:
            self.__exit__(None, None, None)
            raise

    def __exit__(self, *_: object) -> None:
        if self.sock is not None:
            self.sock.close()
        try:
            if self.identity is not None and self.identity_of(self.path) == self.identity:
                self.path.unlink()
        except FileNotFoundError:
            pass
        finally:
            if self.lock >= 0:
                os.close(self.lock)
                self.lock = -1


def receive(sock: socket.socket, expected: object | None) -> bytes | None:
    data, _ancillary, flags, peer = sock.recvmsg(MAX_DATAGRAM)
    if flags & socket.MSG_TRUNC or not data or len(data) > MAX_DATAGRAM:
        return None
    if expected is not None and peer != expected:
        return None
    return data


def run(mode: str, directory: Path = IPC, *, inner: tuple[str, int] = INNER,
        wg: tuple[str, int] = WG, remote: tuple[str, int] = REMOTE) -> None:
    if mode not in ("inner", "outer"):
        raise ValueError("unknown relay role")
    stopped = False

    def stop(_signum: int, _frame: object) -> None:
        nonlocal stopped
        stopped = True

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    other = str(directory / ("outer.sock" if mode == "inner" else "inner.sock"))
    with OwnedSocket(directory, mode) as unix, socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as udp:
        udp.setblocking(False)
        udp.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 262144)
        udp.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 262144)
        if mode == "inner":
            udp.bind(inner)
        else:
            udp.connect(remote)  # Kernel rejects packets from any other endpoint.
        with selectors.DefaultSelector() as selector:
            selector.register(unix, selectors.EVENT_READ, "unix")
            selector.register(udp, selectors.EVENT_READ, "udp")
            retry_at = 0.0
            backoff = 0.05
            while not stopped:
                delay = retry_at - time.monotonic()
                if delay > 0:
                    time.sleep(min(delay, 0.25))
                    continue
                for key, _mask in selector.select(0.25):
                    try:
                        expected = other if key.data == "unix" else (wg if mode == "inner" else remote)
                        data = receive(key.fileobj, expected)
                        if data is None:
                            continue
                        if key.data == "udp":
                            count = unix.sendto(data, other)
                        elif mode == "inner":
                            count = udp.sendto(data, wg)
                        else:
                            count = udp.send(data)
                        if count != len(data):
                            raise RuntimeError("partial datagram send")
                        backoff = 0.05
                    except OSError as error:
                        if error.errno not in RETRY_ERRORS:
                            raise
                        # No user-space queue or replay: one failed datagram is dropped.
                        retry_at = time.monotonic() + backoff
                        backoff = min(2.0, backoff * 2)
                        break


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=("inner", "outer"))
    run(parser.parse_args().role)
