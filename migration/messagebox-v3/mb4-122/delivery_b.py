"""Keep the original J admission separate from B. No worker, dispatch or ACK."""
from datetime import datetime
import hashlib
import json
import re
import secrets
from pathlib import Path

from graph_b import one
from snapshot_b import KIT, LOGICAL, MIG, PHYSICAL, digest, kit, read, require, sha

J = LOGICAL / "B/j"
TABLES = ("messaging.messages", "messaging.dialog_commands", "messaging.send_attempts",
          "messaging.outgoing_outbox")


def j_context(phases, r):
    # J predates the imported account floor. Use a separate restore for this slice.
    # The complete B target always retains the floor.
    keys = {m["account_id"] for m in r["message"] if m["direction"] == "outbound"}
    context = {}
    conversations = [c for c in phases[2]["messaging.conversations"] if c["account_id"] in keys]
    subjects = {c["subject_id"] for c in conversations}
    context["connections.accounts"] = [dict(a, accept_messages_after=None)
        for a in phases[1]["connections.accounts"] if a["id"] in keys]
    context["messaging.subjects"] = [s for s in phases[2]["messaging.subjects"] if s["id"] in subjects]
    context["messaging.conversations"] = conversations
    context["messaging.responsibilities"] = [s for s in phases[3]["messaging.responsibilities"]
                                             if s["subject_id"] in subjects]
    require(all(len(rows) == 3 for rows in context.values()), "J seed")
    return context


def owner_batches(cid, image):
    admission = read(J / "d13-admission.json")
    marker = admission["databaseMarker"]
    require(marker == "messagebox-fixture:mb4020_mb4120_j_120" and not admission["dispatchAllowed"],
            "J scope")
    for name, value in admission["migrationFiles"].items():
        require(sha(Path("apps/api/drizzle") / name) == value, "J migration")
    password = secrets.token_hex(32)
    kit.sql(cid, """COMMENT ON DATABASE mb4_synthetic_verify IS $j$%s$j$;
        ALTER ROLE mb4_runtime PASSWORD $j$%s$j$;""" % (marker, password))
    receipts = kit.docker("run", "--rm", *kit.SAFE, "--network=container:" + cid, "--user", kit.USER,
        "--no-healthcheck", "--env", "J_PASSWORD", *kit.mount(J, "/j"),
        *kit.mount(KIT / "owner-j.mjs", "/app/owner-j.mjs"),
        "--entrypoint", "node", image, "/app/owner-j.mjs", env={"J_PASSWORD": password})
    result = json.loads(receipts)
    require(len(result) == len(admission["batches"]) == 2, "D13 batch readback")
    return result


def normalized_rows(cid, frozen):
    data = {}
    for table in TABLES:
        # Owner-generated insertion times are local to the J projection. Only the original
        # attempt timestamp and message occurred_at belong to V3.
        rows = json.loads(kit.sql(cid, f"SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)) FROM {table} t;"))
        for row in rows:
            if table != "messaging.send_attempts":
                row["created_at"] = frozen
            row["updated_at"] = frozen
            if table == "messaging.outgoing_outbox":
                row["next_run_at"] = frozen
        data[table] = rows
    return {name: sorted(values, key=lambda row: row.get("id", row.get("result_id")))
            for name, values in data.items()}


