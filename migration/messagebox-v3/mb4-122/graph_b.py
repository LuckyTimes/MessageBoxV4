"""Offline projections for the sealed MB4-090 0107 catalogue. No runtime authority."""
from uuid import NAMESPACE_URL, uuid5

from snapshot_b import MANIFEST, PHYSICAL, expect, read, require


def stable(kind, *keys):
    return str(uuid5(NAMESPACE_URL, "/".join((MANIFEST, kind, *keys))))


def one(rows, **keys):
    row, = [r for r in rows if all(r[k] == v for k, v in keys.items())]
    return row


def fields(row, names):
    return {name: row[name] for name in names.split()}


def identity(r, meta):
    p1, p2 = {}, {}
    owners = meta["owners"]
    require(len(owners) == len(r["company"]) == len({o["tenantId"] for o in owners}) == 2,
            "ambiguous tenant mapping")
    for company in r["company"]:
        tenant = company["id"]
        owner = one(owners, tenantId=tenant, companyId=tenant)
        user = one(r["app_user"], company_id=tenant, id=owner["principalId"])
        require(user["enabled"] and user["role"] == "admin" and user["password_hash"]
                and owner["authority"] and owner["grant"] == "active" and owner["role"] == "tenant_admin"
                and owner["ownerSelectionKind"] == "existing-local-admin", "owner intent")
        p1.setdefault("workspaces.workspaces", []).append(dict(id=tenant, state="suspended",
            provisioning_operation_id=owner["intent"], display_name=company["name"], lifecycle_revision=1))
        p2.setdefault("access.authority_revisions", []).append(dict(id=stable("revision", tenant),
            tenant_id=tenant, access_revision=company["access_revision"]))
    emails = set()
    for u in r["app_user"]:
        uid, t, version = u["id"], u["company_id"], u["config_version"]
        owner = one(owners, tenantId=t)
        email = u["email"].lower()
        require((t, email) not in emails, "tenant email collision")
        emails.add((t, email))
        role = "tenant_admin" if u["role"] == "admin" else u["role"]
        p2.setdefault("identity.users", []).append(dict(id=uid, tenant_id=t, enabled=u["enabled"],
                                                       email=email, name=u["display_name"]))
        p2.setdefault("identity.memberships", []).append(dict(id=stable("membership", t, uid),
            user_id=uid, tenant_id=t, role=role, enabled=u["enabled"], config_version=version,
            membership_revision=1, auth_revision=1, has_owner_grant=uid == owner["principalId"]))
        p2.setdefault("identity.password_credentials", []).append(dict(id=stable("password", t, uid),
            tenant_id=t, user_id=uid, encoded_hash=u["password_hash"], credential_revision=1))
        p2.setdefault("access.user_send_policies", []).append(dict(id=stable("policy", t, uid),
            tenant_id=t, user_id=uid, config_version=version, mode=u["send_access_mode"]))
    p2["access.groups"] = [dict(id=g["id"], tenant_id=g["company_id"], name=g["display_name"],
                                config_version=g["version"]) for g in r["work_group"]]
    return p1, p2


def accounts(r, meta):
    connections, assignments = [], []
    for a in r["account"]:
        t, key = a["company_id"], a["id"]
        proof = one(meta["accounts"], id=key, tenantId=t, provider=a["messenger"])
        require(proof["stopped"] and a["state"] == "stopped" and not a["connector_stop_pending"]
                and a["accept_messages_after_basis"] == "connector_first_connected"
                and proof["firstConnectedAt"] == a["accept_messages_after"], "account boundary")
        connections.append(dict(id=key, tenant_id=t, provider=a["messenger"], name=a["display_name"],
            enabled=a["enabled"], archived=a["deleted_at"] is not None, config_version=a["config_version"],
            resource_revision=1, account_generation=1, native_connected=False,
            accept_messages_after=a["accept_messages_after"]))
        assignments.append(dict(id=stable("assignment", t, key), tenant_id=t,
                                account_id=key, config_version=a["config_version"]))
    return {"connections.accounts": connections, "access.account_assignment_states": assignments}


def routes(r):
    p3 = {}
    references = {"user_id": "app_user", "group_id": "work_group", "account_id": "account"}
    for kind in ("account_group", "user_group", "user_send_account"):
        links = []
        for source in r[kind]:
            t = source["company_id"]
            ids = {k: v for k, v in source.items() if k != "company_id"}
            for key, value in ids.items():
                one(r[references[key]], company_id=t, id=value)
            links.append(dict(id=stable(kind, t, *sorted(ids.values())), tenant_id=t, **ids))
        p3["access." + kind + "s"] = links
    subjects = []
    for s in r["subject"]:
        if s["current_group_id"]:
            one(r["work_group"], company_id=s["company_id"], id=s["current_group_id"])
        subjects.append(dict(tenant_id=s["company_id"], **{k: v for k, v in s.items() if k != "company_id"}))
    p3["messaging.subjects"] = subjects
    p3["messaging.contacts"] = [dict(tenant_id=one(r["subject"], id=c["id"])["company_id"], **c)
                                for c in r["contact"]]
    conversations = []
    for c in r["conversation"]:
        t = c["company_id"]
        one(r["subject"], company_id=t, id=c["subject_id"])
        one(r["account"], company_id=t, id=c["account_id"])
        conversations.append(dict(tenant_id=t, **fields(c, "id subject_id account_id external_id identity kind")))
    p3["messaging.conversations"] = conversations
    return p3


