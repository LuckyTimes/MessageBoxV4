"""Offline PostgreSQL loader confined to the MB4-121 disposable containers."""
from base64 import b64encode
from contextlib import contextmanager
import hashlib
import secrets
from pathlib import Path
import re

from snapshot_b import PHYSICAL, digest, durable, encode, expect, kit, read, require, sha, sync_dir

SNAPSHOT = Path("apps/api/drizzle/meta/0107_snapshot.json")
EMPTY = dict(count=0, sha256=hashlib.sha256(b"").hexdigest())
BEGIN = r"""\set VERBOSITY terse
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL TIME ZONE $$UTC$$;
SET LOCAL lock_timeout = 3000;
SET LOCAL statement_timeout = 15000;
"""
TARGET = """
DO $guard$
BEGIN
 IF current_database() <> $$mb4_synthetic_verify$$ OR current_user <> $$postgres$$
    OR inet_server_addr() IS NOT NULL OR pg_is_in_recovery()
    OR EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname=current_database()
               AND backend_type=$$client backend$$ AND pid <> pg_backend_pid())
 THEN RAISE EXCEPTION $$target is not a cold local fixture$$; END IF;
END;
$guard$;
"""


def relation(name):
    require(re.fullmatch("[a-z_]+[.][a-z_][a-z_0-9]*", name), "unexpected relation")
    return ".".join(chr(34) + word + chr(34) for word in name.split("."))


def typed_input(batch):
    # COPY carries one base64 record. The SQL text never embeds a business value.
    data = b64encode(encode(batch)).decode()
    return r"""
CREATE TEMP TABLE transfer(payload text NOT NULL) ON COMMIT DROP;
COPY transfer FROM STDIN;
""" + data + r"""
\.
CREATE TEMP TABLE incoming ON COMMIT DROP AS
 SELECT convert_from(decode(payload, $$base64$$), $$UTF8$$)::jsonb AS fields FROM transfer;
"""


def rows_for(name):
    table = relation(name)
    return "jsonb_populate_recordset(NULL::%s, (SELECT fields -> $n$%s$n$ FROM incoming))" % (table, name)


def signature(name, source):
    # Binary records keep SQL NULL distinct from JSON null, and retain int8 and UTC microseconds.
    relation(name)
    return """SELECT $n$%s$n$, count(*),
        encode(sha256(coalesce(string_agg(k, $$$$::bytea ORDER BY k), $$$$::bytea)), $$hex$$)
        FROM (SELECT sha256(record_send(t)) AS k FROM %s AS t) records;""" % (name, source)


def signatures(cid, names, *, batch=None, db=kit.DB):
    query = BEGIN + (TARGET if db == kit.DB else "")
    if batch is not None:
        query += typed_input(batch)
    query += "\n".join(signature(n, rows_for(n) if batch is not None else relation(n)) for n in names)
    data = kit.sql(cid, query + "\nCOMMIT;", db)
    result = {}
    for line in data.decode().splitlines():
        name, count, value = line.split("|")
        result[name] = dict(count=int(count), sha256=value)
    require(set(result) == set(names), "readback coverage")
    return result


def source_readback(cid, rows, meta):
    kit.sql(cid, (PHYSICAL / "business.sql").read_bytes(), "postgres")
    batch = {"source_b." + k: v for k, v in rows.items()}
    stamps = signatures(cid, batch, db="postgres")
    require(stamps == signatures(cid, batch, db="postgres", batch=batch), "SQL differs from rows.json")
    for seq, (value, called) in meta["sequences"].items():
        name = relation("source_b." + seq)
        actual = kit.sql(cid, f"SELECT last_value, is_called FROM {name};", "postgres").strip()
        require(actual == (value + ("|t" if called else "|f")).encode(), "source bigint sequence")
        # Only the disposable source_b landing copy, never the sealed source or the V4 ledger.
        following = kit.sql(cid, "SELECT nextval($s$%s$s$::regclass);" % name, "postgres").strip()
        require(following == str(int(value) + 1).encode(), "next source bigint")
    return dict(tables=stamps, sequences=meta["sequences"])


def prepare(phases, frozen):
    tables = read(SNAPSHOT)["tables"]
    touched = set()
    for phase in phases:
        for name, rows in phase.items():
            require(name not in touched and rows, "empty or overlapping batch " + name)
            touched.add(name)
            columns = tables[name]["columns"]
            mandatory = {k for k, v in columns.items() if v["notNull"]}
            for row in rows:
                for key in ("created_at", "updated_at"):
                    if key in columns:
                        row.setdefault(key, frozen)
                require(row.keys() <= columns.keys() and all(row.get(k) is not None for k in mandatory),
                        "column coverage " + name)
    return tables


