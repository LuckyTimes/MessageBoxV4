"""File-only publication of an immutable local MB4-121 input set."""
import hashlib
import json
import os
from pathlib import Path
import re
import tarfile

ROOT = Path("/home/vladimir/Documents/MessageBoxV4+/prog")
CACHE = Path(".cache/messagebox-v4")
HOME = CACHE / "MB4-121"
CORE = CACHE / "MB4-105/core-20261212"
RECIPES = Path("release/messagebox/mb4-121")
MIG = Path("migration/messagebox-v3")
PLAN = Path("memory/plans/0067-messagebox-v4")
EXEC = PLAN / "execution-run"
ADMIT = EXEC / "admissions/MB4-121-accepted-inputs-20261212.json"
GATE = EXEC / "admissions/MB4-084-to-MB4-121-static-20261212.json"
UPDATE = EXEC / "admissions/MB4-099-accepted-inputs-20261213.json"
CORRECTION = EXEC / "admissions/MB4-099-source-correction-20261213.json"
GEN = CACHE / "MB4-020/generated-batch-052_003.json"
FIXTURE = MIG / "fixtures/mb4-121-b.json"
GATEWAY = Path("docker/verification/dialog-ingress-b")
ARCHIVES = {
    "telegram": (CACHE / "MB4-102/native-20261212/tg-build/primary.oci.tar",
                 "1a817d59e582864b2af52cb8a07f441de578805606df0e9d778e699115749d27"),
    "max": (CACHE / "MB4-120/current-max/final/primary/max.oci.tar",
            "3b8346cd734b889da42a516ea60b4c6a186af6915618465ec5e91c5640449ff4"),
    "whatsapp": (CACHE / "MB4-131/cap108-20261212/oci-published/whatsapp.oci.tar",
                 "1e8858a13aaec368cf3567f7e678775f2557ba90891b20ec41ee56baae7a1cf1"),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def encode(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()


def read(path):
    return json.loads(path.read_bytes())


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as stream:
        stream.write(data if isinstance(data, bytes) else encode(data))


def sha(path):
    require(not path.is_absolute() and path.resolve() == ROOT / path and path.is_file(), str(path))
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def expect(path, digest):
    require(sha(path) == digest, "SHA-256 drift: " + str(path))
    return path


def files(base):
    for directory, dirs, names in os.walk(base):
        dirs[:] = [d for d in dirs if d not in {"node_modules", ".git", "dist", "coverage", ".cache"}]
        for name in sorted(dirs + names):
            require(not (Path(directory) / name).is_symlink(), "linked input: " + name)
        for name in names:
            if not name.startswith(".env") and not name.endswith((".tsbuildinfo", ".log", ".pyc")):
                yield Path(directory) / name


def tree(base):
    require(base.is_dir() and base.resolve() == ROOT / base, "missing or linked " + str(base))
    result = {}
    for p in base.rglob("*"):
        require(not p.is_symlink(), "linked artifact")
        if not p.is_dir():
            require(p.stat().st_nlink == 1, "hard-linked artifact")
            result[str(p.relative_to(base))] = sha(p)
    return result


def code_paths():
    paths = {Path(p) for p in ("Makefile package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json "
            "tsconfig.base.json vitest.config.ts prettier.config.js eslint.config.js .dockerignore compose.yaml "
            "memory/decisions/0067-messagebox-dependency-versions.md").split()}
    for root in ("apps/api", "apps/web", "packages/contracts", "packages/messagebox-sdk", "docker",
                 "scripts/database", MIG, RECIPES):
        for p in files(root):
            if p.suffix != ".md" or p.is_relative_to(MIG):
                require(p.suffix not in {".pem", ".key", ".crt"}, str(p))
                paths.add(p)
    for report in ("migration-rehearsal", "rollback-rehearsal", "final-parity"):
        paths.add(Path("docs/acceptance") / (report + "-evidence.json"))
    return paths


def pinned_inputs():
    a = read(expect(ADMIT, "0f72d44a353a9c2b7579841007cec4e0938995199512c239b9131a9b7f3f797d"))
    update = read(expect(UPDATE, "aa0b72efc171005691375ae3b1e9711dee2671e51ae13d105a4c473d0a1ab484"))
    delta = read(expect(CORRECTION, "46fbb5ec7e58a4411e2040cfe993403081d428995d3b3cacdffe154a96efd5c1"))
    changes = {(r["former"]["path"], r["former"]["sha256"]): r["current"]["sha256"]
               for r in delta["currentRevisions"] if r["former"]["path"] == r["current"]["path"]}
    pins = {ADMIT, UPDATE, CORRECTION}
    previous_seal = None
    for ref in update["receiptInputs"] + update["currentInputs"]:
        path = Path(ref["path"]).relative_to("prog")
        if path == RECIPES / "seal.py":
            previous_seal = ref["sha256"]  # The admission records the pre-edit recipe.
        else:
            pins.add(expect(path, ref["sha256"]))
    parity = read(CACHE / "MB4-098/handoff.json")
    origin = read(HOME / "handoff.json")
    extra = [parity[k] for k in ("makefile", "immutablePreviousReader", "sourceBoundary", "holds")]
    for ref in origin["inputs"] + [origin["migrations"]["receipt"]] + extra:
        pins.add(expect(Path(ref["path"]).relative_to("prog"), ref["sha256"]))
    original = read(HOME / ("inputs-" + origin["sourceId"]) / "source.json")
    require(original["source"][str(RECIPES / "seal.py")] == previous_seal, "wrong previous recipe")
    importer = {str(p): sha(p) for p in files(MIG / "mb4-122")}
    require(importer == parity["importer"]["files"], "importer drift")
    boundary = read(Path(parity["sourceBoundary"]["path"]).relative_to("prog"))
    expect(Path(".dockerignore"), boundary["boundary"]["sha256"])
    changes[("prog/Makefile", original["source"]["Makefile"])] = parity["makefile"]["sha256"]
    decisions = next(row for row in a["receiptInputs"] if "/MB4-101-" in row["path"])
    maintenance = read(Path(decisions["path"]).relative_to("prog"))["publishedFiles"]
    for ref in a["receiptInputs"] + a["currentInputs"] + read(GATE)["files"] + maintenance:
        digest = changes.pop((ref["path"], ref["sha256"]), ref["sha256"])
        pins.add(expect(Path(ref["path"]).relative_to("prog"), digest))
    require(not changes, "unused source revision")
    for p, digest in ARCHIVES.values():
        pins.add(expect(p, digest))
    for line in (CORE / "kit.sha256").read_text().splitlines():
        digest, name = line.split("  ", 1)
        p = (CORE / name).resolve().relative_to(ROOT)
        pins.add(expect(p, digest))
    return pins


def components():
    a = read(ADMIT)
    providers = a["details"]["publishedSDK"]
    image = re.compile(r"^\s*image: (\S+)", re.M)
    refs = image.findall((GATEWAY / "local-gateway.compose.yaml").read_text())
    services = image.findall(Path("docker/providers/runtime-compose.yaml").read_text())
    sdk = read(Path("packages/messagebox-sdk/package.json"))
    journal = read(Path("apps/api/drizzle/meta/_journal.json"))["entries"]
    for role, ref in providers.items():
        require(ref in services and ref.endswith("@sha256:"+ref[-64:]), "compose image drift: "+role)
    baseline = read(MIG / "provider-state-manifest.json")["baseline"]
    expect(Path(baseline["targetSnapshot"]),baseline["targetSnapshotSha256"])
    expect(Path(baseline["targetJournal"]["path"]),baseline["targetJournal"]["sha256"])
    return dict(core={"api": "26.13.1", "web": "1.30.8", "postgres": "18.7-1.pgdg13+5"},
                platform="linux/amd64", tools=read(CORE / "handoff.json")["toolsImage"],
                gateway=refs[0], realtime=refs[1],
                gatewayConfig=tree(Path("docker/gateway")), sdk=sdk["name"]+"@"+sdk["version"],
                providerImages=providers, nativeCompose=sorted(set(services)),
                providerArchives={p: str(f) for p, (f, _) in ARCHIVES.items()},
                migrations=[dict(index=r["idx"], tag=r["tag"], createdAt=r["when"],
                    sha256=sha(Path("apps/api/drizzle") / (r["tag"]+".sql"))) for r in journal],
                mapping=read(MIG / "mapping.json")["revision"],
                state=read(MIG / "provider-state-manifest.json")["revision"],
                logicalB=sha(FIXTURE), historicalCoreOnly=a["details"]["recoveredCore"]["smokeInputs"])


def inventory():
    require(Path.cwd() == ROOT and HOME.resolve() == ROOT / HOME, "local prog root required")
    code = code_paths()
    refs = pinned_inputs() - code
    return dict(format="MB4-121-sources-v1", components=components(),
                source={str(f):sha(f) for f in sorted(code)},
                executable=[str(f) for f in sorted(code) if f.stat().st_mode & 0o111],
                localInputs={str(f):sha(f) for f in sorted(refs)})


def snapshot(dest, manifest):
    with tarfile.open(dest / "source.tar", "x:") as archive:
        for name, digest in manifest["source"].items():
            p = expect(Path(name), digest)
            info = tarfile.TarInfo(name)
            info.size = p.stat().st_size
            info.mode = 0o700 if name in manifest["executable"] else 0o600
            with p.open("rb") as f:
                archive.addfile(info, f)


def logical_b(dest):
    # The approved fixture already has a closed byte set. Carry it forward without re-encoding it.
    origin = read(HOME / "handoff.json")
    previous = HOME / ("inputs-" + origin["sourceId"])
    source = previous / "B"
    index_pin = next(ref["sha256"] for ref in origin["inputs"] if ref["path"].endswith("/index.json"))
    index = read(expect(previous / "index.json", index_pin))
    manifest = read(expect(source / "manifest.json", index["logicalB"]))
    require(index["sourceId"] == origin["sourceId"] and index["candidateId"] is None, "original index")
    require(manifest["logicalId"] == sha(FIXTURE) and manifest["scope"] == "synthetic", "original fixture")
    require(manifest["mapping"] == sha(MIG / "mapping.json") and
            manifest["state"] == sha(MIG / "provider-state-manifest.json"), "original catalogue")
    require(tree(source) == index["artifacts"] == {**manifest["files"], "manifest.json": index["logicalB"]},
            "original B drift")
    for name in index["artifacts"]:
        save(dest / name, (source / name).read_bytes())
    require(tree(dest) == index["artifacts"], "copied B drift")


def locked():
    identity = os.environ["SOURCE_ID"]
    require(re.fullmatch("[0-9a-f]{64}", identity), "source ID")
    dest = HOME / ("inputs-"+identity)
    index = read(expect(dest / "index.json", os.environ["INDEX_SHA256"]))
    manifest = read(expect(dest / "source.json", identity))
    require(manifest == inventory(), "inputs changed, publish a new source ID")
    require(index["sourceId"] == identity and index["candidateId"] is None, "index")
    expect(dest / "source.tar", index["sourceTar"])
    require(tree(dest / "B") == index["artifacts"], "logical B drift")
    expect(dest / "B/manifest.json", index["logicalB"])
    require(read(dest / "B/manifest.json")["logicalId"] == sha(FIXTURE), "logical B identity")
    # MB4-105 also captures lint inputs outside the Docker context. Compare them only within this run.
    planning = {str(p): sha(p) for root in (PLAN / "dashboard", Path("memory/prototypes/ui-modernization"))
                for p in files(root) if p.suffix in {".ts", ".tsx", ".jsx", ".js", ".mjs", ".cjs"}
                or p.name.startswith("tsconfig")}
    return dest, dict(manifest, source=manifest["source"] | planning)


def accept_backup(folder, files):
    required = {"empty.pgdump","empty-files.tar","readback.json"}
    require(set(files) == required and tree(folder) == files, "backup drift")
    with tarfile.open(folder / "empty-files.tar") as tar:
        require([(m.name,m.isdir(),m.mode) for m in tar] ==
                [(n,True,0o700) for n in ("media","telegram","whatsapp","max")], "storage inventory")


def reject_partial(folder, files):
    # Exercise the actual admission predicate before any restore can touch the fresh cluster.
    accept_backup(folder, files)
    rejected = []
    for name in files:
        for reason in ("absent", "altered"):
            damaged = files.copy()
            if reason == "absent":
                del damaged[name]
            else:
                damaged[name] = "0"*64
            try:
                accept_backup(folder, damaged)
            except ValueError as exc:
                require(str(exc) == "backup drift", "wrong refusal")
                rejected.append([name,reason])
            else:
                raise ValueError("partial backup admitted")
    return rejected


def bound_candidate(out, candidate_id, manifest):
    extra = out / "mb4-121"
    candidate = read(expect(extra / "candidate.json",candidate_id))
    components = manifest["components"]
    require(candidate["sourceId"] == os.environ["SOURCE_ID"], "stale source")
    require(tree(extra/"B") == candidate["B"] and candidate["logicalB"] == sha(FIXTURE), "B drift")
    require(tree(extra/"gateway") == candidate["edge"]["mounts"], "gateway drift")
    require(tree(out/"web-a/workspace/packages/messagebox-sdk/dist") == candidate["edge"]["sdk"], "SDK drift")
    require(candidate["providerImages"] == components["providerImages"], "provider drift")
    require(candidate["migrations"] == components["migrations"] and len(candidate["migrations"]) == 108,
            "migration drift")
    require(set(candidate["core"]) == {"api","web","postgres"}, "missing core image")
    for role, record in candidate["core"].items():
        for directory in ("oci-a","oci-b"):
            report = read(out/directory/(role+".json"))
            require(all(report[k] == v for k,v in record.items()),"image metadata")
            expect(out/directory/record["archive"],record["sha256"])
    return candidate


def publish():
    os.umask(0o077)
    manifest = inventory()
    identity = hashlib.sha256(encode(manifest)).hexdigest()
    dest = HOME / ("inputs-"+identity)
    fresh = not dest.exists()
    if fresh:
        dest.mkdir()
        save(dest / "source.json", manifest)
        snapshot(dest, manifest)
        logical_b(dest / "B")
        save(dest / "index.json", dict(sourceId=identity, candidateId=None,
             sourceTar=sha(dest / "source.tar"), logicalB=sha(dest / "B/manifest.json"),
             artifacts=tree(dest / "B"), status="INPUTS_ONLY"))
    index = read(dest / "index.json")
    require(index["sourceId"] == identity and index["candidateId"] is None and
            index["status"] == "INPUTS_ONLY" and index["logicalB"] == sha(dest / "B/manifest.json"), "index drift")
    expect(dest / "source.json", identity)
    expect(dest / "source.tar", index["sourceTar"])
    require(index["artifacts"] == tree(dest / "B"), "B file set drift")
    require(not fresh or manifest == inventory(), "inputs changed during publication")
    print(identity, dest, sha(dest / "index.json"))


if __name__ == "__main__":
    publish()
