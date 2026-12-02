"""Structural validation of authored task documents, not product tests."""
import hashlib
import html
import json
import pathlib
import re
import datetime
import urllib.parse

ROOT = pathlib.Path("prog/memory/plans/0067-messagebox-v4")
RUN = ROOT / "description-run"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def normalized(text):
    text = re.sub(r"(?m)^> ?", "", text)
    return re.sub(r"\s+", " ", text).strip()


def validate():
    plan = json.loads((ROOT / "tasks.json").read_text())
    baseline = json.loads((RUN / "baseline.json").read_text())
    report = {"checkedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
              "scope": "documentation only; no product tests",
              "protected": {}, "tasks": [], "pending": []}
    for rel, expected in baseline["protectedHashes"].items():
        actual = sha(ROOT / rel)
        report["protected"][rel] = {"unchanged": actual == expected, "sha256": actual}
    required = ["## Goal", "## Scope", "## Constraints", "## Done when"]
    for task in plan["tasks"]:
        result_file = RUN / "results" / (task["id"] + ".json")
        if not result_file.exists():
            report["pending"].append(task["id"])
            continue
        doc = ROOT / "tasks" / (task["id"] + ".md")
        text = doc.read_text()
        errors = []
        notes = []
        try:
            result = json.loads(result_file.read_text())
        except Exception as exc:
            report["tasks"].append({"taskId": task["id"], "passed": False, "errors": [str(exc)]})
            continue
        lines = text.splitlines()
        for heading in required:
            if lines.count(heading) != 1:
                errors.append("missing or duplicate heading: " + heading)
        if all(heading in lines for heading in required):
            if [lines.index(h) for h in required] != sorted(lines.index(h) for h in required):
                errors.append("incorrect heading order")
        if task["id"] not in lines[0] or task["title"] not in lines[0]:
            errors.append("task identity/title changed")
        for key in ["dependencies", "requirements", "capabilities"]:
            for value in task[key]:
                if value not in text:
                    errors.append("missing " + key + ": " + value)
        for criterion in task["auditCriteria"]:
            if normalized(criterion["criterion"]) not in normalized(text):
                notes.append("audit criterion reworded; inspect semantics: " + criterion["id"])
        for path in task["writeScope"]:
            if path not in html.unescape(text):
                errors.append("missing future write path: " + path)
        if result.get("taskId") != task["id"]:
            errors.append("result taskId mismatch")
        if result.get("requestedModel") != "gpt-6-astra" or result.get("requestedEffort") != "ultra":
            errors.append("requested model/effort mismatch")
        if result.get("host") != "vladimir-CompName" or result.get("cwd") != "/home/vladimir/Documents/MessageBoxV4+":
            errors.append("host/cwd mismatch")
        actual = sha(doc)
        recorded = result.get("artifactSha256")
        if isinstance(recorded, dict):
            recorded = recorded.get(str(doc), recorded.get(str(doc.resolve()), recorded.get(str(doc.relative_to(ROOT)), recorded.get(doc.name))))
        if recorded != actual:
            errors.append("author result artifact hash mismatch")
        before = RUN / "baseline/tasks" / doc.name
        if actual == sha(before):
            errors.append("document unchanged")
        if any(line != line.rstrip() for line in lines):
            errors.append("trailing whitespace")
        if not text.endswith("\n"):
            errors.append("missing final newline")
        if not result.get("checks"):
            errors.append("missing author checks")
        link_count = 0
        for target in re.findall(r"\[[^\]\n]+\]\(([^)\n]+)\)", text):
            target = target.split(" ", 1)[0].strip("<>")
            parsed = urllib.parse.urlsplit(target)
            if parsed.scheme or not parsed.path:
                continue
            link_count += 1
            linked = doc.parent / urllib.parse.unquote(parsed.path)
            if not linked.exists():
                notes.append("missing linked path: " + target)
        row = {"taskId": task["id"], "passed": not errors, "errors": errors,
               "notes": notes, "sha256": actual, "lines": len(lines),
               "linksChecked": link_count, "author": result.get("authorAgent"),
               "limitations": result.get("limitations", []),
               "proposals": result.get("proposals", [])}
        report["tasks"].append(row)
    report["counts"] = {"total": len(plan["tasks"]), "reported": len(report["tasks"]),
                        "passed": sum(t["passed"] for t in report["tasks"]),
                        "failed": sum(not t["passed"] for t in report["tasks"]),
                        "pending": len(report["pending"]),
                        "auditCriteriaReworded": sum(len(t.get("notes", [])) for t in report["tasks"])}
    report["complete"] = (report["counts"]["pending"] == 0 and report["counts"]["failed"] == 0 and not any(t.get("notes") for t in report["tasks"])
                          and all(p["unchanged"] for p in report["protected"].values()))
    (RUN / "validation.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"counts": report["counts"],
                      "protectedUnchanged": all(p["unchanged"] for p in report["protected"].values()),
                      "issues": [{"taskId": t["taskId"], "errors": t["errors"], "notes": t.get("notes", [])}
                                 for t in report["tasks"] if t["errors"] or t.get("notes")],
                      "complete": report["complete"]}, ensure_ascii=False))


if __name__ == "__main__":
    validate()