def insert_table(name, columns):
    target, incoming = relation(name), rows_for(name)
    if name != "messaging.messages":
        return f"INSERT INTO {target} SELECT * FROM {incoming};"
    # 058_003 requires a single finalization after inserting the message with no binding.
    rest = [k for k in columns if k not in ("attachment_ids", "attachment_binding_proof")]
    require(all(re.fullmatch("[a-z_]+", k) for k in rest), "unexpected message column")
    names = ",".join(chr(34) + k + chr(34) for k in rest)
    return f"""INSERT INTO {target} ({names}) SELECT {names} FROM {incoming};
        UPDATE {target} m SET attachment_ids=r.attachment_ids, attachment_binding_proof=r.attachment_binding_proof
        FROM {incoming} r WHERE m.tenant_id=r.tenant_id AND m.id=r.id AND r.attachment_binding_proof IS NOT NULL;"""


def write_batch(cid, batch, tables, rollback=False):
    query = BEGIN + TARGET + typed_input(batch)
    query += "\n".join("LOCK TABLE " + relation(name) + " IN EXCLUSIVE MODE;" for name in sorted(batch))
    query += "\n".join(insert_table(name, tables[name]["columns"]) for name in batch)
    query += "\nSELECT pg_current_xact_id()::text;\n" + ("ROLLBACK;" if rollback else "COMMIT;")
    xid = kit.sql(cid, query).decode().strip()
    require(xid.isdecimal(), "transaction identity")
    return xid


def outcome(cid, xid):
    require(xid.isdecimal(), "transaction identity")
    result = kit.sql(cid, f"SELECT pg_xact_status({xid}::text::xid8);").decode().strip()
    require(result in ("committed", "aborted"), "unresolved transaction")
    return result


def expected_states(cid, phases, tables):
    expected = [{name: EMPTY for name in tables}]
    for part in phases:
        signature_set = signatures(cid, part, batch=part)
        require(all(signature_set[k]["count"] == len(rows) for k, rows in part.items()), "batch counts")
        expected.append({**expected[-1], **signature_set})
    return expected


def cursor(cid, states):
    actual = signatures(cid, states[0])
    matches = [i for i, wanted in enumerate(states) if actual == wanted]
    require(len(matches) == 1, "partial, changed or unexplained target")
    return matches[0]


def advance(cid, plan, end):
    phases, tables, states = plan
    position = cursor(cid, states)
    require(position <= end <= len(phases), "unproved cursor")
    trace = []
    for step in range(position + 1, end + 1):
        batch = phases[step - 1]
        if step == 3:
            xid = write_batch(cid, batch, tables, rollback=True)
            require(outcome(cid, xid) == "aborted" and cursor(cid, states) == step - 1, "rollback proof")
            trace.append(dict(step=step, event="aborted", xid=xid, cursor=step - 1))
        xid = write_batch(cid, batch, tables)
        # Discard the write response. Reconnect and resolve from XID and every target table.
        require(outcome(cid, xid) == "committed" and cursor(cid, states) == step, "commit readback")
        trace.append(dict(step=step, event="committed", xid=xid, cursor=step, sha256=digest(states[step])))
    return trace


def scoped_signature(name, source):
    relation(name)
    tenant = "id" if name == "workspaces.workspaces" else "tenant_id"
    account = "id" if name == "connections.accounts" else "account_id"
    return """SELECT $n$%s$n$, tenant, account, count(*),
        encode(sha256(string_agg(k, $$$$::bytea ORDER BY k)), $$hex$$)
        FROM (SELECT to_jsonb(t)->>$n$%s$n$ AS tenant, to_jsonb(t)->>$n$%s$n$ AS account,
              sha256(record_send(t)) AS k FROM %s AS t) records
        GROUP BY tenant, account ORDER BY tenant, account;""" % (name, tenant, account, source)


def reconcile_scopes(cid, phases):
    batch = {name: rows for phase in phases for name, rows in phase.items()}
    query = BEGIN + TARGET + typed_input(batch)
    for name in sorted(batch):
        expected = scoped_signature(name, rows_for(name))
        actual = scoped_signature(name, relation(name))
        query += expected + "\n" + actual + "\n"
    lines = kit.sql(cid, query + "COMMIT;").decode().splitlines()
    result = {}
    for line in lines:
        name, tenant, account, count, value = line.split("|")
        require(tenant and name in batch and int(count) > 0, "missing tenant scope")
        scope = digest([tenant, account or None])
        result.setdefault(name, {}).setdefault(scope, []).append(dict(count=int(count), sha256=value))
    require(result.keys() == batch.keys(), "missing scoped table")
    for name, scopes in result.items():
        require(all(len(pair) == 2 and pair[0] == pair[1] for pair in scopes.values())
                and sum(pair[0]["count"] for pair in scopes.values()) == len(batch[name]),
                "tenant or account mismatch")
    return {name: {key: pair[0] for key, pair in scopes.items()} for name, scopes in result.items()}


