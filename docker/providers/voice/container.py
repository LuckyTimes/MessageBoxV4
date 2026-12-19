"""One private PID 1 Voice worker per occupied supervisor slot."""

import asyncio
import hashlib
import os
import stat
import uuid

from bundle import DOCKER, ENTRY, PROFILE


def private_dir(path, create=False):
    if create:
        path.mkdir(mode=0o700, exist_ok=True)
    value = path.lstat()
    if (path.resolve() != path or not stat.S_ISDIR(value.st_mode) or value.st_uid != 1000
            or value.st_gid != 1000 or stat.S_IMODE(value.st_mode) != 0o700):
        raise ValueError("Expected private Voice directory")


def private_file(path):
    fd = os.open(path, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_CLOEXEC, 0o600)
    value = os.fstat(fd)
    if (not stat.S_ISREG(value.st_mode) or value.st_uid != 1000 or value.st_gid != 1000
            or stat.S_IMODE(value.st_mode) != 0o600 or value.st_nlink != 1):
        os.close(fd)
        raise ValueError("Expected private Voice lock")
    return fd


def remove_socket(path):
    try:
        mode = path.lstat().st_mode
    except FileNotFoundError:
        return
    if not stat.S_ISSOCK(mode):
        raise ValueError("Unexpected entry at Voice socket")
    path.unlink()


class WorkerContainers:
    def __init__(self, state, lock, mounts, guard):
        self.state = state
        self.lock = lock
        self.mounts = mounts
        self.guard = guard
        instance = hashlib.sha256(os.fsencode(state)).hexdigest()[:32]
        self.prefix = "mb4-voice-" + instance
        self.label = "messagebox.voice.instance=" + instance
        locks = state / "locks"
        private_dir(locks, create=True)
        for slot in range(2):
            os.close(private_file(locks / f"voice-slot-{slot}.lock"))
            private_dir(self.ipc(slot), create=True)

    def ipc(self, slot):
        return self.state / f"ipc-{slot}"

    async def _invoke(self, args):
        child = await asyncio.create_subprocess_exec(*DOCKER, *args, pass_fds=(self.lock,),
                                                    stdout=asyncio.subprocess.PIPE)
        try:
            output, _ = await child.communicate()
        except asyncio.CancelledError:
            # Only read-only container listings may be cancelled.
            if child.returncode is None:
                try:
                    child.kill()
                except ProcessLookupError:
                    pass
            await child.wait()
            raise
        if child.returncode != 0:
            raise OSError("Voice container operation failed: " + args[0])
        return output.decode("ascii").strip()

    async def docker(self, *args, timeout=6):
        if args[0] == "ps":
            async with asyncio.timeout(timeout):
                return await self._invoke(args)
        # Docker may publish a create/start after its client disconnects. Keep both
        # the slot and the inherited lock until the daemon has answered the client.
        command = asyncio.create_task(self._invoke(args))
        settled = asyncio.gather(command, return_exceptions=True)
        try:
            async with asyncio.timeout(timeout):
                return await asyncio.shield(command)
        finally:
            cancelled = False
            while not settled.done():
                try:
                    await asyncio.shield(settled)
                except asyncio.CancelledError:
                    cancelled = True
            if cancelled:
                raise asyncio.CancelledError

    async def reap(self, slot):
        name = f"{self.prefix}-{slot}"
        filters = ("--filter", "label=" + self.label, "--filter", "name=^/" + name + "$")
        ids = (await self.docker("ps", "-aq", "--no-trunc", *filters)).splitlines()
        for container in ids:
            await self.docker("rm", "--force", container)
        if await self.docker("ps", "-aq", *filters):
            raise OSError("Voice container still present")
        remove_socket(self.ipc(slot) / "worker.sock")

    async def start(self, slot, maximum, hard_ns):
        name = f"{self.prefix}-{slot}"
        locks = self.state / "locks"
        unit, generation = uuid.uuid4().hex + uuid.uuid4().hex, uuid.uuid4().hex
        lock_mounts = ["--mount", f"type=bind,src={locks},dst=/s,readonly"]
        for n in range(2):
            leaf = f"voice-slot-{n}.lock"
            lock_mounts += ["--mount", f"type=bind,src={locks / leaf},dst=/s/{leaf}"]
        private = "rw,noexec,nosuid,nodev,uid=1000,gid=1000,mode=0700"
        await self.docker(
            "create", "--pull", "never", "--platform", "linux/amd64", "--name", name,
            "--label", self.label, "--user", "1000:1000", "--workdir", "/",
            "--network", "none", "--cgroupns", "private", "--read-only", "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges", "--pids-limit", "32", "--memory", "256m",
            "--memory-swap", "256m", "--cpus", "1", "--ulimit", "nofile=64:64",
            "--ulimit", "core=0:0", "--ulimit", f"fsize={maximum+1}:{maximum+1}",
            "--log-driver", "none", "--env", "LANG=C", "--env", "LC_ALL=C", "--env", "TZ=UTC",
            *self.mounts, *lock_mounts, "--mount", f"type=bind,src={self.ipc(slot)},dst=/voice-ipc",
            "--tmpfs", f"/i:{private},size=33554432",
            "--tmpfs", f"/w:{private},size={maximum+4096}",
            "--entrypoint", "/usr/local/bin/node", PROFILE["codecImage"],
            "--disallow-code-generation-from-strings", "/artifact/" + ENTRY,
            unit, generation, self.guard, str(hard_ns),
        )
        await self.docker("start", name)
        fd = os.open(self.ipc(slot), os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            async with asyncio.timeout(4):
                while True:
                    try:
                        return await asyncio.open_unix_connection(
                            f"/proc/self/fd/{fd}/worker.sock", limit=8192)
                    except (FileNotFoundError, ConnectionRefusedError):
                        await asyncio.sleep(.025)
        finally:
            os.close(fd)
