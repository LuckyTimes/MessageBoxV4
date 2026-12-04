"use strict";
(() => {
  function remainingWaves(model) {
    const levels = new Map(), waves = [];
    function level(id) {
      const task = model.byId.get(id);
      if (task.status === "done") return 0;
      if (!levels.has(id)) levels.set(id, 1 + Math.max(0, ...task.dependencies.map(level)));
      return levels.get(id);
    }
    for (const task of model.tasks) {
      if (task.status === "done") continue;
      const index = level(task.id) - 1;
      (waves[index] ||= []).push(task);
    }
    return waves;
  }

  function renderShortcuts(bar, progress, { append, select }) {
    if (!progress.next.length) return;
    append(bar, "span", "Ближайшие задачи");
    for (const task of progress.next) {
      const button = append(bar, "button", task.id);
      button.type = "button";
      button.title = task.title;
      button.setAttribute("aria-label", task.id + " · " + task.title);
      button.addEventListener("click", () => select(task.id, { move: true, panelFocus: true }));
    }
    bar.hidden = false;
  }

  function renderCatalog(panel, model, progress, { append, select, filter, dependencies }) {
    const tasks = model.tasks.filter(filter).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
    panel.replaceChildren();
    const total = model.tasks.length;
    const count = tasks.length === total ? total : tasks.length + " из " + total;
    append(panel, "h2", "Все задачи · " + count);
    if (!tasks.length) {
      append(panel, "p", "По выбранным условиям задач нет.", "muted");
      return;
    }
    const list = append(panel, "ol", undefined, "catalog-list");
    list.id = "task-catalog";
    for (const task of tasks) {
      const row = append(list, "li");
      row.dataset.task = task.id;
      const button = append(row, "button", undefined, "catalog-task");
      button.type = "button";
      const top = append(button, "span", undefined, "catalog-meta");
      append(top, "strong", task.id);
      const state = progress.state(task);
      append(top, "span", progress.label(state), "status-badge").dataset.status = state;
      append(button, "span", task.title, "catalog-title");
      button.addEventListener("click", () => select(task.id, { move: true, panelFocus: true }));
      const links = append(row, "details", undefined, "catalog-links");
      append(links, "summary", "Предшественники · " + task.dependencies.length +
        " / Зависимые задачи · " + model.children.get(task.id).length);
      links.addEventListener("toggle", () => {
        if (!links.open || links.childElementCount > 1) return;
        dependencies(links, task, "in");
        dependencies(links, task, "out");
      });
    }
  }

  function reviewDetails(panel, task, progress, append) {
    const review = task.execution?.readinessReview;
    if (!review || !progress.dispatchable(task)) return;
    const box = append(panel, "section", undefined, "readiness-review");
    append(box, "h3", "Входы для полного выполнения проверены", "section-title");
    append(box, "p", review.basis);
    append(box, "p", review.remaining);
    const link = append(box, "a", "Проверка от " + review.date + " ↗");
    link.href = review.source;
  }

  function render(panel, model, progress, { append, select }) {
    function taskButton(parent, task, showImpact = false) {
      const button = append(parent, "button", undefined, "queue-task");
      button.type = "button";
      button.dataset.task = task.id;
      const state = progress.state(task);
      button.title = progress.label(state);
      append(button, "strong", task.id);
      const body = append(button, "span");
      append(body, "span", task.title);
      if (showImpact) {
        const opened = progress.openedBy([task]);
        const label = opened.length ? "Сразу откроет " + opened.map(item => item.id).join(", ") :
          "Для следующих задач нужны и другие входы";
        append(body, "small", label + " · Прямых связей " + progress.directLinks([task]));
        button.classList.toggle("priority", progress.priority(task));
      }
      button.addEventListener("click", () => select(task.id, { move: true }));
      return button;
    }
    function disclosure(label) {
      const section = append(panel, "details");
      append(section, "summary", label);
      return section;
    }
    panel.replaceChildren();
    append(panel, "h2", "Очередь выполнения");
    const { active, eligible, next } = progress;
    if (active.length) {
      append(panel, "h3", "Сейчас в работе · " + active.length, "section-title");
      const list = append(panel, "div", undefined, "queue-list");
      list.id = "active-tasks";
      active.forEach(task => taskButton(list, task));
    }
    const reviewed = next.length > 0 && next.every(progress.priority);
    append(panel, "h3", reviewed ? "Сделать в первую очередь" : "Ближайшая выдача", "section-title");
    if (reviewed) {
      const opened = progress.openedBy(next).length;
      append(panel, "p", "Входы проверены. Новых задач для старта — " + opened +
        ", снятых прямых зависимостей — " + progress.directLinks(next) + ".", "priority-summary");
    }
    const primary = append(panel, "div", undefined, "queue-list");
    primary.id = "next-tasks";
    if (model.plan.meta.ownerPause) append(primary, "p", "Выдача приостановлена владельцем.", "muted");
    else if (!eligible.length) append(primary, "p", "Сейчас нет доступных задач.", "muted");
    else if (!next.length) append(primary, "p", "Все места заняты.", "muted");
    next.forEach(task => taskButton(primary, task, true));
    if (eligible.length > next.length) {
      const others = disclosure("Другие доступные задачи · " + (eligible.length - next.length));
      const list = append(others, "div", undefined, "queue-list");
      list.id = "other-eligible";
      eligible.slice(next.length).forEach(task => taskButton(list, task, true));
    }

    const blocked = model.tasks.filter(task => ["blocked", "awaiting_decision"].includes(task.status));
    const limit = model.plan.meta.currentExecutionPolicy?.maxConcurrent;
    const freeSlot = !Number.isInteger(limit) || active.length < limit;
    const primaryBlockers = !eligible.length && freeSlot && !model.plan.meta.ownerPause
      ? blocked.filter(task => task.dependencies.every(id => model.byId.get(id).status === "done"))
        .map(task => ({ task, opens: progress.openedBy([task]).length, links: progress.directLinks([task]) }))
        .sort((a, b) => b.opens - a.opens || b.links - a.links || a.task.id.localeCompare(b.task.id))
        .map(item => item.task)
      : [];
    if (primaryBlockers.length) {
      append(panel, "h3", "Что разблокирует очередь", "section-title");
      const list = append(panel, "div", undefined, "queue-list");
      list.id = "blocking-inputs";
      for (const task of primaryBlockers) {
        const row = append(list, "div");
        taskButton(row, task, true);
        if (task.progress?.note) append(row, "p", task.progress.note, "blocker-note");
      }
    }
    const otherBlockers = blocked.filter(task => !primaryBlockers.includes(task));
    if (otherBlockers.length) {
      const section = disclosure("Требуют отдельного решения или входа · " + otherBlockers.length);
      for (const task of otherBlockers) {
        taskButton(section, task);
        if (task.progress?.note) append(section, "p", task.progress.note, "muted");
      }
    }
    const outstanding = model.tasks.filter(task => task.status !== "done");
    const operations = outstanding.filter(task => task.explicitLaterAuthorization && task.execution?.authorized === false);
    if (operations.length) {
      const section = disclosure("Боевые задачи владельца · " + operations.length);
      const list = append(section, "div", undefined, "queue-list");
      operations.forEach(task => taskButton(list, task));
    }
    const waves = remainingWaves(model);
    if (waves.length) {
      const section = disclosure("Порядок оставшихся задач · " + outstanding.length);
      section.id = "remaining-order";
      append(section, "p", "На одном этапе нет зависимостей между задачами. Каждую ветку можно продолжить, как только закрыты её собственные входы.", "muted");
      waves.forEach((tasks, index) => {
        append(section, "h3", "Этап " + (index + 1), "section-title");
        const list = append(section, "div", undefined, "dependency-list");
        for (const task of tasks) {
          const button = append(list, "button", task.id);
          button.type = "button";
          button.dataset.task = task.id;
          button.dataset.status = progress.state(task);
          const title = task.id + " · " + task.title + " · " + progress.label(button.dataset.status);
          button.title = title;
          button.setAttribute("aria-label", title);
          button.addEventListener("click", () => select(task.id, { move: true }));
        }
      });
    }
  }
  window.MessageBoxQueue = { render, renderCatalog, renderShortcuts, reviewDetails };
})();
