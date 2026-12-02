"""Record coordinator dispatch metadata; never launches agents."""
import argparse
import datetime
import json
import pathlib

BASE = pathlib.Path("prog/memory/plans/0067-messagebox-v4")
RUN = BASE / "description-run"
parser = argparse.ArgumentParser()
parser.add_argument("--started", nargs="*", type=int, default=[])
parser.add_argument("--finished", nargs="*", type=int, default=[])
args = parser.parse_args()
queue = json.loads((RUN / "queue.json").read_text())
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
validation = json.loads((RUN / "validation.json").read_text())
valid = {row["taskId"]: row for row in validation["tasks"] if row["passed"] and not row.get("notes")}
for row in queue["tasks"]:
    number = int(row["taskId"][-3:])
    if number in args.started:
        assert row["state"] == "queued", (row["taskId"], row["state"])
        row.update(state="running", agent="/root/describe_mb4_" + str(number).zfill(3),
                   attempt=1, startedAt=now)
    if number in args.finished:
        row.update(state="authored", finishedAt=row.get("finishedAt", now))
    if row["state"] in ["authored", "validated"] and row["taskId"] in valid:
        row.update(state="validated", afterSha256=valid[row["taskId"]]["sha256"])
queue["updatedAt"] = now
(RUN / "queue.json").write_text(json.dumps(queue, ensure_ascii=False, indent=2) + "\n")
counts = {state: sum(t["state"] == state for t in queue["tasks"])
          for state in ["queued", "running", "authored", "validated"]}
names = {"queued": "В очереди", "running": "Автор работает",
         "authored": "Написано, проверка", "validated": "Документ проверен"}
lines = [
    "# Детализация 103 описаний MessageBox V4+",
    "",
    "Один taskfile — один новый агент. Запрошены gpt-6-astra / ultra; фактическая аттестация модели недоступна. До 12 авторов одновременно. Сессии запускает встроенный механизм субагентов Codex, не Orca Dispatch. Проектная работа — исключительно taskstree-local через SSH.",
    "",
    "Обязательные разделы: **Goal / Scope / Constraints / Done when** по prog/templates/prompts/task.md.",
    "",
    "Состояние описания не является состоянием реализации. ID, зависимости, FR, audit criteria и implementation status сохраняются. Тесты продукта не запускались; нерешённые вопросы отмечены в описаниях и авторских отчётах.",
    "",
    f"Обновлено: {now}. Проверено: {counts['validated']}; в работе: {counts['running']}; ожидают: {counts['queued']}.",
    "",
    "[Поручение авторам](brief.md) · [Очередь](queue.json) · [Структурная проверка](validation.json) · [Вопросы согласования](coordination-findings.md)",
    "",
    "| Задача | Состояние описания | Новый агент | Отчёт |",
    "|---|---|---|---|",
]
for row in queue["tasks"]:
    tid = row["taskId"]
    result = f"[JSON](results/{tid}.json)" if (RUN / "results" / (tid + ".json")).exists() else "—"
    lines.append(f"| [{tid}](../tasks/{tid}.md) — {row['title']} | {names[row['state']]} | {row['agent'] or '—'} | {result} |")
(RUN / "README.md").write_text("\n".join(lines) + "\n")
print(json.dumps(counts, ensure_ascii=False))
