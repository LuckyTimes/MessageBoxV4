"""Coordinator-only task registry transitions with dependency and evidence gates."""
import argparse
import datetime
import hashlib
import json
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
RUN = BASE / "execution-run"
STATUSES = {"planned", "awaiting_decision", "ready", "in_progress", "review", "testing", "blocked", "done"}


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task")
    parser.add_argument("status", choices=sorted(STATUSES))
    parser.add_argument("--note", required=True)
    parser.add_argument("--agent")
    parser.add_argument("--evidence")
    parser.add_argument("--decision", action="store_true")
    parser.add_argument("--artifact-ready", action="store_true")
    args = parser.parse_args()
    registry = json.loads((BASE / "tasks.json").read_text())
    queue = json.loads((RUN / "queue.json").read_text())
    tasks = {item["id"]: item for item in registry["tasks"]}
    task = tasks[args.task]
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    evidence = None
    if args.evidence:
        path = (BASE / args.evidence).resolve()
        if not path.is_relative_to(BASE.resolve()) or not path.is_file():
            raise ValueError("Evidence must be an existing file within the planning package")
        evidence = {"path": args.evidence, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    if args.status == "done":
        gates = task.get("execution", {}).get("dependencyGates", {})
        unresolved = [item for item in task["dependencies"]
                      if tasks[item]["status"] != "done" and not
                      (gates.get(item) == "artifact_ready" and
                       tasks[item].get("execution", {}).get("artifactReadyForDownstream") is True)]
        if unresolved:
            raise ValueError("Unresolved dependencies: " + ", ".join(unresolved))
        if not evidence:
            raise ValueError("Completion requires exact evidence")
    if args.artifact_ready:
        if not evidence or args.status not in {"review", "testing", "done"}:
            raise ValueError("Artifact readiness needs evidence and a reviewed/testing state")
        task["execution"]["artifactReadyForDownstream"] = True
        task["execution"]["artifactReadinessEvidence"] = evidence
    previous = task["status"]
    task["status"] = args.status
    progress = task.setdefault("progress", {})
    progress.update(updatedAt=now, note=args.note)
    if args.agent:
        progress["assignee"] = args.agent
    if evidence:
        progress["evidence"] = evidence["path"]
        progress["sha256"] = evidence["sha256"]
    entry = next(item for item in queue["tasks"] if item["id"] == args.task)
    entry.update(phase=args.status, updatedAt=now)
    if args.artifact_ready:
        entry["artifactReadyForDownstream"] = True
    if args.agent:
        entry["agent"] = args.agent
    if evidence:
        entry["evidence"] = evidence
    event = {"at": now, "task": args.task, "from": previous, "to": args.status,
             "note": args.note, "evidence": evidence, "agent": entry.get("agent")}
    queue.setdefault("events", []).append(event)
    if args.decision:
        if task["kind"] != "decision" or args.status != "done":
            raise ValueError("Decision acceptance requires completed decision task")
        for decision in registry["decisions"]:
            if decision["task"] == args.task:
                decision.update(status="confirmed", note=args.note, evidence=evidence)
        event["acceptance"] = "delegated supervisor technical decision; not invented owner signature"
    registry["meta"]["statusUpdatedAt"] = now
    write_json(BASE / "tasks.json", registry)
    target = BASE / "dashboard/tasks-data.js"
    temporary = target.with_suffix(".js.tmp")
    temporary.write_text("window.MESSAGEBOX_PLAN = " + json.dumps(registry, ensure_ascii=False) + ";\n")
    temporary.replace(target)
    write_json(RUN / "queue.json", queue)
    print(json.dumps({"task": args.task, "status": args.status, "evidence": evidence}, ensure_ascii=False))


if __name__ == "__main__":
    main()
