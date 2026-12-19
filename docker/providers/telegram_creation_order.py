"""Private creation-order observations for the pinned Telegram worker and Telethon session."""
import asyncio
import hashlib
import json
import os
import re
from contextvars import ContextVar
from pathlib import Path
from uuid import UUID, uuid4

from aiohttp import web
from telethon import errors, events, functions, types
from telethon.extensions import BinaryReader
from telethon._updates.messagebox import ENTRY_ACCOUNT, PtsInfo

import worker

PROFILE = "v3:c5148946340d06c9549ea3a539daab723c88fad5:telegram"
UNKNOWN = {"status": "unknown"}
INT32 = 2**31 - 1
INCOMING = ContextVar("telegram_creation", default=None)


def uuid_text(value):
    return isinstance(value, str) and str(UUID(value)) == value


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def interval(raw):
    info = PtsInfo.from_update(raw)
    if (info and info.entry is ENTRY_ACCOUNT and type(info.pts_count) is int
            and type(info.pts) is int and 0 < info.pts_count <= info.pts <= INT32):
        return info.pts - info.pts_count, info.pts
    return None


def direct_creation(raw):
    if (type(raw) is not types.UpdateNewMessage or not isinstance(raw.message, types.Message)
            or raw.message.out or not isinstance(raw.message.peer_id, types.PeerUser)):
        return None
    peer, message_id = raw.message.peer_id.user_id, raw.message.id
    span = interval(raw)
    if (not span or type(peer) is not int or not 0 < peer < 2**63
            or type(message_id) is not int or not 0 < message_id <= INT32):
        return None
    return str(peer), f"{peer}:{message_id}", span


def valid_binding(binding):
    if not isinstance(binding, dict) or set(binding) != {"origin", "route", "sourceId", "runtimeEpoch", "workspaceRevision"}:
        return False
    origin, route = binding["origin"], binding["route"]
    if (not isinstance(origin, dict) or set(origin) != {
            "tenantId", "accountId", "provider", "connectorId", "companyId", "nativeAccountId", "profile",
            "nativeIdentityFingerprint", "accountGeneration", "configVersion", "resourceRevision", "effectiveCutoff"}
            or not isinstance(route, dict) or set(route) != {
                "tenantId", "accountId", "subjectId", "conversationId", "boundaryId", "peerId", "dialogGeneration"}):
        return False
    counters = (binding["workspaceRevision"], origin["accountGeneration"], origin["configVersion"], origin["resourceRevision"])
    names = (binding["sourceId"], binding["runtimeEpoch"], origin["connectorId"], origin["effectiveCutoff"])
    return (all(isinstance(n, str) and n for n in names)
            and all(type(n) is int and 0 <= n < 2**53 for n in counters)
            and origin["resourceRevision"] > 0 and isinstance(origin["nativeIdentityFingerprint"], str)
            and re.fullmatch(r"[a-f0-9]{64}", origin["nativeIdentityFingerprint"]) is not None)


