"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const append = (parent, tag, value, className) => {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = String(value);
    if (className) element.className = className;
    parent.append(element);
    return element;
  };
  const kindNames = { decision: "Решение", foundation: "Основа", migration: "Миграция",
    feature: "Функция", acceptance: "Приёмка", cutover: "Переключение" };
  const decisionNames = { open: "Открыто", proposed: "Предложено", confirmed: "Подтверждено" };
  const palette = ["#7160c7", "#447daf", "#198b83", "#b27932", "#b55a78",
    "#8e65b2", "#527d52", "#3c8397", "#9b784b", "#5368a9"];
  const shortEpics = ["Решения", "Фундамент", "Кабинеты", "Диалоги", "Провайдеры",
    "Медиа", "Интерфейс", "SDK / SSO", "Миграция", "Приёмка"];
  const plan = window.MESSAGEBOX_PLAN;
  let model, progress;
  try {
    if (!window.MessageBoxGraph) throw new Error("Не загружен graph-layout.js. Проверьте файлы рядом с index.html.");
    model = window.MessageBoxGraph.build(plan);
    if (!window.MessageBoxProgress) throw new Error("Не загружен task-status.js. Проверьте файлы дашборда.");
    progress = window.MessageBoxProgress.create(plan);
  } catch (error) {
    $("error").textContent = error instanceof Error ? error.message : "Не удалось построить граф.";
    $("error").hidden = false;
    return;
  }
  const epics = [...plan.epics].sort((a, b) => a.order - b.order);
  const epicMap = new Map(epics.map((epic, index) => [epic.id, { ...epic, color: palette[index % palette.length] }]));
  const status = progress.label;
  const color = id => epicMap.get(id).color;
  let selected = null, matches = [], matchIndex = -1, camera;
  const picture = window.MessageBoxGraph.render(model, { color, status, select: selectTask });

  function closure(id, direction) {
    const seen = new Set(), queue = [id];
    while (queue.length) {
      for (const next of direction(queue.pop())) {
        if (!seen.has(next)) { seen.add(next); queue.push(next); }
      }
    }
    return seen;
  }
  function relations() {
    if (!selected) return { before: new Set(), after: new Set(), related: new Set() };
    const before = $("chain").checked ? closure(selected, id => model.byId.get(id).dependencies) :
      new Set(model.byId.get(selected).dependencies);
    const after = $("chain").checked ? closure(selected, id => model.children.get(id)) :
      new Set(model.children.get(selected));
    return { before, after, related: new Set([selected, ...before, ...after]) };
  }
  function hasFilters() {
    return Boolean($("search").value.trim() || $("epic-filter").value || $("status-filter").value);
  }
  function filterMatches(task) {
    const query = $("search").value.trim().toLocaleLowerCase("ru");
    return (!query || (task.id + " " + task.title).toLocaleLowerCase("ru").includes(query)) &&
      (!$("epic-filter").value || task.epic === $("epic-filter").value) &&
      (!$("status-filter").value || progress.state(task) === $("status-filter").value);
  }
  function paintNodes(links) {
    const epic = $("epic-filter").value, found = new Set(matches);
    const filtered = hasFilters();
    picture.nodes.forEach((node, id) => {
      const epicMatch = Boolean(epic && model.byId.get(id).epic === epic);
      node.classList.toggle("selected", id === selected);
      node.classList.toggle("related", links.related.has(id) && id !== selected);
      node.classList.toggle("upstream", links.before.has(id));
      node.classList.toggle("downstream", links.after.has(id));
      node.classList.toggle("match", found.has(id));
      node.classList.toggle("epic-match", epicMatch);
      node.classList.toggle("dim", id !== selected && (filtered ? !filterMatches(model.byId.get(id)) : Boolean(selected && !links.related.has(id))));
      node.setAttribute("aria-pressed", String(id === selected));
    });
    progress.syncFilter();
    document.querySelectorAll(".legend button").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.epic === epic)));
  }
  function paintEdges(links) {
    const before = new Set([selected, ...links.before]), after = new Set([selected, ...links.after]);
    for (const edge of model.edges) {
      const upstream = Boolean(selected && ($("chain").checked ?
        before.has(edge.from) && before.has(edge.to) : edge.to === selected));
      const downstream = Boolean(selected && ($("chain").checked ?
        after.has(edge.from) && after.has(edge.to) : edge.from === selected));
      const active = upstream || downstream;
      const outsideFilter = hasFilters() && !filterMatches(model.byId.get(edge.from)) && !filterMatches(model.byId.get(edge.to));
      edge.element.classList.toggle("active", active);
      edge.element.classList.toggle("upstream", upstream);
      edge.element.classList.toggle("downstream", downstream);
      edge.element.classList.toggle("dim", Boolean(selected ? !active : outsideFilter));
      if (active) picture.edges.append(edge.element);
    }
  }
  function paint() {
    const links = relations();
    paintNodes(links);
    paintEdges(links);
    $("center").disabled = !selected;
    $("selection-info").textContent = selected ? selected + " · " + links.before.size +
      " предшеств. · " + links.after.size + " последов. · " + ($("chain").checked ? "Вся цепочка" : "Прямые связи") :
      $("epic-filter").value ? "Подсвечен " + $("epic-filter").value + " · Все задачи и связи сохранены" :
      "Выберите задачу, чтобы увидеть её прямые связи";
  }
  function heading(parent, value) { append(parent, "h3", value, "section-title"); }
  function values(parent, label, items, className) {
    heading(parent, label);
    if (!Array.isArray(items) || !items.length) { append(parent, "p", "Не указано", "muted"); return; }
    const list = append(parent, "ul", undefined, className);
    items.forEach(value => append(list, "li", value));
  }
  function dependencies(panel, label, ids, empty) {
    heading(panel, label + " · " + ids.length);
    const list = append(panel, "div", undefined, "dependency-list");
    if (!ids.length) append(list, "span", empty, "empty");
    for (const id of ids) {
      const dependency = model.byId.get(id);
      const title = id + " · " + dependency.title + " · " + status(progress.state(dependency));
      const button = append(list, "button", id + " · " + status(progress.state(dependency)));
      button.dataset.status = progress.state(dependency);
      button.type = "button";
      button.title = title;
      button.setAttribute("aria-label", title);
      button.addEventListener("click", () => selectTask(id, { move: true, focus: true }));
    }
  }
  function materialLinks(panel) {
    const links = append(panel, "div", undefined, "materials");
    for (const [name, path] of [["ТЗ ↗", "../specification.md"], ["Аудит ↗", "../audit-summary.md"], ["Исходный план ↗", "../tasks.json"]]) {
      const link = append(links, "a", name); link.href = path;
    }
  }
  function notice(panel) {
    const message = plan.meta.implementationAuthorized === true ?
      "Статусы обновляет координатор по фактическому ходу работы. Отдельные согласования указаны в задачах." :
      "Сейчас этап планирования. Разработка продукта ещё не разрешена. Подготовка описаний не означает выполнение задач.";
    append(panel, "div", message, "notice");
  }
  function renderWelcome() {
    const panel = $("detail"); panel.replaceChildren();
    const top = append(panel, "div", undefined, "panel-top");
    append(top, "b", "КАРТА ЗАВИСИМОСТЕЙ"); append(top, "span", "Только чтение");
    append(panel, "h2", "Выберите задачу на карте");
    append(panel, "p", "Здесь появятся полное описание, критерии приёмки и переходы к связанным задачам.", "muted");
    heading(panel, "Как читать карту");
    append(panel, "p", "Работы идут сверху вниз. Каждый этап начинается после своих предпосылок. Это порядок зависимостей, а не календарный срок.");
    append(panel, "p", "Цвет полосы обозначает эпик, цветная метка — статус выполнения. Нажмите карточку: синим выделятся входящие связи, охрой — исходящие. Остальная карта станет тише.");
    append(panel, "p", "«Вся цепочка» покажет всех предшественников и последователей. Поиск по ID или названию переносит к результату; ↑ и ↓ переключают совпадения.");
    append(panel, "p", "Счётчики показывают весь план. Нажмите статус, чтобы подсветить задачи; поиск, эпик и статус работают совместно. Ожидание зависимостей рассчитывается по незавершённым предшественникам.");
    heading(panel, "Навигация");
    append(panel, "p", "Прокручивайте карту или перетаскивайте фон. Tab — переход между задачами, Enter / пробел — выбор. В фокусе карты: + / − — масштаб, Home / End — начало и конец.");
    notice(panel); materialLinks(panel);
  }
  function extraDetails(panel, task) {
    const extra = append(panel, "details");
    append(extra, "summary", "Требования, область изменений и решения");
    const requirements = (task.requirements || []).map(id => {
      const item = plan.requirements.find(requirement => requirement.id === id);
      return item ? id + " — " + item.title : id;
    });
    values(extra, "Требования", requirements);
    values(extra, "Область изменений", task.scope);
    heading(extra, "Возможности V3"); append(extra, "p", (task.capabilities || []).join(" · ") || "Не указано");
    const decisions = plan.decisions.filter(item => item.task === task.id || (item.blocks || []).includes(task.id));
    if (decisions.length) values(extra, "Связанные решения", decisions.map(item =>
      item.id + " · " + item.title + " · " + (decisionNames[item.status] || item.status)));
  }
  function renderDetail() {
    if (!selected) { renderWelcome(); return; }
    const task = model.byId.get(selected), epic = epicMap.get(task.epic), panel = $("detail");
    panel.replaceChildren();
    const top = append(panel, "div", undefined, "panel-top");
    append(top, "b", task.id);
    const badge = append(top, "span", status(progress.state(task)), "status-badge");
    badge.dataset.status = progress.state(task);
    append(panel, "h2", task.title);
    const tag = append(panel, "span", epic.id + " · " + epic.title, "tag");
    tag.style.setProperty("--epic", epic.color);
    append(panel, "p", (kindNames[task.kind] || task.kind) + " · " + task.priority + " · Оценка " + task.effort, "muted");
    progress.detail(panel, task);
    heading(panel, "Что делаем"); append(panel, "p", task.summary || "Описание не указано.");
    dependencies(panel, "Сначала необходимо", task.dependencies, "Нет предшествующих задач");
    dependencies(panel, "Что открывает дальше", model.children.get(task.id), "Нет зависимых задач");
    values(panel, "Целевая приёмка", task.acceptance, "acceptance");
    if (task.decisionGate) append(panel, "p", "Точка согласования: требуется отдельное решение владельца.", "muted");
    if (typeof task.file === "string" && /^\.\.\/tasks\/[A-Za-z0-9_-]+\.md$/u.test(task.file)) {
      const link = append(panel, "a", "Полное описание " + task.id + " ↗", "doc-link");
      link.href = task.file; link.target = "_blank"; link.rel = "noopener";
    }
    extraDetails(panel, task); notice(panel); materialLinks(panel);
    panel.scrollTop = 0;
  }
  function selectTask(id, options = {}) {
    if (!model.byId.has(id)) return;
    selected = id; renderDetail(); paint();
    if (options.move) camera.jump(id);
    if (options.focus) picture.nodes.get(id).focus({ preventScroll: true });
  }
  function searchSummary() {
    const filtered = hasFilters();
    $("result-count").textContent = filtered ? matches.length ?
      "Найдено " + matches.length + " · " + (matchIndex + 1) + " / " + matches.length : "Ничего не найдено" : "";
    $("result-count").classList.toggle("no-results", Boolean(filtered && !matches.length));
    $("search-prev").disabled = !matches.length; $("search-next").disabled = !matches.length;
  }
  function nextMatch(step) {
    if (!matches.length) return;
    matchIndex = (matchIndex + step + matches.length) % matches.length;
    selectTask(matches[matchIndex], { move: true }); searchSummary();
  }
  function search() {
    matches = hasFilters() ? model.tasks.filter(filterMatches).map(task => task.id) : [];
    selected = null; matchIndex = -1;
    if (matches.length) nextMatch(1); else { renderWelcome(); paint(); searchSummary(); }
  }
  function chooseEpic(id) {
    $("epic-filter").value = id;
    search();
  }
  function chooseStatus(value) {
    $("status-filter").value = value;
    search();
  }
  function renderEpics() {
    epics.forEach((epic, index) => {
      const option = append($("epic-filter"), "option", epic.id + " · " + epic.title); option.value = epic.id;
      const button = append($("epics"), "button");
      button.type = "button"; button.dataset.epic = epic.id; button.title = epic.title + " — подсветить, не скрывая связи";
      button.setAttribute("aria-pressed", "false"); button.style.setProperty("--epic", color(epic.id));
      append(button, "i").setAttribute("aria-hidden", "true");
      append(button, "span", epic.id + " " + (shortEpics[index] || epic.title));
      button.addEventListener("click", () => chooseEpic($("epic-filter").value === epic.id ? "" : epic.id));
    });
  }
  function reset() {
    selected = null; matches = []; matchIndex = -1;
    $("search").value = ""; $("epic-filter").value = ""; $("status-filter").value = ""; $("chain").checked = false;
    renderWelcome(); paint(); searchSummary(); camera.reset();
  }
  function bindControls() {
    $("search").addEventListener("input", search);
    $("search-form").addEventListener("submit", event => { event.preventDefault(); nextMatch(1); });
    $("search-prev").addEventListener("click", () => nextMatch(-1));
    $("search").addEventListener("keydown", event => {
      if (event.key === "Enter" && event.shiftKey) { event.preventDefault(); nextMatch(-1); }
    });
    $("epic-filter").addEventListener("change", () => chooseEpic($("epic-filter").value));
    $("status-filter").addEventListener("change", () => chooseStatus($("status-filter").value));
    $("refresh-status").addEventListener("click", () => window.location.reload());
    $("chain").addEventListener("change", paint);
    $("zoom-in").addEventListener("click", () => camera.setScale(camera.scale + .15));
    $("zoom-out").addEventListener("click", () => camera.setScale(camera.scale - .15));
    $("fit").addEventListener("click", () => camera.fit());
    $("start").addEventListener("click", () => selectTask(model.tasks[0].id, { move: true }));
    const finalTask = [...model.tasks].sort((a, b) => model.rank.get(b.id) - model.rank.get(a.id))[0];
    $("finish").addEventListener("click", () => selectTask(finalTask.id, { move: true }));
    $("center").addEventListener("click", () => camera.jump(selected));
    $("reset").addEventListener("click", reset);
  }
  for (const [count, label] of [[model.tasks.length, "задачи"], [model.edges.length, "связи"], [epics.length, "эпиков"]]) {
    const stat = append($("stats"), "span"); append(stat, "b", count); append(stat, "span", label);
  }
  progress.decorate(picture.nodes); progress.summary(chooseStatus);
  renderEpics(); renderWelcome(); bindControls();
  $("toolbar").hidden = false; $("dashboard").hidden = false;
  camera = window.MessageBoxGraph.camera(model, picture.svg);
  camera.reset(); paint();
})();
