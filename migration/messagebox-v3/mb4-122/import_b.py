"""MB4-122 cold B import, interrupted checkpoint recovery and independent readback."""
from contextlib import contextmanager
import hashlib
import os
import re
import secrets
import shutil
import sys

import database_b as db
import delivery_b as delivery
import graph_b as graph
from snapshot_b import (HOME, PHYSICAL, ROOT, admission, digest, durable, encode, expect, images,
                        kit, pin, read, require, sha, storage_proof, sync_dir, tree, validate_input,
                        verify_native)


def job_folder():
    job = os.environ.get("JOB", "")
    require(re.fullmatch("job-[a-z0-9-]{1,32}", job), "job label")
    folder = HOME / job
    require(folder.resolve() == ROOT / folder and not folder.is_symlink(), "private job")
    if folder.exists():
        require(folder.is_dir() and folder.stat().st_uid == os.getuid()
                and folder.stat().st_mode & 0o7777 == 0o700, "job ACL")
    return folder


def retain(path, content):
    if path.exists():
        expected = content if isinstance(content, bytes) else encode(content)
        expect(path, hashlib.sha256(expected).hexdigest())
        require(path.stat().st_nlink == 1, "linked artifact")
    else:
        durable(path, content)


def publish(folder, name, record):
    slot = db.latest(folder)
    db.verify_prefix(folder, record)
    source = expect(slot / "target.pgdump", record["dump"])
    base = "paused" if name == "paused" else "post-import"
    retain(folder / (base + ".pgdump"), source.read_bytes())
    path = folder / (name + ".json")
    value = durable(path, record)
    print("RECEIPT=" + str(path), "RECEIPT_SHA256=" + value)


def preview(inputs):
    binding, b, _, _ = inputs
    meta, rows = validate_input(b)
    ledgers = read(PHYSICAL / "ledgers.json")
    delivery.hold_boundaries(meta, rows)
    streams = delivery.watermarks(meta, rows, ledgers)
    projected, media = graph.base_plan(rows, meta)
    tables = db.prepare(projected, meta["boundary"]["frozenAt"])
    counts = [{name: len(records) for name, records in phase.items()} for phase in projected] + [{}]
    for name, count in delivery.preview_j(rows, ledgers).items():
        phase = counts[5 if name in delivery.TABLES[2:] else 3]
        phase[name] = phase.get(name, 0) + count
    require(len(tables) == 83 and all(name in tables for phase in counts for name in phase),
            "0107 projection")
    review = delivery.private_review(rows, binding)
    plan = dict(task="MB4-092", state="DRY_RUN", binding=digest(binding), phases=counts,
                tables=len(rows), sourceRows=sum(map(len, rows.values())), available=len(media),
                streams=digest(streams), closed=delivery.closed_facts(rows), review=digest(review),
                transforms=["explicit_owner_suspended", "admin_to_tenant_admin", "private_media_key",
                            "historical_J_claim_only", "revoked_story_receipt", "expired_authority_excluded"],
                readyForImport=False, activationAllowed=False, dispatchAllowed=False, ackAllowed=False)
    return (meta, rows), review, plan


def original_j(folder, inputs, runtime, source):
    meta, rows = source
    _, _, candidate, ready = inputs
    pg, api = runtime
    frozen = meta["boundary"]["frozenAt"]
    first, second = graph.identity(rows, meta)
    second.update(graph.accounts(rows, meta))
    context = delivery.j_context([first, second, graph.routes(rows), graph.history(rows)], rows)
    tables = db.prepare([context], frozen)
    with kit.restored_target(pg, ready["backup"], candidate) as (cid, empty, observed):
        require(observed == ready["readback"], "J isolated restore")
        empty.rename(folder / "j-empty")
        sql_proof = db.source_readback(cid, rows, meta)
        db.write_batch(cid, context, tables)
        receipts = delivery.owner_batches(cid, api)
        data = delivery.normalized_rows(cid, frozen)
        proof = delivery.verify_j(data, rows)
    durable(folder / "j-private.json", data)
    return data, dict(receipts=receipts, sha256=proof), sql_proof


def plan(meta, rows, data):
    phases, descriptors = graph.projections(rows, meta, data)
    tables = db.prepare(phases, meta["boundary"]["frozenAt"])
    return phases, descriptors, tables


