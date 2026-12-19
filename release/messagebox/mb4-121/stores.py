"""Materialize B only inside the pinned, disconnected Python image. No provider SDK is started."""
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3

SOURCE = Path("/logical")
TARGET = Path("/physical")
CATALOG = Path("/mapping")
TG_SCHEMA = {
    "version": "version integer primary key",
    "sessions": "dc_id integer primary key, server_address text, port integer, auth_key blob, takeout_id integer, tmp_auth_key blob",
    "entities": "id integer primary key, hash integer not null, username text, phone integer, name text, date integer",
    "sent_files": "md5_digest blob, file_size integer, type integer, id integer, hash integer, primary key(md5_digest,file_size,type)",
    "update_state": "id integer primary key, pts integer, qts integer, date integer, seq integer",
}
MAX_SCHEMA = {
    "sessions": """token TEXT NOT NULL PRIMARY KEY, device_id TEXT NOT NULL, phone TEXT NOT NULL,
        mt_instance_id TEXT NOT NULL DEFAULT "", chats_sync INTEGER NOT NULL DEFAULT -1,
        contacts_sync INTEGER NOT NULL DEFAULT -1, drafts_sync INTEGER NOT NULL DEFAULT -1,
        presence_sync INTEGER NOT NULL DEFAULT -1, config_hash TEXT NOT NULL DEFAULT "", user_agent TEXT"""
}


def require(ok, name):
    if not ok:
        raise ValueError(name)


def read(path):
    return json.loads(path.read_bytes())


def sha(data):
    return hashlib.sha256(data).hexdigest()


def write(name, data):
    with (TARGET / name).open("xb") as f:
        f.write(json.dumps(data, sort_keys=True, separators=(",", ":")).encode())


def check_acl(sql, meta):
    tenants = {r["id"] for r in sql["company"]}
    require(len(tenants) == len(meta["owners"]) == 2, "tenant count")
    for grant in meta["owners"]:
        tenant = grant["tenantId"]
        tenants.remove(tenant)
        user, = [u for u in sql["app_user"] if u["id"] == grant["principalId"]]
        require(user["company_id"] == tenant == grant["companyId"] and user["role"] == "admin"
                and user["enabled"] and user["password_hash"] and grant["grant"] == "active", "owner")
    for row in sql["app_user"]:
        if row["role"] == "supervisor":
            require(row["send_access_mode"] == "selected" and
                    not any(g["user_id"] == row["id"] for g in sql["user_send_account"]), "selected-empty")
    require(any(m["history_group_id"] is None for m in sql["message"]), "historical null")
    require(any(m["history_group_id"] and m["history_group_id"] != s["current_group_id"]
                for m in sql["message"] for s in sql["subject"] if m["subject_id"] == s["id"]), "old ACL")


def check_delivery(sql):
    original = read(SOURCE / "j/v3-snapshot.json")
    receipt = read(SOURCE / "j/d13-admission.json")
    require(sha((SOURCE / "j/v3-snapshot.json").read_bytes()) == receipt["sourceSnapshotSha256"], "J source")
    require(sha((SOURCE / "j/mb4-090-projection.json").read_bytes()) == receipt["projectionSha256"], "J projection")
    require(len(sql["send_attempt"]) == 4 and len(sql["command"]) == len(sql["outbox"]) == 3, "J counts")
    for graph in original["rows"]:
        for name, fact in graph.items():
            if name == "syntheticEvidence":
                continue
            for row in fact if isinstance(fact, list) else [fact]:
                require(sum(all(r[k] == v for k,v in row.items()) for r in sql[name]) == 1, "J:"+name)
    require({o["state"] for o in sql["outbox"]} == {"queued","sending","unknown"}, "queue")
    for row in sql["outbox"]:
        require(any(a["key"] == row["provider_key"] and a["message_id"] == row["message_id"]
                    for a in sql["send_attempt"]), "original provider key")