def verify_command(graph, data):
    m, command, box = graph["message"], graph["command"], graph["outbox"]
    tenant = graph["company"]["id"]
    saved = one(data["messaging.messages"], tenant_id=tenant, id=m["id"], account_id=m["account_id"],
                subject_id=m["subject_id"], conversation_id=m["conversation_id"], session_id=m["session_id"],
                history_group_id=graph["responsibility"]["group_id"], text=m["text"], status=box["state"])
    require(datetime.fromisoformat(saved["occurred_at"]) == datetime.fromisoformat(m["occurred_at"])
            and saved["author"]["user_id"] == command["actor_id"], "J attribution")
    observed = one(data["messaging.dialog_commands"], tenant_id=tenant, actor_user_id=command["actor_id"],
                   result_id=m["id"], request_hash=command["request_hash"], client_key=command["key"])
    receipt = observed["result"]
    original = json.dumps(graph, separators=(",", ":"), ensure_ascii=False).encode()
    require(receipt["state"] == box["state"] and receipt["sourceCommand"]["resultId"] == m["id"]
            and receipt["lookup"] == ("absent" if box["state"] == "queued" else "held_missing_dispatch_proof")
            and receipt["sourceSha256"] == hashlib.sha256(original).hexdigest()
            and receipt["sourceCommand"]["response"] == command["response"]
            and receipt["sourceClaim"] == dict(attempts=box["attempts"], claimedAt=box["claimed_at"])
            and receipt["initialAttemptId"] == graph["send_attempt"][0]["key"]
            and receipt["currentProviderKey"] == box["provider_key"]
            and receipt["currentAttemptId"] == box["provider_key"]
            and not receipt["dispatchAllowed"] and not receipt["retryAllowed"], "J receipt")
    out = one(data["messaging.outgoing_outbox"], id=box["id"], tenant_id=tenant, message_id=m["id"],
              current_attempt_id=box["provider_key"], assignment_version=box["assignment_version"],
              original_group_id=saved["history_group_id"], actor_user_id=command["actor_id"])
    blocked = ("original_command_key", "original_session_reference", "claim_id", "claim_attempt_id",
               "claimed_at", "lease_expires_at", "prepared_dispatch", "last_initiated_at",
               "consent_id", "consent_version", "consent_authority_stamp")
    require(all(out[k] is None for k in blocked) and out["initiation_count"] == 0, "dispatch")
    for attempt in graph["send_attempt"]:
        key = attempt["key"]
        found = one(data["messaging.send_attempts"], tenant_id=tenant, id=key, message_id=m["id"],
                    provider_key=key, external_id=attempt["external_id"], retryable=False,
                    status=box["state"] if key == box["provider_key"] else "failed")
        require(datetime.fromisoformat(found["created_at"]) == datetime.fromisoformat(attempt["created_at"]),
                "attempt time")


def verify_j(data, r):
    require([len(data[t]) for t in TABLES] == [3, 3, 4, 3], "J totals")
    for graph in read(J / "v3-snapshot.json")["rows"]:
        verify_command(graph, data)
        key = graph["message"]["id"]
        b = one(r["message"], id=key)
        out = one(data["messaging.outgoing_outbox"], message_id=key)
        subject = one(r["subject"], id=b["subject_id"], company_id=b["company_id"])
        account = one(r["account"], id=b["account_id"], company_id=b["company_id"])
        require(out["dialog_generation"] == subject["dialog_generation"]
                and out["account_config_version"] == account["config_version"]
                and out["original_group_id"] == b["history_group_id"], "J to B")
    return digest(data)


def event_disposition(r, account, event):
    p = event["payload"]
    require(p["account"] == account["id"] and p["event"] == event["event_id"]
            and event["connector_id"] == account["connector"], "inbound scope")
    route = one(r["conversation"], account_id=account["id"], company_id=account["tenantId"],
                external_id=p["chat"])
    boundary = one(r["dialog_purge_boundary"], conversation_id=route["id"])
    deleted = [x for x in r["purged_message_identity"] if x["account_id"] == account["id"]
               and x["external_conversation_id"] == p["chat"] and x["identity_key"] == p["message"]]
    messages = [m for m in r["message"] if m["account_id"] == account["id"]
                and m["conversation_id"] == route["id"] and m["external_id"] == p["message"]]
    require(len(messages) + len(deleted) == 1, "tombstone or message")
    committed = p["seq"] <= account["checkpoint"]
    require(committed == bool(event["processed_at"]), "business commit")
    if deleted:
        require(deleted[0]["identity_kind"] == "external" and committed, "purge gap")
        return "suppressed"
    require(messages[0]["company_id"] == account["tenantId"]
            and messages[0]["occurred_at"] > boundary["purged_at"], "purge or tenant conflict")
    one(r["attachment"], message_id=messages[0]["id"], company_id=account["tenantId"], status="available")
    return "committed" if committed else "pending"