def reconcile_files(storage, candidate, descriptors, *, write=False):
    proof = storage_proof(candidate, storage, descriptors, write=write)
    private = storage / "private"
    meta, rows = read(private / "boundary.json"), read(private / "rows.json")
    proof["streams"] = delivery.watermarks(meta, rows, read(private / "ledgers.json"))
    proof["closed"] = delivery.closed_facts(rows)
    proof["source"] = {name: dict(rows=len(values), sha256=digest(values)) for name, values in rows.items()}
    return proof


def complete(cid, folder, report, prepared):
    phases, _, states = prepared
    require(db.cursor(cid, states) == len(phases), "incomplete import")
    repeat = db.advance(cid, prepared, len(phases))
    require(repeat == [] and db.cursor(cid, states) == len(phases), "repeat changed target")
    retain(folder / "scopes.json", db.reconcile_scopes(cid, phases))
    report.update(cursor=len(phases), repeatWrites=len(repeat), target=states[-1], state="READBACK_COMPLETE")
    db.verify_trace(report, states)
    return "readback", report


def advance(cid, folder, report, prepared, pause=False):
    phases, tables, states = prepared
    position = db.cursor(cid, states)
    require(position == report["cursor"], "cursor changed")
    for step in range(position + 1, len(phases) + 1):
        require(digest(tree(folder / "storage")) == report["storage"]["sha256"], "storage drift")
        if pause and step == 4:
            xid = db.write_batch(cid, phases[3], tables)
            require(db.outcome(cid, xid) == "committed" and db.cursor(cid, states) == 4, "P4 transaction")
            report.update(pending=dict(step=4, xid=xid, sha256=digest(states[4])), state="PENDING_READBACK")
            return "paused", db.seal_step(cid, folder, report, step)
        report["trace"].extend(db.advance(cid, prepared, step))
        report = db.seal_step(cid, folder, report, step)
    return complete(cid, folder, report, prepared)


def start(folder, inputs, runtime, pause):
    binding, _, candidate, ready = inputs
    source_rows, review, planned = preview(inputs)
    folder.mkdir(mode=0o700)
    sync_dir(HOME)
    durable(folder / "review.json", review)
    data, j, source = original_j(folder, inputs, runtime, source_rows)
    phases, descriptors, tables = plan(*source_rows, data)
    require(planned["phases"] == [{k: len(v) for k, v in p.items()} for p in phases], "owner counts")
    with kit.restored_target(runtime[0], ready["backup"], candidate) as (cid, storage, observed):
        require(observed == ready["readback"], "restored baseline")
        storage.rename(folder / "storage.pending")
        files = reconcile_files(folder / "storage.pending", candidate, descriptors, write=True)
        (folder / "storage.pending").rename(folder / "storage")
        sync_dir(folder)
        require(files["closed"] == planned["closed"] and digest(files["streams"]) == planned["streams"],
                "closed evidence")
        states = db.expected_states(cid, phases, tables)
        require(db.cursor(cid, states) == 0, "expected empty target")
        report = dict(task="MB4-122", job=folder.name, binding=binding, j=j, source=source,
                      storage=files, restored=observed, syntheticOnly=True, productReady=False,
                      activationAllowed=False, dispatchAllowed=False, ackAllowed=False, cleanupAllowed=False,
                      trace=[], cursor=0)
        checkpoint = db.seal_step(cid, folder, report, 0)
        return advance(cid, folder, checkpoint, (phases, tables, states), pause)


def previous(folder, inputs, resume=False):
    binding, _, candidate, ready = inputs
    if resume:
        require(not (folder / "readback.json").exists(), "already complete")
        receipt, dump = db.load_step(folder, pin("RECEIPT_SHA256"))
    else:
        receipt = read(expect(folder / "readback.json", pin("RECEIPT_SHA256")))
        require(receipt["state"] == "READBACK_COMPLETE" and receipt["repeatWrites"] == 0, "not complete")
        dump = expect(folder / "post-import.pgdump", receipt["dump"])
        slot = db.latest(folder)
        require(slot.name == "step-6", "missing final checkpoint")
        expect(slot / "target.pgdump", receipt["dump"])
        require(read(slot / "receipt.json") == {**{k: v for k, v in receipt.items()
                if k not in ("target", "repeatWrites")}, "state": "CHECKPOINT"}, "final checkpoint")
    require(receipt["job"] == folder.name and receipt["binding"] == binding
            and receipt["restored"] == ready["readback"] and receipt["task"] == "MB4-122"
            and receipt["syntheticOnly"] is True and all(receipt[key] is False for key in
            ("activationAllowed", "dispatchAllowed", "productReady", "ackAllowed", "cleanupAllowed")),
            "foreign receipt")
    db.verify_prefix(folder, receipt)
    data = read(expect(folder / "j-private.json", receipt["j"]["sha256"]))
    (meta, rows), review, _ = preview(inputs)
    expect(folder / "review.json", digest(review))
    delivery.verify_j(data, rows)
    phases, descriptors, tables = plan(meta, rows, data)
    require(reconcile_files(folder / "storage", candidate, descriptors) == receipt["storage"], "private store readback")
    return receipt, dump, phases, tables