def check_account(a, sql, data):
    p, key, company = a["provider"], a["id"], a["tenantId"]
    owner, = [r for r in sql["account"] if r["id"] == key]
    require(owner["company_id"] == company and owner["messenger"] == owner["connector_id"] == p, "owner mismatch")
    require(owner["accept_messages_after"] == a["firstConnectedAt"] and a["stopped"], "cutoff")
    native = data[p]
    ledger = native["connector" if p == "max" else key]
    if p == "max":
        require([key,company,a["firstConnectedAt"],1] in ledger["accounts"], "MAX registry")
        require([key,a["ack"]] in ledger["acks"] and [key,a["checkpoint"]] in ledger["checkpoints"], "MAX ACK")
    else:
        require([key,company,p] in native["registry"]["accounts" if p == "telegram" else "owners"], "registry")
        if p == "telegram":
            require(["ack",str(a["ack"])] in ledger["meta"] and [a["cursor"],0,a["checkpoint"]] in ledger["checkpoints"], "TG ACK")
        else:
            require(["ack",a["ack"]] in ledger["metadata"] and [a["checkpoint"],a["cursor"]] in ledger["checkpoints"], "WA ACK")
    events = [r for r in sql["connector_event"] if r["account_id"] == key]
    require([a["ack"], a["checkpoint"], a["durable"]] == [1,2,len(events)], "watermarks")
    require([r["payload"] for r in events] == [json.loads(e[{"max":3,"telegram":1,"whatsapp":2}[p]])
                                               for e in ledger["events"]], "event replay")
    require(all(bool(e["processed_at"]) == (e["payload"]["seq"] <= a["checkpoint"]) for e in events), "durability")
    require(any(c["connector_id"] == p and c["cursor"] == a["cursor"] for c in sql["connector_cursor"]), "cursor")


def source_contract(meta, sql):
    mapping = read(CATALOG / "mapping.json")
    inventory = read(CATALOG / "provider-state-manifest.json")
    require(meta["mapping"] == mapping["revision"] == inventory["baseline"]["mappingRevision"], "mapping")
    require(meta["sourceCommit"] == mapping["sourceBaseline"]["revision"] and
            meta["inventory"] == inventory["revision"], "V3 revision")
    definitions = mapping["sourceBaseline"]["ddl"]["tables"]
    require(sql.keys() == definitions.keys() and len(sql) == 49, "SQL graph")
    for name, definition in definitions.items():
        fields = definition["columns"]
        require(sql[name] and all(row.keys() == fields.keys() for row in sql[name]), "columns "+name)
        mandatory = [k for k,v in fields.items() if not v["nullable"]]
        for row in sql[name]:
            require(all(row[k] is not None for k in mandatory), "required field "+name)
    require(not any(r["completed_at"] for r in sql["document_cleanup"]), "GC boundary")
    require(all(r["revoked_at"] for r in sql["call_session"]), "call authority")
    for r in sql["purged_message_identity"]:
        require(not any(m["account_id"] == r["account_id"] and m["external_id"] == r["identity_key"]
                        for m in sql["message"]), "purged identity")
    for name, ref in read(SOURCE / "files.json").items():
        item = SOURCE / name
        require(item.stat().st_size == ref["size"] and sha(item.read_bytes()) == ref["sha256"], "file bytes")


def validate(meta, sql, data):
    boundary = meta["boundary"]
    require(meta["scope"] == "synthetic" and not meta["activationAllowed"] and not meta["dispatchAllowed"], "scope")
    require(boundary["writersQuiesced"] and not boundary["writers"] and not boundary["controllers"]
            and not boundary["gc"] and not boundary["providerAck"], "freeze")
    require(all(boundary[k] == boundary["id"] for k in ("sql","files","providers")), "boundary")
    source_contract(meta, sql)
    check_acl(sql, meta)
    check_delivery(sql)
    require({a["id"] for a in meta["accounts"]} == {a["id"] for a in sql["account"]}, "account set")
    for a in meta["accounts"]:
        require(a["snapshot"] == boundary["id"] and not a["registration"], "scope drift")
        check_account(a, sql, data)
    refs = read(SOURCE / "files.json")
    for item in sql["attachment"] + sql["story_media"] + sql["document_cleanup"]:
        file = refs[item["path"]]
        if "company_id" in item:
            require(item["company_id"] == file["tenant"], "media tenant")
        if item.get("status") == "available":
            require(int(item["size"]) == file["size"], "available media")
    for name in ("audit", "account_log"):
        value, called = meta["sequences"][name+"_id_seq"]
        require(called and int(value) == max(int(r["id"]) for r in sql[name]), "sequence")


def closed_db(path, schema, rows):
    require(not path.exists() and rows.keys() == schema.keys(), "SQLite table set")
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("PRAGMA journal_mode=DELETE")
        db.execute("PRAGMA synchronous=FULL")
        for table, columns in schema.items():
            db.execute(f"CREATE TABLE [{table}] ({columns})")
            for row in rows[table]:
                placeholders = ",".join("?" for _ in row)
                db.execute(f"INSERT INTO [{table}] VALUES ({placeholders})", row)
            count, = db.execute(f"SELECT count(*) FROM [{table}]").fetchone()
            require(count == len(rows[table]), "SQLite rows")
    inspect(path)


