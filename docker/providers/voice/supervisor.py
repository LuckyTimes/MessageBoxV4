"""Serve the existing private Media socket. Docker is accessible only to this supervisor."""

import asyncio
import fcntl
import hashlib
import os
from pathlib import Path
import re
import signal
import struct
import socket
import time

from bundle import reviewed_bundle
from container import WorkerContainers, private_dir, private_file, remove_socket

LIMITS = {b"/whatsapp": 16 * 1024**2, b"/telegram": 20 * 1024**2, b"/max": 20 * 1024**2}
JOB = re.compile(rb"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}:[1-9][0-9]{0,9}")


async def headers(reader):
    block = await reader.readuntil(b"\r\n\r\n")
    lines = block[:-4].split(b"\r\n")
    fields = {}
    for line in lines[1:]:
        key, value = line.split(b":", 1)
        key = key.lower()
        if key in fields:
            raise ValueError("Duplicate Voice header")
        fields[key] = value.strip()
    if b"transfer-encoding" in fields or not fields.get(b"content-length", b"").isdigit():
        raise ValueError("Invalid Voice framing")
    return lines[0], fields


async def request(reader):
    line, fields = await headers(reader)
    method, path, version = line.split(b" ")
    declared = int(fields[b"content-length"])
    identity = fields.get(b"x-voice-job", b"")
    maximum = LIMITS.get(path, 0)
    if (method != b"POST" or version != b"HTTP/1.1" or not 0 < declared <= maximum
            or not JOB.fullmatch(identity)):
        raise ValueError("Invalid private Voice request")
    head = (line + b"\r\nConnection: close\r\nHost: localhost\r\nContent-Length: "
            + str(declared).encode() + b"\r\nX-Voice-Job: " + identity + b"\r\n\r\n")
    return maximum, declared, head


def error_response(status):
    return b"HTTP/1.1 " + status + b"\r\nConnection: close\r\nContent-Length: 0\r\n\r\n"


async def worker_reply(reader, maximum):
    line, fields = await headers(reader)
    declared = int(fields[b"content-length"])
    if line.split(b" ", 2)[1] != b"200":
        status = line.split(b" ", 2)[1]
        if status not in (b"422", b"429", b"504", b"409", b"503") or declared != 0:
            raise OSError("Invalid Voice worker error")
        return error_response(status + b" Voice"), b""
    if not 0 < declared <= maximum:
        raise OSError("Invalid Voice worker response")
    safe = [b"HTTP/1.1 200 OK", b"connection: close"]
    for key in (b"content-length", b"content-type", b"x-voice-duration", b"x-voice-job"):
        safe.append(key + b": " + fields[key])
    return b"\r\n".join(safe) + b"\r\n\r\n", await reader.readexactly(declared)


async def exchange(client, upstream, size, head, maximum):
    reader, writer = upstream
    try:
        writer.write(head)
        while size:
            chunk = await client.readexactly(min(size, 65536))
            size -= len(chunk)
            writer.write(chunk)
            await writer.drain()
        reply = asyncio.create_task(worker_reply(reader, maximum))
        disconnect = asyncio.create_task(client.read(1))
        try:
            await asyncio.wait((reply, disconnect), return_when=asyncio.FIRST_COMPLETED)
            if disconnect.done():
                raise ConnectionError("Media client disconnected")
            return reply.result()
        finally:
            for task in (reply, disconnect):
                task.cancel()
            await asyncio.gather(reply, disconnect, return_exceptions=True)
    finally:
        writer.close()


