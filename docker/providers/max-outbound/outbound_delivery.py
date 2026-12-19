"""Private MAX dispatch and recovery on the native account's SQLite ledger."""
import hashlib
import json
import re
import uuid


HEX = re.compile(r"[a-f0-9]{64}")
EPOCH = re.compile(r"[a-f0-9]{32}")
IDENTITY = re.compile(r"-?[1-9][0-9]{0,21}|0")
ORIGIN_FIELDS = {
    "tenantId", "accountId", "nativeAccountId", "nativeIdentityFingerprint",
    "accountGeneration", "conversationId", "messageId", "attemptId", "providerKey",
    "payloadFingerprint", "nativeTargetFingerprint", "nativeTarget",
}


def is_uuid(value):
    try:
        return isinstance(value, str) and str(uuid.UUID(value)) == value
    except ValueError:
        return False


def is_match(pattern, value):
    return isinstance(value, str) and pattern.fullmatch(value) is not None


def stable(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


class OutboundDelivery:
    def __init__(self, adapter, failure):
        self.adapter = adapter
        self.db = adapter.store.db
        self.account = adapter.account
        self.failure = failure

    @staticmethod
    def migrate(db):
        db.executescript("""
        CREATE TABLE IF NOT EXISTS outbound_dispatches(
            account TEXT NOT NULL, key TEXT NOT NULL, origin TEXT NOT NULL,
            target TEXT NOT NULL, epoch TEXT NOT NULL, admission TEXT NOT NULL,
            PRIMARY KEY(account,key));
        CREATE TABLE IF NOT EXISTS outbound_acceptance(
            account TEXT NOT NULL, key TEXT NOT NULL, source TEXT NOT NULL,
            message TEXT NOT NULL, PRIMARY KEY(account,key,source,message));
        CREATE TABLE IF NOT EXISTS outbound_no_initiation(
            account TEXT NOT NULL, key TEXT NOT NULL, admission TEXT NOT NULL,
            request_hash TEXT NOT NULL, response TEXT NOT NULL,
            PRIMARY KEY(account,key,admission));
        """)

    async def handle(self, route, method, data):
        if route == "ready" and method == "GET":
            stamp, *_ = self.adapter.resolve_session()
            return {"runtimeEpoch": stamp, "nativeAccountId": self.account}
        if route == "target" and method == "POST":
            if not isinstance(data, dict) or set(data) != {"chat"} or not is_match(IDENTITY, data["chat"]):
                raise self.failure("invalid_send")
            stamp, client, own = self.live_session()
            return {**self.target(client, data["chat"], own), "runtimeEpoch": stamp, "nativeAccountId": self.account}
        if route == "send-once" and method == "POST":
            payload = self.prepare(data)
            return await self.adapter.send(payload, self)
        if route.startswith("by-key/") and method == "GET":
            return self.read(route[7:])
        raise self.failure("not_found", 404)

    def prepare(self, data):
        if not isinstance(data, dict) or set(data) != {"origin", "expectedRuntimeEpoch", "dispatchAdmissionId", "payload"}:
            raise self.failure("invalid_send")
        origin, payload = data["origin"], data["payload"]
        stamp, admission = data["expectedRuntimeEpoch"], data["dispatchAdmissionId"]
        if not self.valid_origin(origin) or not is_match(EPOCH, stamp) or not is_uuid(admission):
            raise self.failure("invalid_send")
        self.origin, self.epoch, self.admission = origin, stamp, admission
        self.key = origin["providerKey"]
        self.chat = origin["nativeTarget"]["externalConversationId"]
        if not isinstance(payload, dict) or payload.get("idempotency_key") != self.key or payload.get("external_conversation_id") != self.chat:
            raise self.failure("invalid_send")
        self.request_hash = hashlib.sha256(stable(data).encode()).hexdigest()
        return payload

    def valid_origin(self, origin):
        if not isinstance(origin, dict) or set(origin) != ORIGIN_FIELDS or origin["nativeAccountId"] != self.account:
            return False
        if not all(is_uuid(origin[key]) for key in ("tenantId", "accountId", "conversationId", "messageId", "attemptId", "providerKey")):
            return False
        if type(origin["accountGeneration"]) is not int or origin["accountGeneration"] < 0:
            return False
        if not all(is_match(HEX, origin[key]) for key in ("payloadFingerprint", "nativeIdentityFingerprint", "nativeTargetFingerprint")):
            return False
        target = origin["nativeTarget"]
        if not isinstance(target, dict) or set(target) != {"externalConversationId", "externalPeerId", "chatKind"}:
            return False
        if target["chatKind"] != "direct" or not all(is_match(IDENTITY, target[key]) for key in ("externalConversationId", "externalPeerId")):
            return False
        proof = [
            "messagebox-native-target-v1", origin["tenantId"], origin["accountId"], "max",
            origin["nativeIdentityFingerprint"], origin["accountGeneration"], origin["conversationId"],
            target["externalConversationId"], target["externalPeerId"], "direct",
        ]
        return hashlib.sha256(stable(proof).encode()).hexdigest() == origin["nativeTargetFingerprint"]

    def target(self, client, chat, own):
        cached = self.adapter.cached_conversation(chat)
        kind = getattr(cached, "type", None)
        chats = [{"id": chat, "type": "DIALOG"}] if client is self.adapter.client and getattr(kind, "value", kind) == "DIALOG" else []
        return {"ownUserId": str(own), "chats": chats}

    def live_session(self):
        adapter = self.adapter
        client, session = adapter.client, adapter.avatar_session
        owner = self.db.execute("SELECT stopped FROM accounts WHERE id=?", (self.account,)).fetchone()
        if (not client or not client.is_connected or adapter.auth["state"] != "connected"
                or not client.me or not session or session[0] is not client or owner != (0,)):
            raise self.failure("stale_dispatch", 409)
        own = client.me.contact.id
        if type(own) is not int or not 0 < own < 2**63:
            raise self.failure("stale_dispatch", 409)
        return session[1], client, own

    def require_current(self):
        stamp, client, own = self.live_session()
        if stamp != self.epoch:
            raise self.failure("stale_dispatch", 409)
        target = self.target(client, self.chat, own)
        peer = int(self.chat) ^ own
        if not target["chats"] or not 0 < peer < 2**63 or peer == own:
            raise self.failure("stale_dispatch", 409)
        if str(peer) != self.origin["nativeTarget"]["externalPeerId"]:
            raise self.failure("stale_dispatch", 409)
        self.observed_target = target
        return client

    def previous_negative(self):
        entry = self.db.execute(
            "SELECT request_hash,response FROM outbound_no_initiation WHERE account=? AND key=? AND admission=?",
            (self.account, self.key, self.admission),
        ).fetchone()
        if entry is None:
            return None
        if entry[0] != self.request_hash:
            raise self.failure("idempotency_conflict", 409)
        return json.loads(entry[1])

    def record_negative(self, reason):
        response = dict(origin=self.origin, runtimeEpoch=self.epoch, dispatchAdmissionId=self.admission, reason=reason)
        with self.db:
            self.db.execute("INSERT INTO outbound_no_initiation VALUES(?,?,?,?,?)",
                            (self.account, self.key, self.admission, self.request_hash, stable(response)))
        return response

    def reserve(self, cid):
        if type(cid) is not int or cid <= 0:
            raise self.failure("invalid_send")
        self.db.execute("INSERT INTO outbound_dispatches VALUES(?,?,?,?,?,?)",
                        (self.account, self.key, stable(self.origin), stable(self.observed_target), self.epoch, self.admission))

    def observe_response(self, message, cid):
        chat, confirmed_cid = getattr(message, "chat_id", None), getattr(message, "cid", None)
        if (not is_match(IDENTITY, str(message.id)) or message.id == 0
                or (chat is not None and str(chat) != self.chat)
                or (confirmed_cid is not None and confirmed_cid != cid)):
            raise self.failure("send_unconfirmed", 503)
        self.store_evidence(self.db, self.account, self.key, "msg_send", message.id)

    @staticmethod
    def store_evidence(db, account, key, source, message_id):
        with db:
            db.execute("INSERT OR IGNORE INTO outbound_acceptance VALUES(?,?,?,?)",
                       (account, key, source, str(message_id)))

    @classmethod
    def observe_echo(cls, adapter, key, message, chat):
        db = adapter.store.db
        row = db.execute(
            "SELECT a.chat,a.cid,d.target FROM outbound_dispatches d JOIN send_attempts a "
            "ON a.account=d.account AND a.key=d.key WHERE d.account=? AND d.key=?",
            (adapter.account, key),
        ).fetchone()
        if row is None:
            return True  # Legacy public sends retain their existing correlation rules.
        saved_chat, cid, target = row
        if (saved_chat != chat or getattr(message, "cid", None) != cid
                or str(message.sender) != json.loads(target)["ownUserId"]
                or not is_match(IDENTITY, str(message.id)) or message.id == 0):
            return False
        cls.store_evidence(db, adapter.account, key, "own_echo", message.id)
        return True

    def read(self, key):
        if not is_uuid(key):
            raise self.failure("not_found", 404)
        row = self.db.execute(
            "SELECT d.origin,d.target,d.epoch,d.admission,a.cid FROM outbound_dispatches d "
            "JOIN send_attempts a ON a.account=d.account AND a.key=d.key "
            "WHERE d.account=? AND d.key=?",
            (self.account, key),
        ).fetchone()
        if row is None:
            raise self.failure("not_found", 404)
        origin, target, epoch, admission, cid = row
        origin, target = json.loads(origin), json.loads(target)
        native = origin["nativeTarget"]
        keys = [key for (key,) in self.db.execute(
            "SELECT key FROM send_attempts WHERE account=? AND cid=? ORDER BY key LIMIT 2", (self.account, cid)
        )]
        common = dict(cid=str(cid), chatId=native["externalConversationId"],
                      peerId=native["externalPeerId"], nativeAccountId=self.account)
        evidence = []
        for source, msg in self.db.execute(
            "SELECT source,message FROM outbound_acceptance WHERE account=? AND key=? ORDER BY source,message LIMIT 3",
            (self.account, key),
        ):
            item = dict(common, source=source, externalMessageId=msg)
            if source == "own_echo":
                item["senderId"] = target["ownUserId"]
            evidence.append(item)
        return dict(origin=origin, target=target, cid=str(cid), keysForCid=keys,
                    evidence=evidence, dispatchAdmissionId=admission, runtimeEpoch=epoch)