def latest(folder):
    slots = [folder / f"step-{n}" for n in range(7)]
    present = [path for path in slots if path.exists() or path.is_symlink()]
    require(present and present == slots[:len(present)] and set(folder.glob("step-*")) == set(present)
            and all(p.is_dir() and not p.is_symlink() for p in present), "journal gap")
    return present[-1]


def seal_step(cid, folder, report, position):
    # The disposable database disappears on teardown. Only a complete dump plus
    # its exact cursor can survive. No caller observes a half-written pair.
    slot = folder / f"step-{position}"
    staging = folder / ("pending-" + secrets.token_hex(12))
    staging.mkdir(mode=0o700)
    dump = kit.docker("exec", cid, "pg_dump", "-h", "/tmp", "-Fc", kit.DB)
    value = durable(staging / "target.pgdump", dump)
    checkpoint = dict(report, dump=value)
    if "pending" not in report:
        checkpoint.update(cursor=position, state="CHECKPOINT")
    receipt = durable(staging / "receipt.json", checkpoint)
    require(not slot.exists() and not slot.is_symlink()
            and (not position or latest(folder) == folder / f"step-{position - 1}"), "stale checkpoint")
    staging.rename(slot)
    sync_dir(folder)
    print("CHECKPOINT=" + str(position), "CHECKPOINT_SHA256=" + receipt, flush=True)
    return checkpoint


def load_step(folder, pin):
    slot = latest(folder)
    path = expect(slot / "receipt.json", pin)
    report = read(path)
    require(encode(report) == path.read_bytes(), "noncanonical receipt")
    position = report["cursor"] + int("pending" in report)
    require(slot.name == f"step-{position}" and
            report["state"] == ("PENDING_READBACK" if "pending" in report else "CHECKPOINT"),
            "wrong journal state")
    return report, expect(slot / "target.pgdump", report["dump"])


def verify_prefix(folder, final):
    # Reconstruct the prior cursor and trace from the independently pinned tail.
    length = final["cursor"] + int("pending" in final)
    fields = ("job", "task", "binding", "source", "restored", "j", "storage", "syntheticOnly",
              "activationAllowed", "dispatchAllowed", "productReady", "cleanupAllowed", "ackAllowed")
    for step in range(length + 1):
        slot = folder / f"step-{step}"
        require(not (slot / "receipt.json").is_symlink(), "linked checkpoint")
        record = read(slot / "receipt.json")
        expect(slot / "target.pgdump", record["dump"])
        paused = step == 4 and ("pending" in final or "resumedFrom" in final)
        cursor = step - int(paused)
        require(all(record[key] == final[key] for key in fields) and record["cursor"] == cursor
                and record["state"] == ("PENDING_READBACK" if paused else "CHECKPOINT")
                and record["trace"] == [t for t in final["trace"] if t["step"] <= cursor], "journal drift")
        if paused and "resumedFrom" in final:
            expect(slot / "receipt.json", final["resumedFrom"])
            expect(folder / "paused.json", final["resumedFrom"])
            expect(folder / "paused.pgdump", record["dump"])
            require(final["trace"][4] == dict(**record["pending"], cursor=4,
                    event="recovered_from_readback"), "wrong recovered transaction")


def verify_trace(report, states):
    cursor = report["cursor"]
    expected = []
    for step in range(1, cursor + 1):
        if step == 3:
            expected.append(dict(step=3, event="aborted", cursor=2))
        event = "recovered_from_readback" if step == 4 and "resumedFrom" in report else "committed"
        expected.append(dict(step=step, event=event, cursor=step, sha256=digest(states[step])))
    trace = report["trace"]
    require(all(t["xid"].isdecimal() for t in trace) and
            [{k: v for k, v in t.items() if k != "xid"} for t in trace] == expected, "trace mismatch")


@contextmanager
def reopen(image, candidate, ready, path):
    with kit.database(image) as (cid, _):
        kit.sql(cid, """CREATE ROLE mb4_runtime LOGIN NOINHERIT;
            CREATE ROLE mb4_migrator LOGIN NOINHERIT;
            GRANT CONNECT, CREATE ON DATABASE mb4_synthetic_verify TO mb4_migrator;
            GRANT CONNECT ON DATABASE mb4_synthetic_verify TO mb4_runtime;""")
        kit.docker("exec", "-i", cid, "pg_restore", "-h", "/tmp", "--exit-on-error",
                   "--single-transaction", "-d", kit.DB, data=path.read_bytes())
        observed = kit.probes(cid, candidate)
        for key in ("roles", "ledger", "schema"):
            require(observed[key] == ready["readback"][key], "restore " + key)
        yield cid