def history(r):
    sessions, replies = [], []
    for s in r["responsibility"]:
        t = one(r["subject"], id=s["subject_id"])["company_id"]
        one(r["work_group"], company_id=t, id=s["group_id"])
        for user in (s["owner_id"], s["started_by"], s["ended_by"]):
            if user:
                one(r["app_user"], company_id=t, id=user)
        sessions.append(dict(tenant_id=t, owner_user_id=s["owner_id"], started_by_user_id=s["started_by"],
            ended_by_user_id=s["ended_by"], **fields(s, "id subject_id group_id started_at ended_at close_reason")))
    for link in r["subject_reply_account"]:
        t = link["company_id"]
        s = one(r["subject"], id=link["subject_id"], company_id=t)
        one(r["conversation"], id=link["conversation_id"], subject_id=s["id"], company_id=t,
            account_id=link["account_id"])
        change = one(r["group_transfer"], subject_id=s["id"], assignment_version=s["assignment_version"],
                     to_group_id=s["current_group_id"])
        one(r["app_user"], company_id=t, id=change["actor_id"])
        one(r["work_group"], company_id=t, id=change["from_group_id"])
        one(r["session_event_suppression"], subject_id=s["id"], kind="started",
            session_id=one(r["responsibility"], subject_id=s["id"])["id"])
        replies.append(dict(tenant_id=t, assignment_version=s["assignment_version"],
                            **fields(link, "subject_id conversation_id account_id")))
    return {"messaging.responsibilities": sessions, "messaging.transfer_reply_accounts": replies}


def history_messages(r):
    result = []
    for m in r["message"]:
        if m["direction"] == "outbound":
            continue  # Imported with the original J command and attempt graph.
        t, subject = m["company_id"], m["subject_id"]
        one(r["conversation"], company_id=t, subject_id=subject, account_id=m["account_id"],
            id=m["conversation_id"])
        if m["history_group_id"]:
            one(r["work_group"], id=m["history_group_id"], company_id=t)
        require(m["source"] == "history" and m["author"]["id"] == subject, "history attribution")
        a = one(r["attachment"], company_id=t, subject_id=subject, message_id=m["id"])
        gen = one(r["subject"], company_id=t, id=subject)["dialog_generation"]
        proof = dict(attachmentIds=[a["id"]], subjectId=subject, dialogGeneration=gen)
        result.append(dict(tenant_id=t, attachment_ids=proof["attachmentIds"], attachment_binding_proof=proof,
                           **{key: v for key, v in m.items() if key != "company_id"}))
    return result


def media_descriptors(r):
    files = read(PHYSICAL / "files.json")
    result = []
    for a in r["attachment"]:
        t, sid = a["company_id"], a["subject_id"]
        f = files[a["path"]]
        one(r["subject"], id=sid, company_id=t)
        actual = expect(PHYSICAL / a["path"], f["sha256"]).stat().st_size
        require(f["tenant"] == t and actual == f["size"], "file owner or inventory")
        if not a["message_id"]:
            # The declared final length is not the number of bytes already transferred.
            require(a["status"] == "transferring" and a["media_state"] == "pending"
                    and a["retry_at"] and "/.pending/" in a["path"] and not a["uploader_id"]
                    and 0 <= actual < int(a["size"]), "unbound attachment")
            continue
        require(actual == int(a["size"]) > 0 and "/.pending/" not in a["path"], "completed size")
        m = one(r["message"], id=a["message_id"], company_id=t, subject_id=sid)
        floor = one(r["account"], company_id=t, id=m["account_id"])["accept_messages_after"]
        gen = one(r["subject"], id=sid, company_id=t)["dialog_generation"]
        require(a["status"] == a["media_state"] == "available" and a["kind"] == "document"
                and a["mime_type"] == "text/plain" and m["occurred_at"] >= floor, "descriptor eligibility")
        result.append(dict(id=a["id"], tenant_id=t, subject_id=sid, message_id=m["id"],
            conversation_id=m["conversation_id"], account_id=m["account_id"], dialog_generation=gen,
            history_subject_id=sid, history_generation=gen, kind=a["kind"], availability_state="available",
            job_id=stable("job", t, a["id"]), is_protected=False, is_view_once=False, is_control=False,
            is_tombstone=False, source_at=m["occurred_at"], cutoff_at=floor, stored_bytes=f["size"],
            stored_sha256=f["sha256"], storage_key="descriptor:" + a["id"] + ":" + f["sha256"],
            source_path=a["path"]))
    return result


