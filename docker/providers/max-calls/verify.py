"""Offline regression for MAX Prepare through the packaged service's private HTTP route."""
import asyncio
import hashlib
import json
import os
import secrets
import sqlite3
import tempfile
import time
import uuid
from importlib.metadata import version
from pathlib import Path
from types import SimpleNamespace

from aiohttp import ClientSession, UnixConnector, web
from pymax import WebClient
from pymax.api.chats.service import ChatService
from pymax.api.users.service import UserService
from pymax.protocol import Opcode
from pymax.types.domain.login import LoginResponse

from calls_provider import supported
from service import Service

POSITIVE = 389001
PEER = 8921
OWN = POSITIVE ^ PEER
SIGNED = "-9007199254740993054"
MESSAGING_PEER = 9007199254740998


def chat(chat_id, kind="DIALOG"):
    return {"id": chat_id, "type": kind, "status": "ACTIVE", "owner": OWN}


class SyntheticApp:
    """Supply login data and accept only the SDK's cache-eviction control operation."""

    def __init__(self):
        login = LoginResponse.model_validate({"profile": {"contact": {"id": OWN}}})
        self.me = login.profile
        self.chats = login.chats
        self.connection = SimpleNamespace(is_open=True)
        self.api = SimpleNamespace(users=UserService(self), chats=ChatService(self))
        self.opcodes = []

    def sync(self, *rows):
        self.chats = LoginResponse.model_validate({"chats": list(rows)}).chats

    async def invoke(self, opcode, payload, **options):
        self.opcodes.append(opcode)
        assert opcode == Opcode.CHAT_DELETE, "unexpected provider operation"
        return {}

    async def close(self):
        self.connection.is_open = False


class ObservedLock(asyncio.Lock):
    def __init__(self):
        super().__init__()
        self.waiting = asyncio.Event()

    async def acquire(self):
        if self.locked():
            self.waiting.set()
        return await super().acquire()


class PrepareFixture:
    def __init__(self, http, adapter, transport, reader, token, status):
        self.http = http
        self.adapter = adapter
        self.transport = transport
        self.reader = reader
        self.token = token
        self.status = status
        self.base = f"http://localhost/v1/accounts/{adapter.account}/calls"
        self.owner = {
            "company_id": "fixture",
            "operator_id": str(uuid.uuid4()),
            "session_hash": hashlib.sha256(b"synthetic-session").hexdigest(),
        }

    def rows(self):
        return self.reader.execute(
            "SELECT key, call_id, generation, state FROM call_reservations ORDER BY key"
        ).fetchall()

    async def request(self, suffix="", data=None):
        self.status.write_text(json.dumps({
            "ready": True,
            "updated_at": time.time(),
            "network_namespace": os.readlink("/proc/self/ns/net"),
        }))
        async with self.http.request(
            "POST" if data is not None else "GET",
            self.base + suffix,
            json=data,
            headers={"Authorization": "Bearer " + self.token},
        ) as response:
            return response.status, await response.json()

    async def prepare(self, address, key=None):
        return await self.request("/prepare", {
            "external_conversation_id": address,
            "idempotency_key": key or str(uuid.uuid4()),
            "owner": self.owner,
        })

    async def denied(self, address, code="unsupported_call"):
        before = self.rows(), set(self.adapter.calls.calls), list(self.transport.opcodes)
        status, reply = await self.prepare(address)
        assert (status, reply.get("code"), reply.get("retryable")) == (422, code, False), (address, status, reply.get("code"))
        assert "call" not in reply and "media_ticket" not in reply
        assert before == (self.rows(), set(self.adapter.calls.calls), self.transport.opcodes)

    async def accepted(self, address, expected_peer):
        registry = self.adapter.calls
        sdk = self.adapter.client
        assert str(sdk.get_chat_id(OWN, expected_peer)) == address != str(expected_peer)
        self.transport.sync(chat(int(address)))
        key = str(uuid.uuid4())
        before = len(self.rows())
        opcodes = list(self.transport.opcodes)
        status, reply = await self.prepare(address, key)
        assert status == 200 and reply["media_ticket"] and reply["expires_at"]
        dto = reply["call"]
        assert (dto["account_id"], dto["generation"], dto["direction"]) == (self.adapter.account, registry.generation, "outbound")
        assert (dto["state"], dto["external_conversation_id"], dto["media_ready"]) == ("prepared", address, False)
        entry = registry.calls[dto["id"]]
        assert entry.peer_id == expected_peer and entry.provider is None and not entry.start_attempted
        assert (key, dto["id"], registry.generation, "prepared") in self.rows()
        assert len(self.rows()) == before + 1
        status, reply = await self.request("/" + dto["id"] + "/start", {"owner": self.owner})
        assert (status, reply["code"]) == (409, "call_not_ready")
        status, reply = await self.request("/" + dto["id"] + "/hangup", {"owner": self.owner})
        assert status == 200 and reply["call"]["state"] == "ended"
        status, reply = await self.prepare(address, key)
        assert (status, reply["code"]) == (409, "call_conflict")
        assert len(self.rows()) == before + 1 and self.transport.opcodes == opcodes
        print(f"HTTP 200 chat={address} peer={expected_peer}: one committed prepared row, zero dials")

    async def changed_while_waiting(self, rotate):
        registry = self.adapter.calls
        lock = ObservedLock()
        registry.lock = lock
        self.transport.sync(chat(POSITIVE))
        async with lock:
            pending = asyncio.create_task(self.prepare(str(POSITIVE)))
            await asyncio.wait_for(lock.waiting.wait(), 3)
            if rotate:
                await registry.replace_generation()
                registry.enabled = supported(self.adapter.client)
            else:
                await self.transport.api.chats.delete_chat(POSITIVE)
        status, reply = await asyncio.wait_for(pending, 3)
        assert (status, reply["code"]) == (422, "unsupported_call")
        assert not self.rows() and not registry.calls