def resume(folder, inputs, runtime):
    report, dump, phases, tables = previous(folder, inputs, resume=True)
    _, _, candidate, ready = inputs
    with db.reopen(runtime[0], candidate, ready, dump) as cid:
        states = db.expected_states(cid, phases, tables)
        db.verify_trace(report, states)
        if "pending" in report:
            retain(folder / "paused.pgdump", dump.read_bytes())
            retain(folder / "paused.json", report)
            pending = report.pop("pending")
            position = db.cursor(cid, states)
            require(position == pending["step"] == report["cursor"] + 1 == 4
                    and digest(states[position]) == pending["sha256"], "unresolved P4")
            report.update(resumedFrom=pin("RECEIPT_SHA256"), cursor=position)
            report["trace"].append(dict(**pending, event="recovered_from_readback", cursor=position))
        return advance(cid, folder, report, (phases, tables, states))


@contextmanager
def imported_target(consumer=None):
    """For MB4-093/094 under the same exclusive Make lock. Each consumer gets a new disposable copy."""
    inputs = admission()
    folder = job_folder()
    _, _, candidate, ready = inputs
    report, dump, phases, tables = previous(folder, inputs)
    with images(candidate) as (pg, _), db.reopen(pg, candidate, ready, dump) as cid:
        states = db.expected_states(cid, phases, tables)
        require(db.cursor(cid, states) == len(phases) == report["cursor"]
                and states[-1] == report["target"], "post-import target drift")
        db.verify_trace(report, states)
        expect(folder / "scopes.json", digest(db.reconcile_scopes(cid, phases)))
        storage = folder / "storage"
        if consumer is not None:
            require(consumer in ("MB4-093", "MB4-094"), "rehearsal consumer")
            copy = folder / (consumer + "-" + secrets.token_hex(8))
            shutil.copytree(storage, copy, symlinks=True)
            require(digest(tree(copy)) == report["storage"]["sha256"], "consumer storage")
            storage = copy
        yield cid, storage, report
    require(admission()[0] == inputs[0], "inputs changed")


def main():
    os.umask(0o077)
    require(len(sys.argv) == 2 and sys.argv[1] in ("dry-run", "import", "interrupt", "resume",
            "readback", "review"), "action")
    action = sys.argv[1]
    if action == "dry-run":
        inputs = admission()
        _, _, plan = preview(inputs)
        plan["native"] = verify_native(inputs[2], PHYSICAL)
        require(admission()[0] == inputs[0], "dry run input drift")
        print(encode(plan).decode())
        return
    folder = job_folder()
    if action in ("readback", "review") or (action == "import" and folder.exists()):
        with imported_target() as (_, _, report):
            storage = report["storage"]
            hashes = dict(projectionSha256=digest([report["target"], storage["sha256"]]),
                          ledgerSha256=digest([report["j"]["sha256"], storage["streams"]]),
                          quarantine=digest(storage["closed"]), review=sha(folder / "review.json"),
                          scopes=sha(folder / "scopes.json"), productReady=False)
        print(encode(hashes).decode())
        if action == "review" and storage["closed"]:
            raise SystemExit(3)
        return
    inputs = admission()
    with images(inputs[2]) as runtime:
        if action == "resume":
            name, report = resume(folder, inputs, runtime)
        else:
            name, report = start(folder, inputs, runtime, action == "interrupt")
    require(admission()[0] == inputs[0] and digest(tree(folder / "storage")) == report["storage"]["sha256"],
            "inputs changed during import")
    publish(folder, name, report)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        reason = str(error) if isinstance(error, ValueError) else ""
        code = reason if re.fullmatch("[a-zA-Z0-9 _-]{2,64}", reason) else type(error).__name__
        print("IMPORT_REFUSED", code, file=sys.stderr)
        raise SystemExit(2) from None