def calls(r, meta):
    histories, revisions = [], []
    for call in r["call_history"]:
        t, aid = call["company_id"], call["account_id"]
        a = one(meta["accounts"], id=aid, tenantId=t, nativeGeneration=call["generation"])
        route = one(r["conversation"], company_id=t, account_id=aid, id=call["conversation_id"],
                    subject_id=call["subject_id"])
        one(r["responsibility"], id=call["session_id"], subject_id=call["subject_id"],
            group_id=call["history_group_id"])
        if a["provider"] != "telegram":
            continue
        common = fields(call, "id account_id conversation_id subject_id session_id history_group_id created_at")
        histories.append(dict(tenant_id=t, native_generation=call["generation"],
                              call_id=call["provider_call_id"], **common))
        facts = fields(call, "generation revision direction created_at started_at active_at ended_at "
                             "duration_ms outcome evidence")
        facts.update(call_id=call["provider_call_id"], state=call["lifecycle_state"],
                     external_conversation_id=route["external_id"])
        revisions.append(dict(id=stable("revision", t, call["id"], str(call["revision"])),
            tenant_id=t, history_id=call["id"], revision=call["revision"], snapshot=facts,
            start_stamp=call["started_published_at"], end_stamp=call["published_at"]))
    return {"messaging.call_histories": histories, "messaging.call_history_revisions": revisions}


def reads(r):
    local, remote = [], []
    for row in r["message_read"]:
        m = one(r["message"], id=row["message_id"], session_id=row["session_id"])
        t = m["company_id"]
        one(r["app_user"], id=row["reader_id"], company_id=t)
        one(r["responsibility"], id=row["session_id"], subject_id=m["subject_id"])
        local.append(dict(id=stable("read", t, row["session_id"], row["reader_id"], m["id"]),
                          tenant_id=t, **row))
    for row in r["provider_read_watermark"]:
        account, peer = row["account_id"], row["external_conversation_id"]
        t = one(r["account"], id=account, messenger="telegram")["company_id"]
        c = one(r["conversation"], account_id=account, company_id=t, external_id=peer, kind="direct")
        one(r["message"], conversation_id=c["id"], external_id=row["max_message_id"])
        # Legacy observation, never increment a V4 epoch or invent a native identity.
        remote.append(dict(id=stable("watermark", t, account, peer), tenant_id=t, **row))
    return {"messaging.message_reads": local, "messaging.provider_read_watermarks": remote}


def stories(r):
    s, = r["contact_story"]
    media = one(r["story_media"], story_id=s["id"])
    cleanup = one(r["story_media_gc"], path=media["path"])
    one(r["account"], id=s["account_id"], company_id=s["company_id"], messenger="whatsapp")
    aliases = s["author_ids"]
    require(s["revoked"] and isinstance(aliases, list) and 1 <= len(aliases) <= 16
            and all(isinstance(v, str) and v.strip() for v in aliases)
            and len(set(aliases)) == len(aliases) and s["author_id"] in aliases, "terminal story")
    file = read(PHYSICAL / "files.json")[media["path"]]
    require(file["tenant"] == s["company_id"] and file["size"] == int(media["size"])
            and expect(PHYSICAL / media["path"], file["sha256"]).stat().st_size == file["size"],
            "story media or GC scope")
    facts = fields(s, "external_id author_id author_ids kind text revoked created_at published_at expires_at")
    facts.update(author_ids_valid=True, state_at_cutoff="revoked",
                 media={k: v for k, v in media.items() if k != "story_id"})
    scope = dict(story_id=s["id"], tenant_id=s["company_id"], account_id=s["account_id"])
    return {"media.story_import_receipts": [dict(**scope, source_facts=facts, media_path=media["path"],
                                                media_attempted_at=media["attempted_at"])],
            "media.story_cleanup_jobs": [dict(**scope, state="pending", **cleanup)]}


def base_plan(r, meta):
    p1, p2 = identity(r, meta)
    p2.update(accounts(r, meta))
    media = media_descriptors(r)
    p4 = history(r)
    p4["messaging.messages"] = history_messages(r)
    p5 = {**calls(r, meta), **reads(r), **stories(r)}
    p5["media.attachments"] = [{k: v for k, v in a.items() if k != "source_path"} for a in media]
    return [p1, p2, routes(r), p4, p5], media


def projections(r, meta, j):
    phases, media = base_plan(r, meta)
    p4 = phases[3]
    for stored in j["messaging.messages"]:
        original = one(r["message"], company_id=stored["tenant_id"], id=stored["id"], direction="outbound")
        # J validates the actor but its owner DTO projects only kind and user_id.
        # Retain the original private display name without deriving it from the current user.
        author = original["author"]
        require(stored["author"] == fields(author, "kind user_id") or stored["author"] == author,
                "J author drift")
        require(all(stored[k] == original[k] for k in ("source", "direction", "content", "error",
                "external_id", "sender", "text", "history_group_id", "status")), "J message drift")
        p4["messaging.messages"].append(dict(stored, author=author))
    p4["messaging.dialog_commands"] = j["messaging.dialog_commands"]
    phases.append({k: j[k] for k in ("messaging.send_attempts", "messaging.outgoing_outbox")})
    return phases, media
