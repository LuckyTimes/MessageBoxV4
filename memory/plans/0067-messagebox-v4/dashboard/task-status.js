"use strict";
(() => {
  const labels = {
    planned: "Запланировано", awaiting_decision: "Ожидает решения",
    waiting_dependencies: "Ожидает зависимостей", waiting_files: "Ожидает освобождения файлов", ready: "Готово к работе",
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
      if (typeof task.status !== "string" || !Object.hasOwn(labels, task.status) || ["waiting_dependencies", "waiting_files"].includes(task.status)) {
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
  function* batches(tasks, count, from = 0) {
    if (!count) {
      yield [];
      return;
    }
    for (let i = from; i <= tasks.length - count; i += 1) {
      for (const tail of batches(tasks, count - 1, i + 1)) yield [tasks[i], ...tail];
    }
  }

  function selectBatch(available, slots, conflicts, score) {
    for (let size = Math.min(slots, available.length); size > 0; size -= 1) {
      let best = [], previous;
      for (const group of batches(available, size)) {
        if (group.some((task, i) => group.slice(i + 1).some(other => conflicts(task, other)))) continue;
        const current = score(group);
        const change = previous ? current.opens - previous.opens || current.reviewed - previous.reviewed ||
          current.links - previous.links : 1;
        if (change > 0) { best = group; previous = current; }
      }
      if (best.length) return best;
    }
    return [];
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
    const waitingForDone = task => task.dependencies.filter(id => byId.get(id).status !== "done");
    const authorized = task => plan.meta.implementationAuthorized === true &&
      task.execution?.authorized === true && task.execution?.implementationAuthorized === true;
    const canStart = task => !plan.meta.ownerPause && authorized(task) && ["planned", "ready"].includes(task.status);
    const active = plan.tasks.filter(task => ["in_progress", "review", "testing"].includes(task.status));
    const paths = new Map(plan.tasks.map(task => [task.id, (task.writeScope || []).filter(Boolean)
      .map(path => path.split("<", 1)[0].replace(/\/+$/u, ""))]));
    const conflicts = (left, right) => paths.get(left.id).some(a => paths.get(right.id).some(b =>
      a === b || a.startsWith(b + "/") || b.startsWith(a + "/")));
    const heldBy = task => active.filter(owner => owner.id !== task.id && conflicts(task, owner));
    const dispatchable = task => canStart(task) && !waitingForDone(task).length && !heldBy(task).length;
    const available = plan.tasks.filter(dispatchable);
    const limit = plan.meta.currentExecutionPolicy?.maxConcurrent;
    const slots = Number.isInteger(limit) ? Math.max(0, limit - active.length) : available.length;
    const downstream = new Map();
    for (const task of plan.tasks.filter(task => task.status !== "done")) {
      for (const parent of task.dependencies) downstream.set(parent, (downstream.get(parent) || 0) + 1);
    }
    const directLinks = group => group.reduce((count, task) => count + (downstream.get(task.id) || 0), 0);
    function openedBy(group) {
      const completed = new Set(group.map(task => task.id));
      return plan.tasks.filter(task => {
        if (!canStart(task)) return false;
        const missing = waitingForDone(task);
        return missing.length > 0 && missing.every(id => completed.has(id));
      });
    }
    const next = selectBatch(available, slots, conflicts, group => ({
      opens: openedBy(group).length,
      reviewed: group.filter(task => task.execution?.readinessReview).length,
      links: directLinks(group),
    }));
    const eligible = [...next, ...available.filter(task => !next.includes(task))];
    const priority = task => next.includes(task) && Boolean(task.execution?.readinessReview);
    function state(task) {
      if (canStart(task) && !waitingForDone(task).length && heldBy(task).length) return "waiting_files";
      if (task.status !== "planned") return task.status;
      if (waitingForDone(task).length) return "waiting_dependencies";
      return dispatchable(task) ? "ready" : "planned";
    }
    const acceptedInput = (consumer, id) => consumer.status === "done" &&
      byId.get(id).status !== "done" && artifactAccepted(consumer, id);
    const label = value => labels[value];
    function decorate(nodes) {
      nodes.forEach((node, id) => {
        const task = byId.get(id), value = state(task);
        node.dataset.status = value;
        const prefix = priority(task) ? "В первую очередь · " : "";
        node.classList.toggle("priority", priority(task));
        node.querySelector(".node-status").textContent = (prefix || "● ") + label(value);
        const description = task.id + ". " + task.title + ". " + prefix + label(value);
        node.setAttribute("aria-label", description);
        node.querySelector("title").textContent = description;
      });
    }
    function summary(select) {
      const counts = Object.fromEntries(Object.keys(labels).map(value => [value, 0]));
      plan.tasks.forEach(task => { counts[state(task)] += 1; });
      const total = plan.tasks.length, percent = Math.round(counts.done * 100 / total);
      $("progress-label").textContent = "Завершено " + counts.done + " из " + total + " · " + percent + "%";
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
      const count = task.status === "done" ? pending(task).length : waitingForDone(task).length;
      const dependencyText = count ? "Незавершённых предшественников: " + count + " из " + task.dependencies.length :
        "Необходимые результаты предшественников приняты или отсутствуют.";
      append(section, "p", dependencyText);
      if (state(task) === "waiting_files") {
        append(section, "p", "Общие файлы сейчас занимают " + heldBy(task).map(owner => owner.id).join(", ") + ".", "muted");
      }
      if (dispatchable(task)) append(section, "p", task.status === "planned" ?
        "В реестре задача запланирована. Все прямые входы закрыты, выдача разрешена." : "Карточка доступна для выдачи.", "muted");
      const staged = task.dependencies.filter(id => byId.get(id).status !== "done" && artifactAccepted(task, id));
      if (staged.length) append(section, "p", "Принят промежуточный результат: " + staged.join(", ") +
        ". Полная проверка этих задач ещё не завершена.", "muted");
      if (task.status === "blocked") append(section, "p", "Причина блокировки: " + (progress.note || "Не указана"), "blocker-note");
      else if (progress.note && task.status === "planned" && dispatchable(task)) {
        const earlier = append(section, "details", "");
        append(earlier, "summary", "Запись координатора" + (progress.updatedAt ? " от " + progress.updatedAt.slice(0, 10) : ""));
        append(earlier, "p", progress.note);
      } else if (progress.note) append(section, "p", progress.note);
      append(section, "p", "Исполнитель: " + (progress.assignee || "Не назначен"), "muted");
      append(section, "p", "Обновление статуса: " + (progress.updatedAt || "Не зафиксировано"), "muted");
      if (progress.evidence) append(section, "p", "Результат / проверка: " + progress.evidence);
      if (task.status === "done" && !progress.evidence) append(section, "p", "Подтверждение результата не указано.", "blocker-note");
      if (count && ["ready", "in_progress", "review", "testing", "done"].includes(task.status)) {
        append(section, "p", "Статус требует сверки: есть незавершённые предшественники.", "blocker-note");
      }
      if (!authorized(task)) {
        append(section, "p", "Разрешение выполнения ещё не зафиксировано. Готовность зависимостей его не заменяет.", "muted");
      }
    }
    return { state, label, pending, acceptedInput, dispatchable, active, eligible, next, priority, openedBy, directLinks, decorate, summary, syncFilter, detail };
  }
  window.MessageBoxProgress = { create };
})();