def watermarks(meta, rows, ledgers):
    proof = []
    for a in meta["accounts"]:
        key, provider = a["id"], a["provider"]
        native = ledgers[provider]["connector" if provider == "max" else key]
        if provider == "max":
            require([key, a["ack"]] in native["acks"] and [key, a["checkpoint"]] in native["checkpoints"],
                    "MAX ACK")
        elif provider == "telegram":
            require(["ack", str(a["ack"])] in native["meta"] and
                    [a["cursor"], 0, a["checkpoint"]] in native["checkpoints"], "TG ACK")
        else:
            require(provider == "whatsapp" and ["ack", a["ack"]] in native["metadata"] and
                    [a["checkpoint"], a["cursor"]] in native["checkpoints"], "WA ACK")
        one(rows["connector_cursor"], connector_id=provider, cursor=a["cursor"])
        events = [e for e in rows["connector_event"] if e["account_id"] == key]
        offset = {"max": 3, "telegram": 1, "whatsapp": 2}[provider]
        require([e["payload"] for e in events] == [json.loads(e[offset]) for e in native["events"]]
                and [a["ack"], a["checkpoint"], a["durable"], len(events)] == [1, 2, 3, 3]
                and [e["payload"]["seq"] for e in events] == list(range(1, len(events) + 1))
                and len({e["event_id"] for e in events}) == len(events), "native event continuity")
        states = [event_disposition(rows, a, e) for e in events]
        require(states == ["suppressed", "committed", "pending"], "event sequence")
        call = one(rows["purged_call_identity"], account_id=key)
        require(not any(c["account_id"] == key and c["generation"] == call["generation"]
                        and c["provider_call_id"] == call["provider_call_id"] for c in rows["call_history"]),
                "purged call reappeared")
        proof.append(dict(account=digest(key), provider=provider, ack=a["ack"], checkpoint=a["checkpoint"],
                          cursor=digest(a["cursor"]), durable=len(events), events=digest(events), states=states))
    return proof


# References point into immutable private/rows.json. No source values enter the public report.
HOLDS = {
    "schema_migration": "source_ddl_evidence_only",
    "auth_session api_cursor account_log_cursor login_attempt": "no_reusable_auth_or_throttle",
    "dialog_integration dialog_integration_mapping": "disabled_unverifiable_key_and_origin",
    "dialog_embed_launch dialog_embed_session call_session": "consumed_expired_or_revoked",
    "connector_config": "private_configuration_no_live_binding",
    "group_transfer session_event_suppression": "no_standalone_history_carrier",
    "dialog_purge_boundary purged_message_identity purged_call_identity": "no_adjacent_generation_or_original_uuid",
    "document_cleanup": "no_owned_upload_binding",
    "audit": "no_legacy_audit_carrier",
    "account_log": "dedupe_key_outside_0107_domain",
    "connector_cursor connector_event": "native_ledger_only_no_versioned_envelope_or_origin",
    "realtime_client realtime_observation realtime_invalidation": "privacy_pending_no_reconnect",
    "community_snapshot community_node": "no_authoritative_root_revision",
    "contact_story story_media story_media_gc": "receipt_only_revoked_unverified_author_no_gc",
}


def held_rows(rows):
    accounts = {a["id"]: a["messenger"] for a in rows["account"]}
    reasons = {k: reason for names, reason in HOLDS.items() for k in names.split()}
    reasons["attachment"] = "unbound_retry_no_upload"
    reasons["call_history"] = "non_telegram_no_history_publication"
    for table, reason in reasons.items():
        subset = list(enumerate(rows[table]))
        if table == "attachment":
            subset = [(i, a) for i, a in subset if not a["message_id"]]
        if table == "call_history":
            subset = [(i, c) for i, c in subset if accounts[c["account_id"]] != "telegram"]
        require(subset, "missing historical evidence")
        yield table, reason, subset


def closed_facts(rows):
    return {table: dict(reason=reason, rows=len(subset), sha256=digest([r for _, r in subset]))
            for table, reason, subset in held_rows(rows)}


