"use strict";
(() => {
  const labels = {
    planned: "Запланировано", awaiting_decision: "Ожидает решения",
    waiting_dependencies: "Ожидает зависимостей", ready: "Готово к работе",
    in_progress: "В работе", review: "На ревью", testing: "На проверке",
    blocked: "Заблокировано", done: "Завершено",
  };
  const $ = id => document.getElementById(id);
  function append(parent, tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = value;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }
  function validate(plan) {
    for (const task of plan.tasks) {
      if (typeof task.status !== "string" || !Object.hasOwn(labels, task.status) || task.status === "waiting_dependencies") {
        throw new Error("Неизвестный статус задачи " + task.id + ": " + task.status);
      }
      if (task.progress === undefined) continue;
      if (!task.progress || typeof task.progress !== "object" || Array.isArray(task.progress)) {
        throw new Error("Некорректные сведения о выполнении " + task.id);
      }
      for (const key of ["assignee", "updatedAt", "note", "evidence"]) {
        if (task.progress[key] !== undefined && typeof task.progress[key] !== "string") {
          throw new Error("Некорректное поле progress." + key + " у " + task.id);
        }
      }
    }
  }
  function create(plan) {
    validate(plan);
    const byId = new Map(plan.tasks.map(task => [task.id, task]));
    const artifactAccepted = (task, id) => {
      const execution = byId.get(id).execution;
      return task.execution?.dependencyGates?.[id] === "artifact_ready" &&
        execution?.artifactReadyForDownstream === true &&
        Boolean(execution.artifactReadinessEvidence?.path && execution.artifactReadinessEvidence?.sha256);
    };
    const pending = task => task.dependencies.filter(id =>
      byId.get(id).status !== "done" && !artifactAccepted(task, id));
    const state = task => task.status === "planned" && pending(task).length ?
      "waiting_dependencies" : task.status;
    const label = value => labels[value];
    function decorate(nodes) {
      nodes.forEach((node, id) => {
        const task = byId.get(id), value = state(task);
        node.dataset.status = value;
        node.querySelector(".node-status").textContent = "● " + label(value);
        const description = task.id + ". " + task.title + ". " + label(value);
        node.setAttribute("aria-label", description);
        node.querySelector("title").textContent = description;
      });
    }
    function summary(select) {
      const counts = Object.fromEntries(Object.keys(labels).map(value => [value, 0]));
      plan.tasks.forEach(task => { counts[state(task)] += 1; });
      const total = plan.tasks.length, percent = Math.round(counts.done * 100 / total);
      $("progress-label").textContent = "Завершено " + counts.done + " из " + total + " задач · " + percent + "%";
      $("progress-bar").max = total; $("progress-bar").value = counts.done;
      $("status-updated").textContent = "Данные на " + (plan.meta.statusUpdatedAt || plan.meta.date);
      for (const [value, name] of Object.entries(labels)) {
        const option = append($("status-filter"), "option", name + " · " + counts[value]);
        option.value = value;
        const button = append($("status-summary"), "button", "", "status-counter");
        button.type = "button"; button.dataset.status = value;
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-label", name + ": " + counts[value] + ". Подсветить задачи");
        append(button, "b", counts[value]); append(button, "span", name);
        button.addEventListener("click", () => select($("status-filter").value === value ? "" : value));
      }
      $("progress-overview").hidden = false;
    }
    function syncFilter() {
      document.querySelectorAll(".status-counter").forEach(button =>
        button.setAttribute("aria-pressed", String(button.dataset.status === $("status-filter").value)));
    }
    function detail(panel, task) {
      const section = append(panel, "section", "", "task-progress");
      append(section, "h3", "Ход выполнения", "section-title");
      const progress = task.progress || {};
      const count = pending(task).length;
      const dependencyText = count ? "Незавершённых предшественников: " + count + " из " + task.dependencies.length :
        "Необходимые результаты предшественников приняты или отсутствуют.";
      append(section, "p", dependencyText);
      const staged = task.dependencies.filter(id => byId.get(id).status !== "done" && artifactAccepted(task, id));
      if (staged.length) append(section, "p", "Принят промежуточный результат: " + staged.join(", ") +
        ". Полная проверка этих задач ещё не завершена.", "muted");
      if (task.status === "blocked") append(section, "p", "Причина блокировки: " + (progress.note || "Не указана"), "blocker-note");
      else if (progress.note) append(section, "p", progress.note);
      append(section, "p", "Исполнитель: " + (progress.assignee || "Не назначен"), "muted");
      append(section, "p", "Обновление статуса: " + (progress.updatedAt || "Не зафиксировано"), "muted");
      if (progress.evidence) append(section, "p", "Результат / проверка: " + progress.evidence);
      if (task.status === "done" && !progress.evidence) append(section, "p", "Подтверждение результата не указано.", "blocker-note");
      if (count && ["ready", "in_progress", "review", "testing", "done"].includes(task.status)) {
        append(section, "p", "Статус требует сверки: есть незавершённые предшественники.", "blocker-note");
      }
      if (plan.meta.implementationAuthorized !== true || task.execution?.authorized !== true ||
          task.execution?.implementationAuthorized !== true) {
        append(section, "p", "Разрешение выполнения ещё не зафиксировано. Готовность зависимостей его не заменяет.", "muted");
      }
    }
    return { state, label, pending, decorate, summary, syncFilter, detail };
  }
  window.MessageBoxProgress = { create };
})();
