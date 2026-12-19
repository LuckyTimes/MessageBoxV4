"""Future local Make/Docker workflow. Only the inputs target is used during preparation."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tarfile
import time

from seal import (accept_backup, bound_candidate, reject_partial, CORE, GATEWAY, GEN, HOME, MIG, RECIPES, ROOT, expect,
                  locked, read, require, save, sha, tree)

DB = "mb4_synthetic_verify"
RUN = os.environ.get("RUN", "")
OUT = HOME / RUN
WORK = OUT / "web-a/workspace"
EXTRA = OUT / "mb4-121"
CURRENT = os.environ["SOURCE_ID"]
USER = f"{os.getuid()}:{os.getgid()}"
SAFE = ["--pull=never","--platform=linux/amd64","--cap-drop=ALL","--security-opt=no-new-privileges",
        "--read-only","--tmpfs","/tmp:rw,nosuid,nodev,size=256m","--pids-limit=180","--memory=2g"]


def docker(*args, data=None, env=None):
    return subprocess.run(["docker", *map(str,args)], check=True, input=data, stdout=subprocess.PIPE,
                          env={**os.environ, **(env or {})}, timeout=180).stdout


def mount(path, target, writable=False):
    return ["--mount", f"type=bind,src={ROOT/path},dst={target}"+("" if writable else ",readonly")]


def tool(*command, env=None, network="none", volumes=()):
    flags = [value for k in env or {} for value in ("--env", k)]
    return docker("run","--rm",*SAFE,"--network",network,"--user",USER,*mount(WORK,"/workspace",True),
                  "--workdir","/workspace","--env","HOME=/tmp","--env","npm_config_offline=true",
                  *flags,*volumes,TOOLS,*command,env=env)


def make_core(*targets):
    subprocess.run(["make","SHELL=/bin/sh","-j1","-f",str(CORE/"verify.mk"),"DEST="+str(ROOT/OUT),*targets],
                   check=True)


def image(image_ref):
    info, = json.loads(docker("image","inspect",image_ref))
    require(info["Id"] == image_ref.split("@")[-1] and info["Os"] == "linux"
            and info["Architecture"] == "amd64", "local image mismatch")
    return info["Id"]


def native(dest, components):
    refs = components["providerImages"]
    for key, ref in refs.items():
        require(ref in components["nativeCompose"], "provider compose drift")
        image(ref)
    output = EXTRA / "B"
    output.mkdir()
    docker("run","--rm",*SAFE,"--network=none","--user",USER,*mount(dest/"B","/logical"),
           *mount(MIG,"/mapping"),*mount(RECIPES/"stores.py","/stores.py"),*mount(output,"/physical",True),
           "--entrypoint","/usr/local/bin/python3",refs["telegram"],"-I","-B","/stores.py")
    require(tree(dest/"B") == read(dest/"index.json")["artifacts"], "B mutated")
    return tree(output)


def check_gateway(edge, pg, gateway):
    # Validate exactly the synthetic mounts on loopback with ephemeral TLS credentials.
    import tempfile
    with tempfile.TemporaryDirectory(dir=EXTRA) as directory:
        tls = Path(directory).resolve().relative_to(ROOT)
        docker("run","--rm",*SAFE,"--network=none","--user",USER,*mount(tls,"/tls",True),
               "--entrypoint","openssl",pg,"req","-x509","-newkey","rsa:2048","-nodes","-days","1",
               "-subj","/CN=gateway084.test","-keyout","/tls/fixture.key","-out","/tls/fixture.crt")
        hosts = ["dialog-renderer","dialog-web","dialog-api","cabinet-api","cabinet-broker"]
        names = [arg for host in hosts for arg in ("--add-host",host+":127.0.0.1")]
        docker("run","--rm",*SAFE,"--network=none","--user",USER,*names,*mount(edge,"/fixture"),
               *mount(tls,"/fixture/tls"),"--tmpfs","/var/run:mode=1777","--tmpfs","/var/cache/nginx:mode=1777",
               "--entrypoint","nginx",gateway,"-t","-c","/fixture/nginx.conf")


def package_gateway(components):
    # Same base and read-only mounts as C03. Runtime-only TLS and broker secrets stay outside.
    gateway, broker = components["gateway"], components["realtime"]
    image(gateway)
    image(broker)
    for source in (Path("docker/gateway"),GATEWAY):
        shutil.copytree(source, WORK/source, dirs_exist_ok=True)
    require(tree(WORK/"docker/gateway") == components["gatewayConfig"], "gateway mount drift")
    shutil.copytree(OUT/"api-a/workspace/apps/api/dist",WORK/"apps/api/dist",dirs_exist_ok=True)
    tool("pnpm","--filter","@messagebox/browser-sdk","--fail-if-no-match","run","build")
    tool("node",GATEWAY/"cabinet-inputs.mjs","prepare")
    edge = EXTRA / "gateway"
    edge.mkdir()
    tool("node",GATEWAY/"inputs.mjs","assets",volumes=mount(edge,"/tls",True))
    for src, dst in (("dialog-ingress.conf","nginx.conf"),("dialog-request-admission.js","dialog-request-admission.js"),
                     ("cabinet-ingress.conf","local-gateway/cabinet.conf"),("cabinet-entry.js","cabinet-entry.js"),
                     ("cabinet-current.conf","current.conf"),("dialog-web.conf","web.conf"),("dialog-renderer.mjs","renderer.mjs")):
        save(edge/dst,(WORK/"docker/gateway"/src).read_bytes())
    (edge / "tls").mkdir()
    shutil.copyfile(WORK/".cache/cabinet-entry.html",edge/"cabinet-entry.html")
    docker("run","--rm",*SAFE,"--network=none","--user",USER,*mount(WORK/".cache/cabinet-broker.json","/broker.json"),
           "--entrypoint","centrifugo",broker,"checkconfig","-c","/broker.json")
    sdk = WORK/"packages/messagebox-sdk/dist"
    require((sdk/"index.js").is_file() and (sdk/"index.d.ts").is_file(), "SDK exports")
    return dict(base=gateway, mounts=tree(edge), realtime=broker, sdk=tree(sdk))


def build(dest, manifest):
    components = manifest["components"]
    image(TOOLS)
    make_core("snapshot","build")
    EXTRA.mkdir()
    for part in ("source","make-includes"):
        actual = tree(OUT/part)
        require(actual == read(OUT/(part+".json")), "capture drift")
        require(all(manifest["source"].get(p) == h for p,h in actual.items()), "mixed source revisions")
    images = {}
    for role in ("api","web","postgres"):
        record = read(OUT/"oci-a"/(role+".json"))
        require(record == read(OUT/"oci-b"/(role+".json")), "different image builds")
        for d in ("oci-a","oci-b"):
            path = OUT/d/record["archive"]
            require(not (OUT/d).is_symlink(), "historical image reference")
            expect(path, record["sha256"])
        images[role] = {k:record[k] for k in ("manifest","config","archive","sha256","base")}
    identity = dict(sourceId=CURRENT, core=images, edge=package_gateway(components),
                    providerImages=components["providerImages"], B=native(dest,components),
                    storage=components["core"]["postgres"], logicalB=components["logicalB"],
                    migrations=components["migrations"])
    make_core("smoke")
    smoke = read(OUT/"smoke.json")
    require([r["http"] for r in smoke["http"]] == [200,503,200,200,200,200,200,503,503], "smoke")
    for role, name in (("api","api"),("web","web"),("postgres","db")):
        require(images[role]["manifest"] == smoke[name]["image"], "smoke revision")
    save(EXTRA/"candidate.json",identity)
    return sha(EXTRA/"candidate.json")


@contextmanager
def database(image_id):
    password = secrets.token_hex(24)
    start = """set -eu
    printf "%s\\n" "$LOCAL_PW" >/tmp/seed
    initdb -D "$PGDATA" --pwfile=/tmp/seed --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8 --locale=C
    rm /tmp/seed
    unset LOCAL_PW
    exec postgres -D "$PGDATA" -k /tmp -h 127.0.0.1"""
    cid = docker("run","-d",*SAFE,"--network=none","--user","postgres","--log-driver=none",
                 "--tmpfs","/var/lib/postgresql:rw,uid=999,gid=999,mode=0700,size=1g","--env","LOCAL_PW",
                 "--entrypoint","/bin/sh",image_id,"-ec",start,env={"LOCAL_PW":password}).decode().strip()
    try:
        for _ in range(90):
            if docker("exec",cid,"/bin/sh","-c","pg_isready -qh /tmp && echo ready || echo wait").strip() == b"ready":
                break
            time.sleep(0.5)
        else:
            raise TimeoutError("local PostgreSQL")
        docker("exec",cid,"createdb","-h","/tmp",DB)
        yield cid, password
    finally:
        docker("rm","-fv",cid)


def sql(cid, statement, name=DB):
    return docker("exec","-i",cid,"psql","-X","-qAt","-v","ON_ERROR_STOP=1","-h","/tmp","-d",name,
                  data=statement if isinstance(statement,bytes) else statement.encode())


def migrate(cid, password, workspace):
    evidence = workspace/GEN.parent
    evidence.mkdir(parents=True,exist_ok=True)
    for directory in ("apps/api/drizzle","scripts/database"):
        shutil.copytree(directory,workspace/directory,dirs_exist_ok=True)
    shutil.copyfile(GEN,workspace/GEN)
    save(evidence/"runtime-fixture.json",dict(database=DB))
    migrator = secrets.token_hex(24)
    address = "@127.0.0.1:5432/"+DB
    tool("node","scripts/database/bootstrap-roles.mjs",network="container:"+cid,env={
        "DATABASE_BOOTSTRAP_URL":"postgres://postgres:"+password+address,"MB4_RUNTIME_PASSWORD":secrets.token_hex(24),
        "MB4_MIGRATION_PASSWORD":migrator})
    tool("node","scripts/database/migrate.mjs",network="container:"+cid,
         env={"DATABASE_MIGRATION_URL":"postgres://mb4_migrator:"+migrator+address})


def probes(cid, candidate):
    ledger = sql(cid,"SELECT hash,created_at FROM drizzle.__drizzle_migrations ORDER BY id;").decode().splitlines()
    require(ledger == [r["sha256"]+"|"+str(r["createdAt"]) for r in candidate["migrations"]], "migration order")
    roles = sql(cid,"SELECT rolname,rolsuper,rolbypassrls,rolcreatedb,rolcreaterole FROM pg_roles ORDER BY 1;")
    for role in ("mb4_migrator","mb4_runtime"):
        require((role+"|f|f|f|f").encode() in roles.splitlines(), "role privilege")
    result = dict(ledger=ledger,roles=hashlib.sha256(roles).hexdigest())
    for scope in ("schema","data"):
        dump = docker("exec",cid,"pg_dump","-h","/tmp","--restrict-key=MB4121Synthetic",
                      "--"+scope+"-only",DB)
        result[scope] = hashlib.sha256(dump).hexdigest()
    return result


def backup(image_id, candidate):
    folder = EXTRA/"pre-import"
    folder.mkdir()
    with database(image_id) as (cid,password):
        migrate(cid,password,WORK)
        save(folder/"readback.json",probes(cid,candidate))
        save(folder/"empty.pgdump",docker("exec",cid,"pg_dump","-h","/tmp","-Fc",DB))
        sql(cid,(EXTRA/"B/business.sql").read_bytes(),"postgres")
        counts = {k:len(v) for k,v in read(EXTRA/"B/rows.json").items()}
        query = " UNION ALL ".join("SELECT count(*) FROM source_b."+chr(34)+k+chr(34) for k in counts)
        require(list(map(int,sql(cid,query+";","postgres").splitlines())) == list(counts.values()), "B counts")
    with tarfile.open(folder/"empty-files.tar","x:") as tar:
        for directory in ("media","telegram","whatsapp","max"):
            info = tarfile.TarInfo(directory)
            info.type, info.mode = tarfile.DIRTYPE, 0o700
            tar.addfile(info)
    return tree(folder)


@contextmanager
def restored_target(image_id, files, candidate):
    folder = EXTRA/"pre-import"
    accept_backup(folder,files)
    storage = EXTRA/("restored-"+secrets.token_hex(8))
    storage.mkdir()
    with tarfile.open(folder/"empty-files.tar") as tar:
        tar.extractall(storage,filter="data")
    require({p.name for p in storage.iterdir()} == {"telegram","whatsapp","max","media"}
            and not tree(storage), "empty storage restore mismatch")
    with database(image_id) as (cid,_):
        sql(cid,"""CREATE ROLE mb4_runtime LOGIN NOINHERIT;
            CREATE ROLE mb4_migrator LOGIN NOINHERIT;
            GRANT CONNECT, CREATE ON DATABASE mb4_synthetic_verify TO mb4_migrator;
            GRANT CONNECT ON DATABASE mb4_synthetic_verify TO mb4_runtime;""")
        docker("exec","-i",cid,"pg_restore","-h","/tmp","--exit-on-error","--single-transaction","-d",DB,
               data=(folder/"empty.pgdump").read_bytes())
        observed = probes(cid,candidate)
        require(observed == read(folder/"readback.json") and tree(folder)==files, "restore readback")
        yield cid, storage, observed


def main():
    os.umask(0o077)
    require(os.environ.get("MODE") == "authorized-synthetic" and
            re.fullmatch("rehearsal-[a-z0-9-]{1,30}",RUN) and __debug__, "fresh run label required")
    dest, manifest = locked()
    global TOOLS
    TOOLS = manifest["components"]["tools"]
    os.environ["DEST"] = str(ROOT/OUT)
    sys.path.insert(0,str(ROOT/CORE))
    import oci
    require(sys.argv[1:] in (["rehearse"],["readback"]), "unexpected action")
    fresh = sys.argv[1] == "rehearse"
    if fresh:
        require(not OUT.exists() and not OUT.is_symlink(), "used run label")
        candidate_id = build(dest,manifest)
    else:
        candidate_id = os.environ["CANDIDATE_ID"]
    candidate = bound_candidate(OUT,candidate_id,manifest)
    pg = read(OUT/"oci-a/postgres.json")
    for ref in [TOOLS,candidate["edge"]["base"],candidate["edge"]["realtime"],*candidate["providerImages"].values()]:
        image(ref)
    with oci.loaded(OUT/"oci-a"/pg["archive"],pg) as db:
        if fresh:
            check_gateway(EXTRA/"gateway",db,candidate["edge"]["base"])
            files = backup(db,candidate)
        else:
            previous = read(expect(EXTRA/"ready.json",os.environ["READY_SHA256"]))
            require(previous["candidateId"] == candidate_id, "stale backup")
            files = previous["backup"]
            expect(OUT/"smoke.json",previous["smoke"])
        rejected = reject_partial(EXTRA/"pre-import",files)
        with restored_target(db,files,candidate) as (_,storage,observed):
            if not fresh:
                require(observed == previous["readback"], "stale readback")
    bound_candidate(OUT,candidate_id,manifest)
    locked()
    if fresh:
        save(EXTRA/"ready.json",dict(sourceId=CURRENT,candidateId=candidate_id,backup=files,readback=observed,
             smoke=sha(OUT/"smoke.json"),refusals=rejected,synthetic=True,activationAllowed=False,dispatchAllowed=False))
    print("RESTORED_EMPTY_STORAGE=",storage)
    print("CANDIDATE_ID="+candidate_id, "READY_SHA256="+sha(EXTRA/"ready.json"))


if __name__ == "__main__":
    main()
