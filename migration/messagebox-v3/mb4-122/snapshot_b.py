"""Admission of a real MB4-121 assembly and its closed, synthetic files."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sys

KIT = Path("migration/messagebox-v3/mb4-122")
HOME = Path(".cache/messagebox-v4/MB4-122")
ORIGIN = "f92e643f10b98281b5c96ea35b00c93123c771db5f050e3af3e89fe87c87e786"
HANDOFF = "3a73f486e5731630554a4dec2dc802da479c20054078bdc8871158158aecdd23"
MANIFEST = "62026a04fcab84ec587d6144b23f4fb686239f82bc72b8c878300bb832d958c4"
RECIPES = Path("release/messagebox/mb4-121")
sys.path.insert(0, str(RECIPES.resolve()))
import rehearsal as kit
from seal import (ROOT, CORE, MIG, FIXTURE, encode, expect, read, require, sha,
                  tree, locked, bound_candidate, accept_backup)

LOGICAL = kit.HOME / ("inputs-" + ORIGIN)
PHYSICAL = kit.EXTRA / "B"
QA045 = Path(".cache/messagebox-v4/MB4-091/qa045-0107/receipts.mjs")
QA045_SHA = "9576cdb3daadfcdba8ebe72b542844cf25634ffbf49bdb615c6ccf1739b5884e"
RECOVERY = {
    "backup-manifest.ts": "055c83dee32ea832e857487acea5582cb9d10204818013fa0a5934334ee8f7d5",
    "backup.spec.ts": "cba449fdb1d0b78f27aea9377e4545bea46f9bd7fb366fa8b025095b521b94e7",
    "preflight.ts": "de18acb6e141de5f85e84c41ae45e39966e3ba2a79f3e25b332c94cb5a514f24",
}


def digest(value):
    return hashlib.sha256(encode(value)).hexdigest()


def pin(name):
    value = os.environ.get(name, "")
    require(re.fullmatch("[0-9a-f]{64}", value), "missing independent pin " + name)
    return value


def origin():
    h = read(expect(HOME / "origin-121.json", HANDOFF))
    require(h["sourceId"] == ORIGIN and h["candidateId"] is None and h["syntheticOnly"], "origin")
    b = h["snapshotB"]
    for ref in h["inputs"] + b["files"] + b["J"] + b["catalogue"]:
        expect(Path(ref["path"]).relative_to("prog"), ref["sha256"])
    manifest = read(expect(LOGICAL / "B/manifest.json", MANIFEST))
    index = read(LOGICAL / "index.json")
    require(tree(LOGICAL / "B") == index["artifacts"] == {**manifest["files"], "manifest.json": MANIFEST},
            "logical file set")
    require(b["id"] == manifest["logicalId"] == sha(FIXTURE) and manifest["scope"] == "synthetic",
            "logical B")
    require(manifest["mapping"] == sha(MIG / "mapping.json") and
            manifest["state"] == sha(MIG / "provider-state-manifest.json"), "0107 mapping")
    return b, index["artifacts"]


def approved_recipes(manifest):
    # The approval is external to the frozen tree and the run receipts.
    approval = pin("SOURCE_APPROVAL_SHA256")
    selected = Path(".cache/messagebox-v4/MB4-091/selected")
    approved = read(expect(selected / (approval + ".json"), approval))
    paths = {
        "sealSha256": RECIPES / "seal.py",
        "readerSha256": MIG / "qa045/receipts-0107.mjs",
        "runbookSha256": MIG / "restore-runbook.md",
    }
    require(set(approved) == {"sourceId", "indexSha256", *paths}, "approval fields")
    require(approved["sourceId"] == pin("SOURCE_ID") and
            approved["indexSha256"] == pin("INDEX_SHA256"), "independent source approval")
    for key, path in paths.items():
        require(manifest["source"][str(path)] == approved[key], "unapproved recipe")
        expect(path, approved[key])


def compatible_lock(baseline, manifest):
    components = manifest["components"]
    for key in ("logicalB", "mapping", "state", "migrations", "providerImages", "core", "tools"):
        require(components[key] == baseline["components"][key], "relocked " + key)
    expect(QA045, QA045_SHA)
    for file, value in RECOVERY.items():
        require(manifest["source"][str(MIG / file)] == value, "recovery input drift")
        expect(MIG / file, value)
    approved_recipes(manifest)
    paths = [RECIPES / name for name in ("rehearsal.py", "stores.py", "candidate.mk")]
    paths.append(Path("apps/api/drizzle/meta/0107_snapshot.json"))
    for name in ("connections/infrastructure/history-accounts.adapter",
                 "messaging/infrastructure/historical-outbox-import.adapter",
                 "messaging/application/historical-outbox-import", "media/infrastructure/private-attachment-storage"):
        paths.append(Path("apps/api/src/modules") / (name + ".ts"))
    for path in paths:
        expected = baseline["source"][str(path)]
        require(manifest["source"][str(path)] == expected, "fixed recipe drift")
        expect(path, expected)
    require(components["migrations"][-1]["tag"] == "0107_mb4_security_052_003", "migration head")


def admission():
    require(__debug__ and Path.cwd() == ROOT and HOME.resolve() == ROOT / HOME
            and HOME.stat().st_uid == os.getuid() and HOME.stat().st_mode & 0o7777 == 0o700, "local root")
    require(os.environ["MODE"] == "authorized-synthetic" and
            re.fullmatch("rehearsal-[a-z0-9-]{1,30}", kit.RUN), "synthetic assembly")
    source, index = pin("SOURCE_ID"), pin("INDEX_SHA256")
    candidate_id, ready_hash = pin("CANDIDATE_ID"), pin("READY_SHA256")
    b, artifacts = origin()
    # Adding importer files also changes the source inventory. A new approved lock must
    # pass the original kit in full and still produce the identical B and 0107 inputs.
    dest, manifest = locked()
    require(tree(dest / "B") == artifacts, "relocked B differs")
    baseline = read(expect(LOGICAL / "source.json", ORIGIN))
    compatible_lock(baseline, manifest)
    require(len({source, candidate_id, b["id"], ORIGIN}) == 4, "new source and candidate required")
    require(tree(KIT) == {k.removeprefix(str(KIT) + "/"): v for k, v in manifest["source"].items()
                          if k.startswith(str(KIT) + "/")}, "unsealed importer")
    candidate = bound_candidate(kit.OUT, candidate_id, manifest)
    ready = read(expect(kit.EXTRA / "ready.json", ready_hash))
    require(ready["synthetic"] is True and ready["activationAllowed"] is False
            and ready["dispatchAllowed"] is False and ready["sourceId"] == source
            and ready["candidateId"] == candidate_id, "ready identity")
    expect(kit.OUT / "smoke.json", ready["smoke"])
    accept_backup(kit.EXTRA / "pre-import", ready["backup"])
    require(sorted(ready["refusals"]) == sorted([key, reason] for key in ready["backup"]
                                                for reason in ("absent", "altered")), "backup refusal evidence")
    require(ready["readback"] == read(kit.EXTRA / "pre-import/readback.json"), "backup identity")
    require(all(candidate["B"].get(p) == h for p, h in artifacts.items() if not p.startswith("j/")),
            "physical B drift")
    binding = dict(origin=ORIGIN, sourceId=source, indexSha256=index, run=kit.RUN,
                   candidateId=candidate_id, readySha256=ready_hash, logicalB=b["id"],
                   manifest=MANIFEST, physical=digest(candidate["B"]), boundary=b["boundary"]["id"],
                   importer=tree(KIT), backup=ready["backup"])
    return binding, b, candidate, ready


def validate_input(b):
    meta, rows = read(PHYSICAL / "boundary.json"), read(PHYSICAL / "rows.json")
    require(meta["boundary"] == b["boundary"] and meta["sdk"] == b["sdk"]
            and meta["policy"] == b["policy"] and meta["sourceCommit"] == b["sourceCommit"], "scope")
    require({k: len(v) for k, v in rows.items()} == b["counts"] and len(rows) == 49
            and sum(b["counts"].values()) == 210, "SQL coverage")
    mapping = read(MIG / "mapping.json")
    require([p["id"] for p in mapping["order"]] == ["P" + str(i) for i in range(8)]
            and set(rows) <= {r["id"] for r in mapping["mappings"]}, "mapping coverage")
    definitions = mapping["sourceBaseline"]["ddl"]["tables"]
    require(rows.keys() == definitions.keys() and sum(len(d["columns"]) for d in definitions.values()) == 339,
            "SQL columns")
    for name, records in rows.items():
        columns = definitions[name]["columns"]
        require(all(r.keys() == columns.keys() for r in records), "incomplete source row")
    for name in ("audit", "account_log"):
        value, called = meta["sequences"][name + "_id_seq"]
        require(called is True and max(int(r["id"]) for r in rows[name]) == int(value) < 2**63 - 1,
                "bigint sequence")
    require(meta["scope"] == "synthetic" and not meta["activationAllowed"] and not meta["dispatchAllowed"]
            and not any(meta["policy"][k] for k in ("activateOwner", "cleanup", "resend", "restoreAuth"))
            and not meta["boundary"]["providerAck"], "authority at B")
    return meta, rows


def verify_native(candidate, storage):
    # Reuse the stock validator and closed-store constructor on the pinned Telegram image.
    # Compare every first-party table, SDK file and catalogue entry to the imported bytes.
    ref = candidate["providerImages"]["telegram"]
    kit.image(ref)
    response = kit.docker("run", "--rm", *kit.SAFE, "--network=none", "--user", kit.USER,
        *kit.mount(LOGICAL / "B", "/logical"), *kit.mount(MIG, "/mapping"),
        *kit.mount(RECIPES, "/kit"), *kit.mount(storage, "/imported"),
        "--tmpfs", "/physical:rw,nosuid,nodev,size=64m,mode=1777",
        "--entrypoint", "/usr/local/bin/python3", ref, "-I", "-B", "-c", NATIVE,
        "native-units.json" if storage == PHYSICAL else "private/native-units.json")
    proof = json.loads(response)
    require(proof.pop("files") == candidate["B"], "physical inventory after regeneration")
    require(proof["tables"] == 34 and proof["accounts"] == 5, "native catalogue")
    return proof


NATIVE = """
import json, sys
from pathlib import Path
sys.path.insert(0, "/kit")
import stores
stores.main()
units = stores.read(Path("/physical/native-units.json"))
catalogue = stores.read(Path("/mapping/provider-state-manifest.json"))
tables = sum(len(s.get("firstPartySqliteTables") or {})
             for p in catalogue["providers"].values() for s in p["stores"])
