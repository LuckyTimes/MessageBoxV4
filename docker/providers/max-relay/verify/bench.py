"""Private WireGuard endpoints for the disconnected acceptance test."""
import ipaddress
import json
import os
from pathlib import Path
import signal
import subprocess
import sys

from relay import REMOTE

PEER = "198.18.126.1"
SDK = "198.18.126.2"


def command(*args, data=None):
    return subprocess.run(args, input=data, capture_output=True, check=True,
                          text=True, timeout=10).stdout.strip()


def key(path):
    os.umask(0o077)
    Path(path).write_text(command("wg", "genkey") + "\n")


def peer():
    path = "/run/secrets/peer-key"
    key(path)
    command("ip", "address", "add", f"{REMOTE[0]}/32", "dev", "lo")
    command("ip", "link", "add", "wgpeer", "type", "wireguard")
    command("wg", "set", "wgpeer", "private-key", path, "listen-port", str(REMOTE[1]))
    command("ip", "address", "add", PEER + "/30", "dev", "wgpeer")
    command("ip", "link", "set", "wgpeer", "mtu", "1280", "up")
    signal.pause()


def gateway(public_key):
    key("/run/secrets/max_tunnel_key")
    Path("/etc/max-tunnel/config.json").write_text(json.dumps({
        "endpoint": REMOTE[0], "port": REMOTE[1], "dns": PEER,
        "public_key": public_key, "address": SDK + "/30",
    }))
    os.umask(0o022)
    os.execv(sys.executable, [sys.executable, "-E", "-s", "-S", "-B", "/verify/gateway.py"])


def outer_policy(peer_ip):
    via = ipaddress.IPv4Address(peer_ip)
    if via not in ipaddress.IPv4Network("198.19.0.0/16") or command("ip", "route", "show", "default"):
        raise ValueError("isolated synthetic underlay required")
    command("ip", "route", "add", f"{REMOTE[0]}/32", "via", str(via), "dev", "eth0")
    command("nft", "-f", "-", data=f"""table inet fixture_outer {{
 chain output {{ type filter hook output priority -150; policy drop;
  oifname "eth0" ip daddr {REMOTE[0]} udp dport {REMOTE[1]} counter accept
  counter drop
 }}
 chain input {{ type filter hook input priority -150; policy drop;
  iifname "eth0" ip saddr {REMOTE[0]} udp sport {REMOTE[1]} ct state established counter accept
 }}
 chain forward {{ type filter hook forward priority -150; policy drop; }}
}}""")
    route = json.loads(command("ip", "-j", "route", "get", REMOTE[0]))[0]
    assert route["dev"] == "eth0" and route["gateway"] == str(via)
    print("Fixed endpoint routed to the isolated peer namespace")


def counter(table):
    rules = json.loads(command("nft", "-j", "list", "chain", "inet", table, "output"))["nftables"]
    drops = [row["rule"]["expr"] for row in rules if "rule" in row and {"drop": None} in row["rule"]["expr"]]
    [packets] = [item["counter"]["packets"] for expr in drops for item in expr if "counter" in item]
    print(packets)


def transport():
    # The source gateway permits WG->inner only by fwmark and inner->WG only by relay UID.
    rules = json.loads(command("nft", "-j", "list", "chain", "inet", "max_lock", "output"))["nftables"]
    counts = [item["counter"]["packets"] for row in rules if "rule" in row
              for item in row["rule"]["expr"] if "counter" in item]
    assert len(counts) == 4 and all(count > 0 for count in counts[:3]), counts
    _, rx, tx = command("wg", "show", "wgmax", "transfer").split()
    assert int(rx) > 0 and int(tx) > 0
    print(json.dumps({"wgReceivedBytes": int(rx), "wgSentBytes": int(tx),
                      "tunnelPackets": counts[0], "fwmarkToInner": counts[1], "innerUidToWg": counts[2]}))


if __name__ == "__main__":
    action, *arguments = sys.argv[1:]
    {"peer": peer, "gateway": gateway, "outer-policy": outer_policy,
     "counter": counter, "transport": transport}[action](*arguments)