class Supervisor:
    def __init__(self, workers, stop):
        self.workers = workers
        self.stop = stop
        self.free = {0, 1}
        self.tasks = set()
        self.quarantined = False

    def accept(self, client, writer):
        peer = writer.get_extra_info("socket").getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12)
        if struct.unpack("3i", peer)[1] != 1000 or not self.free or self.stop.is_set():
            writer.write(error_response(b"429 Busy"))
            writer.close()
            return
        slot = self.free.pop()
        task = asyncio.create_task(self.job(slot, client, writer))
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)

    async def job(self, slot, client, writer):
        hard_ns = time.monotonic_ns() + 30_000_000_000
        # Docker cleanup can outlive a stalled daemon. End the client request at its deadline
        # and retain the slot until its worker has been accounted for.
        close_at_deadline = asyncio.get_running_loop().call_later(30, writer.transport.abort)
        reply = error_response(b"503 Unavailable"), b""
        allocated = False
        try:
            async with asyncio.timeout(27):
                async with asyncio.timeout(3):
                    maximum, size, head = await request(client)
                allocated = True
                upstream = await self.workers.start(slot, maximum, hard_ns)
                reply = await exchange(client, upstream, size, head, maximum)
        except (ValueError, KeyError, asyncio.LimitOverrunError):
            reply = error_response(b"422 Invalid"), b""
        except TimeoutError:
            reply = error_response(b"504 Timeout"), b""
        except (ConnectionError, OSError, asyncio.IncompleteReadError):
            pass
        finally:
            try:
                if allocated:
                    try:
                        await self.workers.reap(slot)
                    except (TimeoutError, OSError, ValueError):
                        self.quarantined = True
                        self.stop.set()
                if time.monotonic_ns() >= hard_ns:
                    reply = error_response(b"504 Timeout"), b""
                if not self.stop.is_set():
                    writer.writelines(reply)
                    async with asyncio.timeout(max(0, (hard_ns - time.monotonic_ns()) / 1e9)):
                        await writer.drain()
            except (TimeoutError, ConnectionError):
                pass
            finally:
                close_at_deadline.cancel()
                writer.close()
                self.free.add(slot)


async def serve(bundle, state, media):
    paths = (bundle, state, media)
    if len(set(paths)) != 3 or any(left in right.parents for left in paths for right in paths):
        raise ValueError("Voice bundle, state and media require separate directories")
    private_dir(bundle)
    private_dir(media)
    private_dir(state, create=True)
    mounts, guard = reviewed_bundle(bundle)
    endpoint = media / ".voice-worker"
    private_dir(endpoint, create=True)
    lock = private_file(state / "supervisor.lock")
    endpoint_lock = private_file(endpoint / "supervisor.lock")
    try:
        for fd in (lock, endpoint_lock):
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        binding = hashlib.sha256(os.fsencode(state)).hexdigest().encode()
        recorded = os.pread(endpoint_lock, 65, 0)
        if recorded and recorded != binding:
            raise ValueError("This Media endpoint belongs to another Voice state directory")
        if not recorded:
            os.pwrite(endpoint_lock, binding, 0)
            os.fsync(endpoint_lock)
        workers = WorkerContainers(state, lock, mounts, guard)
        for slot in range(2):
            await workers.reap(slot)
        remove_socket(endpoint / "job.sock")
        loop = asyncio.get_running_loop()
        stop = asyncio.Event()
        for sig in (signal.SIGTERM, signal.SIGINT):
            loop.add_signal_handler(sig, stop.set)
        supervisor = Supervisor(workers, stop)
        # Bind relative to the private directory so the project path need not fit sockaddr_un.
        os.chdir(endpoint)
        async with await asyncio.start_unix_server(supervisor.accept, "job.sock", limit=8192,
                                                  backlog=2) as server:
            Path("job.sock").chmod(0o600)
            print("Voice supervisor ready", guard, flush=True)
            await stop.wait()
            server.close()
            pending = tuple(supervisor.tasks)
            for task in pending:
                task.cancel()
            await asyncio.gather(*pending, return_exceptions=True)
        for slot in range(2):
            await workers.reap(slot)
        remove_socket(Path("job.sock"))
        if supervisor.quarantined:
            raise OSError("Unable to confirm Voice worker cleanup")
    finally:
        os.close(endpoint_lock)
        os.close(lock)


if __name__ == "__main__":
    os.umask(0o077)
    if os.getuid() != 1000 or os.getgid() != 1000:
        raise SystemExit("Voice supervisor requires uid/gid 1000")
    paths = [Path(os.environ[key]).absolute() for key in ("VOICE_BUNDLE", "VOICE_STATE", "MEDIA_ROOT")]
    asyncio.run(serve(*paths))