def inspect(path):
    require(not any(path.parent.glob(path.name+"-*")), "open SQLite sidecar")
    with closing(sqlite3.connect(path.as_uri()+"?mode=ro&immutable=1", uri=True)) as db:
        require(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "SQLite integrity")
        require(not db.execute("PRAGMA foreign_key_check").fetchall(), "SQLite reference")
        return {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = ?", ("table",))}


def first_party(store, path, source):
    definitions = store["firstPartySqliteTables"]
    schema, rows = {}, {}
    for table, decl in definitions.items():
        fields = decl["columns"]
        schema[table] = ",".join([f"[{name}] {kind}" for name,kind in fields.items()] + decl["tableConstraints"])
        rows[table] = [[v.encode() if k.startswith("BLOB") else v for k,v in zip(fields.values(), row, strict=True)]
                       for row in source[table]]
    require(rows.keys() == source.keys(), store["id"])
    closed_db(path, schema, rows)


def sdk(store, path, account):
    if store == "telegram.telethon_session":
        rows = {k: [] for k in TG_SCHEMA}
        rows.update(version=[[8]], sessions=[[0,None,None,b"",None,None]], update_state=[[0,2,0,1737014400,2]])
        closed_db(path, TG_SCHEMA, rows)
    elif store == "max.sdk_account":
        closed_db(path, MAX_SCHEMA, {"sessions":[["invalid-"+account["id"],account["device"],"", "",2,2,-1,-1,"",None]]})
    else:
        require(store == "whatsapp.sdk_session" and sha(path.read_bytes()) ==
                "6ef5b2720e5bb0c96777fd1d5bd59faf5038ab35648119326e0a0cc0dcabf10e", "WA session")
        require({"whatsmeow_device","whatsmeow_version","whatsmeow_sessions"} <= inspect(path), "WA SDK schema")


def native_files(meta, data):
    inventory = read(CATALOG / "provider-state-manifest.json")
    units = []
    for p, provider in inventory["providers"].items():
        accounts = [a for a in meta["accounts"] if a["provider"] == p]
        for store in provider["stores"]:
            scoped = store["scope"] == "account"
            for a in accounts if scoped else [None]:
                key = a["id"] if scoped else None
                locator = store["locator"].replace("<sha256-of-canonical-source-account-uuid>", sha(key.encode()) if key else "")
                path = TARGET / p / locator.replace("telegram (SDK base)", "telegram.session")
                if store["kind"] == "tree":
                    path.mkdir(parents=True, exist_ok=True)
                elif store["kind"] == "sdk_sqlite_family":
                    if p == "max":
                        a = dict(a, device=data[p]["calls"]["outgoing_devices"][0][1])
                    sdk(store["id"], path, a)
                elif store["kind"] == "sqlite":
                    name = {"max.calls_ledger":"calls","max.connector_ledger":"connector"}.get(store["id"], "registry")
                    first_party(store, path, data[p][key or name])
                require(path.is_dir() if store["kind"] == "tree" else path.is_file(), store["id"])
                units.append(dict(store=store["id"], account=key, path=str(path.relative_to(TARGET))))
    for unit in units:
        if unit["store"].endswith(".account_tree"):
            require(any((TARGET/unit["path"]).iterdir()), "empty account tree")
    for store, path in (("shared.business_sql","business.sql"), ("shared.documents","documents"),
                        ("shared.private_config","private/references.json")):
        units.append(dict(store=store,account=None,path=path))
    for tenant in {a["tenantId"] for a in meta["accounts"] if a["provider"] == "telegram"}:
        path = "telegram/settings/"+tenant+"/.telegram-app"
        require((TARGET/path).is_file(), "TG settings")
        units.append(dict(store="telegram.company_app_settings",tenant=tenant,path=path))
    units.sort(key=lambda x:(x["store"],x["path"]))
    write("native-units.json", dict(units=units, version=sqlite3.sqlite_version, method="cold-closed"))


def main():
    os.umask(0o077)
    meta, sql, data = [read(SOURCE / name) for name in ("boundary.json","rows.json","ledgers.json")]
    validate(meta, sql, data)
    for name in read(SOURCE / "files.json"):
        path = TARGET / name
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SOURCE / name, path)
        require(sha(path.read_bytes()) == sha((SOURCE / name).read_bytes()), "private copy")
    native_files(meta, data)
    for name in ("boundary.json","rows.json","ledgers.json","business.sql","files.json","manifest.json"):
        shutil.copyfile(SOURCE / name, TARGET / name)


if __name__ == "__main__":
    main()
