"""Stage the reviewed Node support and compiled Voice closure beside the codec image."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
PROFILE = json.loads((HERE / "profile.json").read_bytes())
DOCKER = ("docker", "--host", "unix:///var/run/docker.sock")
TOOLS = "sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53"
ENTRY = "dist/modules/media/infrastructure/voice-private-worker.js"


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def manifest(artifact):
    if not artifact.is_dir() or artifact.is_symlink():
        raise ValueError("Invalid worker artifact directory")
    result = {}
    for path in sorted(artifact.rglob("*")):
        mode = path.lstat().st_mode
        if stat.S_ISREG(mode):
            result[str(path.relative_to(artifact))] = sha(path)
        elif not stat.S_ISDIR(mode):
            raise ValueError("Unexpected worker artifact entry")
    return result


def reviewed_bundle(bundle):
    pins = (bundle / "manifest.json").read_bytes()
    expected = json.loads(pins)
    if ENTRY not in expected or manifest(bundle / "artifact") != expected:
        raise ValueError("Worker artifact digest mismatch")
    mounts = []
    for row in PROFILE["support"]:
        path = bundle / "support" / row["path"][1:]
        if not stat.S_ISREG(path.lstat().st_mode) or sha(path) != row["sha256"]:
            raise ValueError("Node support digest mismatch")
        mounts.extend(("--mount", f"type=bind,src={path},dst={row['path']},readonly"))
    mounts.extend(("--mount", f"type=bind,src={bundle}/artifact,dst=/artifact,readonly"))
    guard = hashlib.sha256((HERE / "profile.json").read_bytes() + (HERE / "supervisor.py").read_bytes()
                           + (HERE / "container.py").read_bytes() + pins).hexdigest()
    return mounts, guard


def stage_support(directory):
    image = subprocess.check_output(
        [*DOCKER, "create", "--pull", "never", "--platform", "linux/amd64", "--network", "none",
         "--entrypoint", "/unused", PROFILE["nodeImage"]], text=True, timeout=15).strip()
    try:
        for row in PROFILE["support"]:
            path = directory / "support" / row["path"][1:]
            path.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run([*DOCKER, "cp", "-L", image + ":" + row["sourcePath"], str(path)],
                           check=True, timeout=30)
            path.chmod(int(row["mode"], 8))
    finally:
        subprocess.run([*DOCKER, "rm", image], check=True, timeout=15)


def stage_worker(directory):
    root = HERE.parents[2]
    api = root / "apps/api"
    subprocess.run([
        *DOCKER, "run", "--rm", "--pull", "never", "--platform", "linux/amd64", "--network", "none",
        "--read-only", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
        "--user", "1000:1000", "--workdir", "/workspace",
        "--mount", f"type=bind,src={root},dst=/workspace,readonly",
        "--mount", f"type=bind,src={directory},dst=/stage", TOOLS,
        "./node_modules/.bin/tsc", "-p", "apps/api/tsconfig.build.json", "--outDir", "/stage/build",
    ], check=True, timeout=180)
    artifact = directory / "artifact"
    infra = Path("modules/media/infrastructure")
    files = [Path("modules/media/domain/voice-recording.js"), Path("shared/domain/domain-error.js")]
    files += [infra / (name + ".js") for name in (
        "voice-native-arguments", "voice-native-binding", "voice-native-files", "voice-native-job",
        "voice-native-process", "voice-native-slot", "voice-native-stderr", "voice-private-transport",
        "voice-private-worker", "voice-recording-adapter")]
    for rel in files:
        dest = artifact / "dist" / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(directory / "build" / rel, dest)
    shutil.copyfile(api / "package.json", artifact / "package.json")
    zod = api / "node_modules/zod"
    if json.loads((zod / "package.json").read_bytes())["version"] != PROFILE["zod"]:
        raise ValueError("Unexpected Zod version")
    for rel in [Path("package.json"), Path("index.js"), Path("LICENSE"),
                *(p.relative_to(zod) for p in (zod / "v4").rglob("*.js"))]:
        dest = artifact / "node_modules/zod" / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(zod / rel, dest)
    shutil.rmtree(directory / "build")


def main():
    os.umask(0o077)
    bundle = Path(os.environ["VOICE_BUNDLE"]).absolute()
    if not os.environ["VOICE_BUNDLE"] or bundle.exists() or bundle.is_symlink():
        raise ValueError("Select a fresh private bundle directory")
    with tempfile.TemporaryDirectory(dir=bundle.parent) as tmp:
        staged = Path(tmp) / "bundle"
        staged.mkdir()
        stage_support(staged)
        stage_worker(staged)
        (staged / "manifest.json").write_text(json.dumps(manifest(staged / "artifact"), sort_keys=True))
        _, guard = reviewed_bundle(staged)
        staged.rename(bundle)
        print("Voice bundle", guard, PROFILE["codecImage"])


if __name__ == "__main__":
    main()
