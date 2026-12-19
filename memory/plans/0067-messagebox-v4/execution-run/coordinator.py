"""Coordinator-only task registry transitions with dependency and evidence gates."""
import argparse
import datetime
import fcntl
import hashlib
import json
import os
from collections import Counter
from itertools import combinations
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
RUN = BASE / "execution-run"
STATUSES = {"planned", "awaiting_decision", "ready", "in_progress", "review", "testing", "blocked", "done"}
ACTIVE = {"in_progress", "review", "testing"}


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(path)


def authorization_blocker(task, registry, queue):
    execution = task.get("execution", {})
    if queue.get("ownerPause") or registry["meta"].get("ownerPause"):
        return "Dispatch is paused by the owner"
    if not all(value is True for value in (registry["meta"].get("implementationAuthorized"),
                                           execution.get("authorized"), execution.get("implementationAuthorized"))):
        return "Separate authorization required"
    return None


def pending_dependencies(task, tasks):
    gates = task.get("execution", {}).get("dependencyGates", {})
    pending = []
    for dependency in task["dependencies"]:
        producer = tasks[dependency]
        if producer["status"] == "done":
            continue
        execution = producer.get("execution", {})
        evidence = execution.get("artifactReadinessEvidence") or {}
        if (gates.get(dependency) == "artifact_ready"
                and execution.get("artifactReadyForDownstream") is True
                and evidence.get("path") and evidence.get("sha256")):
            continue
        pending.append(dependency)
    return pending


def start_blocker(task, registry, queue, tasks):
    if reason := authorization_blocker(task, registry, queue):
        return reason
    pending = pending_dependencies(task, tasks)
    if pending:
        return "Unresolved dependencies: " + ", ".join(pending)
    return None


def write_paths(task):
    # Generated migration names in a task scope reserve their parent directory.
    return {Path(value.split("<", 1)[0]) for value in task.get("writeScope", []) if value}


def share_writes(left, right):
    return any(a.is_relative_to(b) or b.is_relative_to(a) for a in left for b in right)


def dispatch_order(registry, queue, tasks):
    active = [entry["id"] for entry in queue["tasks"] if tasks[entry["id"]]["status"] in ACTIVE]
    candidates = [tasks[entry["id"]] for entry in queue["tasks"]
                  if tasks[entry["id"]]["status"] in {"ready", "planned"}
                  and not authorization_blocker(tasks[entry["id"]], registry, queue)]
    missing = {task["id"]: set(pending_dependencies(task, tasks)) for task in candidates}
    eligible = [key for key, parents in missing.items() if not parents]
    paths = {key: write_paths(tasks[key]) for key in active + eligible}
    held = {key: [owner for owner in active if share_writes(paths[key], paths[owner])]
            for key in eligible}
    eligible = [key for key in eligible if not held[key]]
    conflicts = {frozenset((left, right)) for left, right in combinations(eligible, 2)
                 if share_writes(paths[left], paths[right])}
    waiting = [parents for parents in missing.values() if parents]
    outgoing = Counter(parent for task in tasks.values() if task["status"] != "done"
                       for parent in task["dependencies"])

    def score(group):
        completed = set(group)
        opened = sum(parents <= completed for parents in waiting)
        reviewed = sum(bool(tasks[key]["execution"].get("readinessReview")) for key in group)
        return opened, reviewed, sum(outgoing[key] for key in group)

    slots = max(0, queue["maxConcurrent"] - len(active))
    next_group = []
    for size in range(min(slots, len(eligible)), 0, -1):
        compatible = (group for group in combinations(eligible, size)
                      if all(frozenset(pair) not in conflicts for pair in combinations(group, 2)))
        best = max(compatible, key=score, default=None)
        if best:
            next_group = list(best)
            break
    ranked = next_group + [key for key in eligible if key not in next_group]
    return {"maxConcurrent": queue["maxConcurrent"], "active": active, "availableSlots": slots,
            "eligible": ranked, "next": next_group, "waitingForFiles": {k: v for k, v in held.items() if v}}


def transition(args, registry, queue, tasks):
    task = tasks[args.task]
    if args.status in {"ready", "in_progress"}:
        blocker = start_blocker(task, registry, queue, tasks)
        if blocker:
            raise ValueError(blocker)
        if args.status == "in_progress" and task["status"] not in ACTIVE:
            if task["status"] not in {"ready", "planned"}:
                raise ValueError("Record the resolved blocker and mark the card ready before dispatch")
            paths = write_paths(task)
            owners = [item["id"] for item in tasks.values() if item["status"] in ACTIVE
                      and share_writes(paths, write_paths(item))]
            if owners:
                raise ValueError("Shared write paths are in use by " + ", ".join(owners))
            if sum(item["status"] in ACTIVE for item in tasks.values()) >= queue["maxConcurrent"]:
                raise ValueError("No free execution slot")
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    evidence = None
    if args.evidence:
        path = (BASE / args.evidence).resolve()
        if not path.is_relative_to(BASE.resolve()) or not path.is_file():
            raise ValueError("Evidence must be an existing file within the planning package")
        evidence = {"path": args.evidence, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    if args.status == "done":
        unresolved = pending_dependencies(task, tasks)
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
    if "taskDone" in task.get("execution", {}):
        task["execution"]["taskDone"] = args.status == "done"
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
    registry["meta"].setdefault("currentExecutionPolicy", {})["maxConcurrent"] = queue["maxConcurrent"]
    write_json(BASE / "tasks.json", registry)
    target = BASE / "dashboard/tasks-data.js"
    temporary = target.with_suffix(".js.tmp")
    temporary.write_text("window.MESSAGEBOX_PLAN = " + json.dumps(registry, ensure_ascii=False) + ";\n")
    temporary.replace(target)
    write_json(RUN / "queue.json", queue)
    return {"task": args.task, "status": args.status, "evidence": evidence}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", nargs="?")
    parser.add_argument("status", nargs="?", choices=sorted(STATUSES))
    parser.add_argument("--next", action="store_true", help="show eligible cards and the next free slots")
    parser.add_argument("--note")
    parser.add_argument("--agent")
    parser.add_argument("--evidence")
    parser.add_argument("--decision", action="store_true")
    parser.add_argument("--artifact-ready", action="store_true")
    args = parser.parse_args()
    if args.next:
        if any((args.task, args.status, args.note, args.agent, args.evidence, args.decision, args.artifact_ready)):
            parser.error("--next takes no transition arguments")
    elif not all((args.task, args.status, args.note)):
        parser.error("a transition requires task, status and --note")
    # Two terminals must observe the same slot count before either updates the registry.
    lock = os.open(RUN, os.O_RDONLY)
    try:
        fcntl.flock(lock, fcntl.LOCK_SH if args.next else fcntl.LOCK_EX)
        registry = json.loads((BASE / "tasks.json").read_text())
        queue = json.loads((RUN / "queue.json").read_text())
        tasks = {item["id"]: item for item in registry["tasks"]}
        if args.next:
            result = dispatch_order(registry, queue, tasks)
        else:
            if args.task not in tasks:
                parser.error("unknown task: " + args.task)
            try:
                result = transition(args, registry, queue, tasks)
            except ValueError as error:
                parser.exit(1, str(error) + "\n")
        print(json.dumps(result, ensure_ascii=False))
    finally:
        os.close(lock)


if __name__ == "__main__":
    main()