accounts = set()
for item in units["units"]:
    name = item["path"]
    if item.get("account"):
        accounts.add(item["account"])
    if name.split("/")[0] not in ("telegram", "whatsapp", "max"):
        continue
    original = Path("/physical") / name
    copied = Path("/imported") / name
    if original.is_dir():
        stores.require(copied.is_dir() and any(copied.iterdir()), "empty account tree")
        continue
    stores.require(original.read_bytes() == copied.read_bytes(), "native store mismatch")
    if name.endswith((".sqlite", ".db", ".session")):
        stores.require(stores.inspect(copied) == stores.inspect(original), "SQLite readback")
stores.require(Path("/physical/native-units.json").read_bytes() ==
               (Path("/imported") / sys.argv[1]).read_bytes(), "unit inventory")
files = {str(p.relative_to("/physical")):stores.sha(p.read_bytes())
         for p in Path("/physical").rglob("*") if p.is_file()}
print(json.dumps(dict(files=files, tables=tables, accounts=len(accounts), units=len(units["units"]),
                      sqlite=units["version"], method=units["method"])))
"""


def file_map(candidate, media):
    # Only content with a validated V4 descriptor enters the Media storage root.
    files = {}
    for name, value in candidate["B"].items():
        require(str(Path(name)) == name and not Path(name).is_absolute() and ".." not in Path(name).parts,
                "unsafe file name")
        target = name if name.split("/")[0] in ("telegram", "whatsapp", "max", "private") else "private/" + name
        require(target not in files, "storage collision")
        files[target] = (PHYSICAL / name, value)
    for row in media:
        key = hashlib.sha256(row["storage_key"].encode()).hexdigest()
        dest = "media/" + row["tenant_id"] + "/" + key
        require(re.fullmatch("media/[0-9a-f-]{36}/[0-9a-f]{64}", dest) and dest not in files,
                "media destination")
        require(candidate["B"].get(row["source_path"]) == row["stored_sha256"], "unbound media")
        files[dest] = (PHYSICAL / row["source_path"], row["stored_sha256"])
    return files


def sync_dir(folder):
    fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def durable(path, value):
    require(path.parent.resolve() == ROOT / path.parent, "unsafe output directory")
    staging = path.with_name(path.name + "." + secrets.token_hex(12) + ".pending")
    with staging.open("xb") as stream:
        stream.write(value if isinstance(value, bytes) else encode(value))
        stream.flush()
        os.fsync(stream.fileno())
    require(not path.exists() and not path.is_symlink(), "immutable artifact")
    staging.rename(path)
    sync_dir(path.parent)
    return sha(path)


def storage_proof(candidate, storage, media, *, write=False):
    files = file_map(candidate, media)
    if write:
        require(not tree(storage), "nonempty target storage")
        for name, (path, value) in files.items():
            dest = storage / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            require(durable(dest, expect(path, value).read_bytes()) == value, "copied file")
        for directory in sorted((p for p in storage.rglob("*") if p.is_dir()), reverse=True):
            sync_dir(directory)
        sync_dir(storage)
    actual = tree(storage)
    require(actual == {name: h for name, (_, h) in files.items()}, "storage readback")
    for path in [storage, *storage.rglob("*")]:
        info = path.stat()
        require(info.st_mode & 0o7777 == (0o700 if path.is_dir() else 0o600)
                and info.st_uid == os.getuid(), "storage ACL")
    return dict(sha256=digest(actual), files=len(actual), media=len(media),
                native=verify_native(candidate, storage))


@contextmanager
def images(candidate):
    os.environ["DEST"] = str(ROOT / kit.OUT)
    sys.path.insert(0, str(ROOT / CORE))
    import oci
    folder = kit.OUT / "oci-a"
    pg, api = [read(folder / (role + ".json")) for role in ("postgres", "api")]
    with oci.loaded(folder / pg["archive"], pg) as database, oci.loaded(folder / api["archive"], api) as app:
        require(database == candidate["core"]["postgres"]["manifest"]
                and app == candidate["core"]["api"]["manifest"], "candidate images")
        yield database, app