class OrderAdapter(worker.Adapter):
    def configure_calls(self, store, company):
        super().configure_calls(store, company)
        self.store, self.company = store, company
        self.emit = self.emit_observed
        self.stamp = self.stream = self.observed_client = None
        store.db.executescript("""
            CREATE TABLE IF NOT EXISTS creation_cuts (
                route TEXT PRIMARY KEY, generation INTEGER NOT NULL, binding TEXT NOT NULL,
                stream TEXT NOT NULL, id TEXT NOT NULL, pts INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS creation_spans (
                stream TEXT NOT NULL, lo INTEGER NOT NULL, hi INTEGER NOT NULL, PRIMARY KEY(stream,lo));
            CREATE TABLE IF NOT EXISTS creation_events (
                event_id TEXT PRIMARY KEY, event_row INTEGER NOT NULL UNIQUE,
                stream TEXT NOT NULL, original_update BLOB NOT NULL);
        """)

    def current_stream(self, client):
        if client is None or client is not self.client or not self.call_authorized():
            return None
        me = client._mb_entity_cache.self_id
        key = client.session.auth_key
        if not me or not key or client._sender._reconnecting or self.flow["state"] != "connected":
            return None
        # The pinned MTProto sender resets its session ID on automatic reconnect.
        stamp = (client, me, key.key_id, client._sender._state.id)
        if stamp != self.stamp:
            self.stamp, self.stream = stamp, str(uuid4())
        return self.stream

    async def resolve_current(self, data, account):
        kind = data.get("address_kind")
        if kind not in ("phone", "username"):
            raise worker.Fault("unsupported_capability", 422)
        epoch = self.current_stream(self.client)
        common = {"native_account_id": account, "address_kind": kind}
        if data.get("operation") == "observe" and set(data) == {"operation", "address_kind"}:
            if not epoch:
                raise worker.Fault("provider_unavailable", 503)
            return dict(common, status="ready", runtime_epoch=epoch)

        if data.get("operation") != "lookup" or set(data) != {
            "operation", "address_kind", "address", "runtime_epoch"
        }:
            raise worker.Fault("invalid_address")
        address = data["address"]
        expected = data["runtime_epoch"]
        if not isinstance(expected, str) or not re.fullmatch(r"[a-f0-9-]{36}", expected):
            raise worker.Fault("invalid_address")
        pattern = r"\+[1-9][0-9]{6,14}" if kind == "phone" else r"@?[A-Za-z][A-Za-z0-9_]{3,31}"
        if not isinstance(address, str) or not re.fullmatch(pattern, address):
            raise worker.Fault("invalid_address")

        reply = dict(common, address=address, runtime_epoch=expected)
        client = self.client
        if epoch != expected or client is None:
            return dict(reply, status="stale")
        if kind == "phone":
            query = functions.contacts.ResolvePhoneRequest(address)
            missing = errors.PhoneNotOccupiedError
        else:
            query = functions.contacts.ResolveUsernameRequest(address.removeprefix("@"))
            missing = errors.UsernameNotOccupiedError
        try:
            async with asyncio.timeout(1.6):
                result = await client(query)
        except missing:
            if self.current_stream(client) != epoch:
                return dict(reply, status="stale")
            return dict(reply, status="not_found")
        except Exception:
            raise worker.Fault("provider_unavailable", 503) from None

        if self.current_stream(client) != epoch:
            return dict(reply, status="stale")
        if isinstance(result.peer, (types.PeerChat, types.PeerChannel)):
            return dict(reply, status="not_found")
        if not isinstance(result.peer, types.PeerUser):
            raise worker.Fault("provider_unavailable", 503)
        peer = result.peer.user_id
        if type(peer) is not int or not 0 < peer < 2**63:
            raise worker.Fault("provider_unavailable", 503)
        users = [user for user in result.users if isinstance(user, types.User) and user.id == peer]
        if len(users) != 1 or users[0].min:
            raise worker.Fault("provider_unavailable", 503)
        if users[0].deleted or users[0].is_self or peer == client._mb_entity_cache.self_id:
            return dict(reply, status="not_found")
        return dict(reply, status="found", identity={"peer_id": str(peer)})

    def ready_stream(self, client):
        stream = self.current_stream(client)
        if stream:
            box = self.client._message_box
            if ENTRY_ACCOUNT not in box.getting_diff_for and ENTRY_ACCOUNT not in box.possible_gaps:
                return stream
        return None

    async def connect(self):
        await super().connect()
        client = self.client
        if client is not None and client is not self.observed_client:
            async def observe(raw):
                span = interval(raw)
                stream = self.ready_stream(client)
                if span and stream:
                    with self.store.db:
                        self.include_span(stream, *span)
            client.add_event_handler(observe, events.Raw())
            self.observed_client = client

    def include_span(self, stream, lo, hi):
        db = self.store.db
        overlaps = db.execute(
            "SELECT lo,hi FROM creation_spans WHERE stream=? AND lo<=? AND hi>=? ORDER BY lo",
            (stream, hi, lo)).fetchall()
        if overlaps:
            if len(overlaps) == 1 and overlaps[0][0] <= lo and hi <= overlaps[0][1]:
                return
            db.execute("DELETE FROM creation_spans WHERE stream=? AND lo<=? AND hi>=?", (stream, hi, lo))
            lo, hi = min(lo, overlaps[0][0]), max(hi, overlaps[-1][1])
        db.execute("INSERT INTO creation_spans VALUES(?,?,?)", (stream, lo, hi))

    async def incoming(self, event):
        raw = event.original_update
        stream = self.ready_stream(event.client)
        observed = None
        creation = direct_creation(raw)
        if stream and creation and raw.message is event.message:
            peer, native_id, span = creation
            observed = (stream, peer, native_id, bytes(raw), span)
        token = INCOMING.set(observed)
        try:
            await super().incoming(event)
        finally:
            INCOMING.reset(token)

    def emit_observed(self, kind, payload):
        item = INCOMING.get()
        if (not item or kind != "message" or self.ready_stream(self.client) != item[0]
                or payload.get("conversation_kind") != "direct" or payload.get("direction") != "inbound"
                or payload.get("external_conversation_id") != item[1] or payload.get("external_message_id") != item[2]):
            return self.store.emit(kind, payload)
        stream, _, _, raw, span = item
        db = self.store.db
        with db:
            before = db.total_changes
            self.store.enqueue_uncommitted(kind, payload)
            if db.total_changes != before:
                # The canonical enqueue's final INSERT is this event, on this connection.
                db.execute("""INSERT INTO creation_events
                    SELECT json_extract(body,'$.event_id'),id,?,? FROM events WHERE id=last_insert_rowid()""",
                           (stream, raw))
            self.include_span(stream, *span)

    def route(self, binding):
        if not valid_binding(binding):
            raise worker.Fault("invalid_creation_route")
        origin, route = binding["origin"], binding["route"]
        if (origin["provider"] != "telegram" or origin["profile"] != PROFILE
                or origin["companyId"] != self.company or origin["nativeAccountId"] != self.store.account
                or origin["tenantId"] != route["tenantId"] or origin["accountId"] != route["accountId"]
                or not all(uuid_text(route[k]) for k in ("tenantId", "accountId", "subjectId", "conversationId", "boundaryId"))
                or not re.fullmatch(r"[1-9][0-9]{0,18}", route["peerId"]) or int(route["peerId"]) >= 2**63
                or type(route["dialogGeneration"]) is not int or not 1 <= route["dialogGeneration"] < 2**53):
            raise worker.Fault("invalid_creation_route")
        return canonical([route[k] for k in ("tenantId", "accountId", "subjectId", "conversationId")])

    def existing_cut(self, route):
        return self.store.db.execute(
            "SELECT generation,binding,stream,id,pts FROM creation_cuts WHERE route=?", (route,)).fetchone()

    @staticmethod
    def matching_cut(row, binding, stream):
        if row and row[1] == canonical(binding) and row[2] == stream:
            return {"id": row[3], "stream": stream, "pts": row[4]}
        return None

    async def boundary(self, binding):
        route = self.route(binding)
        generation = binding["route"]["dialogGeneration"]
        stream = self.ready_stream(self.client)
        if not stream:
            return UNKNOWN
        row = self.existing_cut(route)
        if not row or row[0] < generation:
            state = await self.client(functions.updates.GetStateRequest())
            if (self.ready_stream(self.client) != stream or type(state) is not types.updates.State
                    or type(state.pts) is not int or not 0 <= state.pts <= INT32):
                return UNKNOWN
            # A concurrent retry/older generation cannot replace the first committed cut.
            with self.store.db:
                self.store.db.execute("""INSERT INTO creation_cuts VALUES(?,?,?,?,?,?)
                    ON CONFLICT(route) DO UPDATE SET generation=excluded.generation, binding=excluded.binding,
                    stream=excluded.stream,id=excluded.id,pts=excluded.pts WHERE excluded.generation>generation""",
                    (route, generation, canonical(binding), stream, str(uuid4()), state.pts))
            row = self.existing_cut(route)
        cut = self.matching_cut(row, binding, stream)
        return {"status": "captured", "binding": binding, "cut": cut} if cut else UNKNOWN

    def verify(self, binding, data):
        route = self.route(binding)
        stream = self.ready_stream(self.client)
        cut = self.matching_cut(self.existing_cut(route), binding, stream)
        if not cut or cut != data["cut"]:
            return UNKNOWN
        row = self.store.db.execute("""
            SELECT e.body, c.original_update FROM creation_events c JOIN events e ON e.id=c.event_row
            JOIN checkpoints p ON p.token=? AND e.id>p.start AND e.id<=p.position
            WHERE c.event_id=? AND c.stream=? AND e.id>?""",
            (data["cursor"], data["eventId"], stream, int(self.store.meta("ack_position_v2", 0)))).fetchone()
        if row is None:
            return UNKNOWN
        with BinaryReader(row[1]) as reader:
            raw = reader.tgread_object()
        creation = direct_creation(raw)
        if not creation:
            return UNKNOWN
        peer, native_id, (lo, hi) = creation
        event = json.loads(row[0])
        if (lo < cut["pts"] or peer != binding["route"]["peerId"]
                or event["payload"]["external_message_id"] != native_id):
            return UNKNOWN
        complete = self.store.db.execute(
            "SELECT 1 FROM creation_spans WHERE stream=? AND lo<=? AND hi>=?",
            (stream, cut["pts"], hi)).fetchone()
        if not complete:
            return UNKNOWN
        return {"status": "after", "binding": binding, "cut": cut, "event": event, "cursor": data["cursor"],
                "pts": hi, "ptsCount": hi-lo, "rawSha256": hashlib.sha256(row[1]).hexdigest()}