async def exercise(f):
    sdk = f.adapter.client
    assert version("maxapi-python") == "2.4.1" and version("maxion") == "0.2.1"
    assert sdk.get_chat_id(OWN, PEER) == POSITIVE
    assert sdk.get_chat_id(OWN, int(SIGNED)) < 0 and sdk.get_chat_id(MESSAGING_PEER, int(SIGNED)) < 0
    large = sdk.get_chat_id(OWN, MESSAGING_PEER)
    assert large > 2**53 and str(large) != SIGNED
    status, listing = await f.request()
    assert status == 200 and listing["capability"]["outgoing"] and listing["calls"] == []

    # Even put the published Messaging pair in a DIALOG record. Neither the
    # participant hint nor a matching absolute value makes the signed ID callable.
    f.transport.sync({**chat(int(SIGNED)), "participants": {OWN: 1, MESSAGING_PEER: 1}})
    for address in (SIGNED, str(abs(int(SIGNED))), str(MESSAGING_PEER), "-1", str(-(2**63))):
        await f.denied(address)
    print(f"HTTP 422 unsupported_call chat={SIGNED} Messaging peer={MESSAGING_PEER}: zero reservations, zero dials")

    for rows in ([], [chat(POSITIVE, "CHAT")], [chat(POSITIVE, "CHANNEL")],
                 [chat(POSITIVE, "UNKNOWN")], [chat(POSITIVE), chat(POSITIVE)],
                 [chat(POSITIVE), chat(POSITIVE, "CHAT")]):
        f.transport.sync(*rows)
        await f.denied(str(POSITIVE))
    f.transport.sync(chat(OWN))
    await f.denied(str(OWN))  # XOR gives peer zero.
    for value in (None, POSITIVE, "0", "-0", "01", "-01", "+1", " 1", "1\n",
                  "１", str(2**63), str(-(2**63) - 1), "9" * 20):
        await f.denied(value, "invalid_call")
    print("Group, channel, unknown kind, missing and ambiguous cache refused; malformed and out-of-range IDs return invalid_call")

    await f.changed_while_waiting(rotate=False)
    assert f.adapter.client.chats == []
    await f.denied(str(POSITIVE))
    await f.changed_while_waiting(rotate=True)
    print("SDK-evicted chat and a Prepare waiting across generation replacement refused; zero reservations")

    await f.accepted(str(POSITIVE), PEER)
    await f.accepted(str(large), MESSAGING_PEER)
    await f.accepted(str(2**63 - 1), sdk.get_chat_id(OWN, 2**63 - 1))
    f.transport.connection.is_open = False
    await f.denied(str(POSITIVE))
    assert f.transport.opcodes == [Opcode.CHAT_DELETE]
    print("Disconnected client refused; the only synthetic SDK operation was chat eviction")


async def verify(root):
    account = str(uuid.uuid4())
    token = secrets.token_urlsafe(32)
    service = Service(root, [{"company_id": "fixture", "connector_id": "max", "account_ids": [account], "token": token}])
    adapter = service.adapter(account)
    transport = SyntheticApp()
    adapter.client = WebClient(work_dir=str(root))
    adapter.client._app = transport
    adapter.auth["state"] = "connected"
    adapter.calls.enabled = supported(adapter.client)
    runner = web.AppRunner(service.app(), access_log=None)
    await runner.setup()
    try:
        sock = str(root / "provider.sock")
        await web.UnixSite(runner, sock).start()
        status = root / "network.json"
        os.environ["CONNECTOR_TUNNEL_STATUS_FILE"] = str(status)
        async with ClientSession(connector=UnixConnector(path=sock)) as http:
            reader = sqlite3.connect((root / "connector-calls.sqlite").as_uri() + "?mode=ro", uri=True)
            try:
                await exercise(PrepareFixture(http, adapter, transport, reader, token, status))
            finally:
                reader.close()
    finally:
        await runner.cleanup()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as work:
        asyncio.run(verify(Path(work)))