def private_review(rows, binding):
    # Indices refer to the unfiltered, sealed array, including for mixed tables.
    owners = {item["id"]: item["accountableOwner"] for item in read(MIG / "mapping.json")["mappings"]}
    files = read(PHYSICAL / "files.json")
    records = []
    for table, reason, subset in held_rows(rows):
        for index, row in subset:
            ref = dict(pointer=f"/{table}/{index}", sha256=digest(row), reason=reason,
                       owner=owners[table], grant=False)
            if "path" in row:
                file = files[row["path"]]
                ref.update(declared=row.get("size"), stored=file["size"], fileSha256=file["sha256"])
            records.append(ref)
    return dict(binding=digest(binding), source=sha(PHYSICAL / "rows.json"), records=records,
                closed=digest(closed_facts(rows)), status="HOLD", activationAllowed=False)


def hold_boundaries(meta, rows):
    at = meta["boundary"]["frozenAt"]
    require([m["version"] for m in rows["schema_migration"]] == [f"{i:03d}" for i in range(1, 17)],
            "source migration chain")
    for name in ("auth_session", "api_cursor", "account_log_cursor", "dialog_embed_session",
                 "dialog_embed_launch", "realtime_client"):
        require(all(r["expires_at"] <= at for r in rows[name]), "unexpected authority")
    require(all(r["revoked_at"] and r["revoked_at"] <= at for r in rows["call_session"])
            and all(r["consumed_at"] and r["consumed_at"] <= at for r in rows["dialog_embed_launch"])
            and all(not r["enabled"] for r in rows["dialog_integration"] + rows["dialog_integration_mapping"]),
            "live session or integration")
    for row in rows["account_log"]:
        one(rows["account"], company_id=row["company_id"], id=row["account_id"])
        require(not re.fullmatch("(?:[0-9a-f]{32}|[0-9a-f]{64}|event:[0-9a-f]{32})", row["dedupe_key"]),
                "legacy log needs owner reassessment")
    files = read(PHYSICAL / "files.json")
    for row in rows["document_cleanup"]:
        one(rows["subject"], id=row["subject_id"], company_id=row["company_id"])
        require(files[row["path"]]["tenant"] == row["company_id"] and not row["completed_at"]
                and all(a["path"] != row["path"] for a in rows["attachment"]), "cleanup conflict")
    for root in rows["community_snapshot"]:
        node = one(rows["community_node"], id=root["root_id"], parent_id=None, kind="community")
        one(rows["account"], id=node["account_id"], messenger="whatsapp")
        one(rows["community_node"], parent_id=node["id"], account_id=node["account_id"], kind="group")
    require(all(item["privacy_changed"] for item in rows["realtime_invalidation"]), "privacy obligation")


def preview_j(rows, ledgers):
    projection = read(J / "mb4-090-projection.json")
    graphs = read(J / "v3-snapshot.json")["rows"]
    for source in graphs:
        message, box = source["message"], source["outbox"]
        for table, facts in source.items():
            if table != "syntheticEvidence":
                for row in facts if isinstance(facts, list) else [facts]:
                    one(rows[table], **row)
        case, = [c for c in projection["cases"] if c["source"]["message"]["id"] == message["id"]]
        proof = case["projection"]
        original = json.dumps(source, separators=(",", ":"), ensure_ascii=False).encode()
        require(proof["sourceSha256"] == hashlib.sha256(original).hexdigest()
                and proof["currentAttemptId"] == box["provider_key"] and case["state"] == box["state"]
                and proof["sourceCommand"]["response"] == source["command"]["response"], "J projection")
        # A native row with the same external message number does not prove a dispatch.
        native = ledgers["telegram"][message["account_id"]]["sends"]
        require(not any(item[0] == box["provider_key"] for item in native)
                and source["syntheticEvidence"]["verifiedDispatch"] is None, "J dispatch reassessment")
    return {"messaging.messages": len(graphs), "messaging.dialog_commands": len(rows["command"]),
            "messaging.send_attempts": len(rows["send_attempt"]), "messaging.outgoing_outbox": len(rows["outbox"])}