@web.middleware
async def creation_order(request, handler):
    tail = request.match_info.get("tail")
    if request.method != "POST" or tail not in {"creation-order/boundary", "creation-order/verify"}:
        return await handler(request)
    # worker.guard has already checked the bearer, connector, company and account allowlist.
    runtime = request.app["worker"]
    store = runtime.accounts.get(request.match_info["account_id"])
    if store is None:
        return web.json_response(UNKNOWN)
    try:
        async with asyncio.timeout(2):
            raw = bytearray()
            async for chunk in request.content.iter_chunked(4096):
                raw.extend(chunk)
                if len(raw) > 16384:
                    raise worker.Fault("invalid_creation_request")
            data = json.loads(raw)
            binding = data["binding"]
            result = (await store.adapter.boundary(binding) if tail.endswith("/boundary")
                      else store.adapter.verify(binding, data))
    except (TimeoutError, OSError, errors.RPCError):
        result = UNKNOWN
    return web.json_response(result)


@web.middleware
async def direct_resolve(request, handler):
    if request.method != "POST" or request.match_info.get("tail") != "resolve":
        return await handler(request)
    data = await request.json()
    if not isinstance(data, dict) or "operation" not in data:
        return await handler(request)
    # The outer guard has already verified the registry owner and account allowlist.
    account = request.match_info["account_id"]
    store = request.app["worker"].accounts.get(account)
    if store is None:
        raise worker.Fault("provider_unavailable", 503)
    return web.json_response(await store.adapter.resolve_current(data, account))


def create_app(root, bindings):
    app = worker.create_app(root, bindings, factory=OrderAdapter)
    app.middlewares.extend((creation_order, direct_resolve))
    return app


if __name__ == "__main__":
    web.run_app(create_app(Path(os.environ.get("CONNECTOR_STATE_DIR", "/state")), worker.load_bindings()),
                host="0.0.0.0", port=8080, access_log=None, print=None)
