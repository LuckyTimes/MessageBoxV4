"""Finalize the completed documentation run; refuses incomplete results."""
import datetime
import hashlib
import json
import pathlib

ROOT = pathlib.Path("prog/memory/plans/0067-messagebox-v4")
RUN = ROOT / "description-run"
queue = json.loads((RUN / "queue.json").read_text())
validation = json.loads((RUN / "validation.json").read_text())
plan = json.loads((ROOT / "tasks.json").read_text())
assert validation["complete"], "document validation is incomplete"
assert len(queue["tasks"]) == 103
assert all(t["state"] == "validated" for t in queue["tasks"]), "authors still pending"
assert len({t["agent"] for t in queue["tasks"]}) == 103
assert all(t["attempt"] == 1 and t["requestedModel"] == "gpt-6-astra"
           and t["requestedEffort"] == "ultra" for t in queue["tasks"])
assert {t["taskId"] for t in queue["tasks"]} == {t["id"] for t in plan["tasks"]}
hashes = {}
result_hashes = {}
for row in validation["tasks"]:
    task_id = row["taskId"]
    p = ROOT / "tasks" / (task_id + ".md")
    actual = hashlib.sha256(p.read_bytes()).hexdigest()
    assert actual == row["sha256"], task_id
    hashes[task_id] = actual
    result_hashes[task_id] = hashlib.sha256((RUN / "results" / (task_id + ".json")).read_bytes()).hexdigest()
now = datetime.datetime.now(datetime.timezone.utc)
completion = {
    "completedAt": now.isoformat(),
    "scope": "task descriptions only",
    "host": "vladimir-CompName",
    "cwd": str(pathlib.Path.cwd()),
    "taskCount": 103,
    "distinctAuthorAgents": 103,
    "configuredMaxConcurrentAuthors": 12,
    "requestedModel": "gpt-6-astra",
    "requestedEffort": "ultra",
    "actualModelAttestation": "not_available",
    "oneFreshAgentPerDescription": True,
    "requiredSections": ["Goal", "Scope", "Constraints", "Done when"],
    "relativeLinksChecked": sum(t["linksChecked"] for t in validation["tasks"]),
    "preserved": {
        "tasks": len(plan["tasks"]),
        "edges": sum(len(t["dependencies"]) for t in plan["tasks"]),
        "epics": len(plan["epics"]),
        "requirements": len(plan["requirements"]),
        "auditCapabilities": len({c for t in plan["tasks"] for c in t["capabilities"]}),
        "protectedHashes": validation["protected"],
    },
    "descriptionSha256": hashes,
    "authorResultSha256": result_hashes,
    "implementationAuthorized": False,
    "productChecksRun": False,
    "currentIndependentReview": False,
    "limitationsIndex": "coordination-findings.md",
}
assert completion["preserved"]["edges"] == 472
assert completion["preserved"]["auditCapabilities"] == 202
(RUN / "completion.json").write_text(json.dumps(completion, ensure_ascii=False, indent=2) + "\n")
status = pathlib.Path("prog/memory/status.md")
old_status = status.read_text()
marker = "\n---\n"
assert marker in old_status
historical = old_status.split(marker, 1)[1]
status.write_text(
    "# MessageBox V4+ — планирование\n\n"
    + f"Updated: {now.date().isoformat()} by supervisor/coordinator.\n"
    + "- Phase: 103 описания завершены; пакет остаётся Draft, продуктовая реализация не поручена.\n"
    + "- Active plan: [0067 MessageBox V4+](plans/0067-messagebox-v4.md).\n"
    + "- Scope: сохранение V3, изолированные кабинеты одной платформы, дополнительные доступы, SDK/API SSO и iframe с правами организации/роли.\n"
    + "- Done: 7 аудитов, 28 FR, 202 audit ID; 103 задачи / 10 эпиков / 472 связи.\n"
    + "- Authoring: 103 новых агента, по одному на описание; requested gpt-6-astra / ultra; до 12 одновременно.\n"
    + "- Verified: Goal / Scope / Constraints / Done when, ссылки, полные audit criteria, будущие WRITE пути и SHA всех 103 документов. Реестр/граф/ТЗ/архитектура сохранены.\n"
    + "- Evidence: [индекс описаний](plans/0067-messagebox-v4/description-run/README.md), [итог](plans/0067-messagebox-v4/description-run/completion.json).\n"
    + "- Next: рассмотреть [scope/ownership/evidence вопросы](plans/0067-messagebox-v4/description-run/coordination-findings.md) перед запуском реализации.\n"
    + "- Prior independent review относится к baseline taskfiles; новая ревизия проверена документно, продуктовые проверки не запускались.\n"
    + "- Source V3 c514894 read-only; owner-dirty/TakeRoom история сохранены.\n"
    + marker + historical
)
p = pathlib.Path("prog/memory/plans/0067-messagebox-v4.md")
s = p.read_text()
heading = "## Детализация taskfiles — текущий этап"
assert heading in s
s = s.replace(heading, "## Детализация taskfiles — завершено\n"
              "- [x] Все 103 описания подготовлены отдельными новыми агентами и прошли документную проверку.\n"
              "- [Итоговая фиксация](0067-messagebox-v4/description-run/completion.json); "
              "[вопросы согласования](0067-messagebox-v4/description-run/coordination-findings.md).", 1)
p.write_text(s)
p = ROOT / "README.md"
s = p.read_text().replace("## Текущая детализация описаний", "## Завершённая детализация описаний")
s = s.replace("каждое из 103 описаний уточняет отдельный новый агент",
              "каждое из 103 описаний уточнил отдельный новый агент")
s += "\nИтог: **103/103 описания проверены**. [Фиксация авторов и хешей](description-run/completion.json). Это завершение подготовки документов, не выполнение будущих задач.\n"
p.write_text(s)
p = RUN / "README.md"
p.write_text(p.read_text() + "\n**Завершено: 103/103.** [Итоговая фиксация](completion.json).\n")
print(json.dumps({"completed": True, "tasks": 103, "authors": 103,
                  "linksChecked": completion["relativeLinksChecked"],
                  "edgesPreserved": 472, "auditCapabilitiesPreserved": 202}, ensure_ascii=False))
