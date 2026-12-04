"use strict";
(() => {
  const ns = "http://www.w3.org/2000/svg";
  const cardWidth = 244, columnGap = 28, margin = 72, columns = 4;
  const svgElement = (tag, attrs = {}) => {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
    return element;
  };
  function text(parent, value, attrs) {
    const element = svgElement("text", attrs);
    element.textContent = value;
    parent.append(element);
  }
  function validate(plan) {
    if (!plan || !plan.meta || !Array.isArray(plan.tasks) || !plan.tasks.length ||
        !Array.isArray(plan.epics) || !Array.isArray(plan.requirements) || !Array.isArray(plan.decisions)) {
      throw new Error("Нет данных плана. Проверьте tasks-data.js рядом с index.html.");
    }
    const byId = new Map(plan.tasks.map(task => [task.id, task]));
    const epicIds = new Set(plan.epics.map(epic => epic.id));
    if (byId.size !== plan.tasks.length || epicIds.size !== plan.epics.length) {
      throw new Error("В данных плана повторяются ID задач или эпиков.");
    }
    for (const task of plan.tasks) {
      if (typeof task.id !== "string" || !task.id || typeof task.title !== "string" ||
          !task.title.trim() || !epicIds.has(task.epic) || !Array.isArray(task.dependencies) ||
          task.dependencies.some(id => !byId.has(id)) ||
          new Set(task.dependencies).size !== task.dependencies.length) {
        throw new Error("Некорректная задача, эпик или зависимость: " + task.id);
      }
    }
    return byId;
  }
  function ranks(tasks, byId) {
    const rank = new Map(), visiting = new Set();
    function visit(id) {
      if (rank.has(id)) return rank.get(id);
      if (visiting.has(id)) throw new Error("В зависимостях обнаружен цикл: " + id);
      visiting.add(id);
      const dependencies = byId.get(id).dependencies;
      const value = dependencies.length ? 1 + Math.max(...dependencies.map(visit)) : 0;
      visiting.delete(id);
      rank.set(id, value);
      return value;
    }
    tasks.forEach(task => visit(task.id));
    return rank;
  }
  function wrapTitle(value, measure) {
    const lines = [];
    let line = "";
    for (const word of value.trim().split(/\s+/u)) {
      const candidate = line ? line + " " + word : word;
      if (measure(candidate) <= cardWidth - 28) { line = candidate; continue; }
      if (line) { lines.push(line); line = ""; }
      for (const letter of word) {
        if (line && measure(line + letter) > cardWidth - 28) { lines.push(line); line = ""; }
        line += letter;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  function positionNodes(model) {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) throw new Error("Браузер не поддерживает измерение текста карты.");
    context.font = "600 13px system-ui";
    const measure = value => context.measureText(value).width;
    let y = 48, rowIndex = 0;
    for (let rank = 0; rank <= Math.max(...model.rank.values()); rank += 1) {
      const group = model.tasks.filter(task => model.rank.get(task.id) === rank);
      model.stages.push({ rank, y: y - 17, count: group.length });
      for (let offset = 0; offset < group.length; offset += columns) {
        const row = group.slice(offset, offset + columns);
        const titles = row.map(task => wrapTitle(task.title, measure));
        const height = Math.max(120, ...titles.map(lines => 64 + lines.length * 18));
        row.forEach((task, index) => model.positions.set(task.id, {
          x: margin + (columns - row.length) * (cardWidth + columnGap) / 2 + index * (cardWidth + columnGap),
          y, width: cardWidth, height, lines: titles[index], rank, row: rowIndex,
        }));
        y += height + 72;
        rowIndex += 1;
      }
    }
    model.height = y - 28;
  }
  function portPositions(card, neighbors, positions) {
    const ordered = [...neighbors].sort((a, b) => {
      const first = positions.get(a), second = positions.get(b);
      return first.x - second.x || first.row - second.row;
    });
    const spacing = (card.width - 16) / (ordered.length + 1);
    return new Map(ordered.map((id, index) => [id, card.x + 8 + (index + 1) * spacing]));
  }
  function route(edge, model, index) {
    const from = model.positions.get(edge.from), to = model.positions.get(edge.to);
    const sx = from.outputs.get(edge.to), sy = from.y + from.height;
    const tx = to.inputs.get(edge.from), ty = to.y;
    edge.long = to.row - from.row > 1;
    if (!edge.long) {
      const half = (ty - sy) / 2;
      return "M " + sx + " " + sy + " C " + sx + " " + (sy + half) + " " +
        tx + " " + (ty - half) + " " + tx + " " + ty;
    }
    // Long dependencies stay outside every card row; only their entry and exit cross a row gap.
    const laneOffset = 21 + index % 12 * 3;
    const lane = sx + tx < model.width ? laneOffset : model.width - laneOffset;
    return "M " + sx + " " + sy + " C " + sx + " " + (sy + 23) + " " + lane + " " +
      (sy + 15) + " " + lane + " " + (sy + 38) + " L " + lane + " " + (ty - 38) +
      " C " + lane + " " + (ty - 15) + " " + tx + " " + (ty - 23) + " " + tx + " " + ty;
  }
  function build(plan) {
    const byId = validate(plan);
    const model = {
      plan, tasks: plan.tasks, byId, rank: ranks(plan.tasks, byId), positions: new Map(), stages: [],
      children: new Map(plan.tasks.map(task => [task.id, []])), edges: [],
      width: margin * 2 + columns * cardWidth + (columns - 1) * columnGap, height: 0,
    };
    for (const task of model.tasks) for (const id of task.dependencies) {
      model.children.get(id).push(task.id);
      model.edges.push({ from: id, to: task.id });
    }
    positionNodes(model);
    for (const task of model.tasks) {
      const card = model.positions.get(task.id);
      card.inputs = portPositions(card, task.dependencies, model.positions);
      card.outputs = portPositions(card, model.children.get(task.id), model.positions);
    }
    model.edges.forEach((edge, index) => { edge.path = route(edge, model, index); });
    return model;
  }
  function markers(svg) {
    const defs = svgElement("defs");
    for (const [id, color] of [["arrow", "#8c99b0"], ["arrow-active", "#6553cb"],
      ["arrow-upstream", "#447ca8"], ["arrow-downstream", "#b57932"]]) {
      const marker = svgElement("marker", {
        id, viewBox: "0 0 8 8", refX: 8, refY: 4, markerWidth: 6, markerHeight: 6, orient: "auto",
      });
      marker.append(svgElement("path", { d: "M 0 0 L 8 4 L 0 8 z", fill: color }));
      defs.append(marker);
    }
    svg.append(defs);
  }
  function nodeElement(task, model, options) {
    const p = model.positions.get(task.id);
    const node = svgElement("g", {
      class: "graph-node node", "data-id": task.id, "data-rank": p.rank, tabindex: 0,
      role: "button", "aria-pressed": "false",
      "aria-label": task.id + ". " + task.title + ". " + options.status(task.status),
    });
    node.style.setProperty("--epic", options.color(task.epic));
    const title = svgElement("title");
    title.textContent = task.id + " · " + task.title + " · " + options.status(task.status);
    node.append(title, svgElement("rect", { class: "node-bg", x: p.x, y: p.y, width: p.width, height: p.height, rx: 9 }));
    node.append(svgElement("rect", { class: "node-strip", x: p.x, y: p.y + 9, width: 4, height: p.height - 18, rx: 2 }));
    text(node, task.id, { x: p.x + 14, y: p.y + 23, class: "node-id" });
    text(node, task.epic, { x: p.x + p.width - 14, y: p.y + 23, class: "node-epic", "text-anchor": "end" });
    p.lines.forEach((line, index) => text(node, line, { x: p.x + 14, y: p.y + 46 + index * 18, class: "node-title" }));
    text(node, options.status(task.status), { x: p.x + 14, y: p.y + p.height - 14, class: "node-status" });
    node.addEventListener("click", () => options.select(task.id));
    node.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      options.select(task.id, { move: true });
    });
    return node;
  }
  function render(model, options) {
    const svg = svgElement("svg", {
      id: "diagram", width: model.width, height: model.height, viewBox: "0 0 " + model.width + " " + model.height,
      role: "group", "aria-label": "Карта задач, всего " + model.tasks.length + ". Стрелка идёт от предпосылки к зависимой задаче.",
    });
    markers(svg);
    for (const stage of model.stages) {
      text(svg, "ЭТАП " + String(stage.rank + 1).padStart(2, "0"), { x: margin, y: stage.y, class: "rank-label" });
      svg.append(svgElement("line", { class: "rank-line", x1: margin + 78, x2: model.width - margin, y1: stage.y - 4, y2: stage.y - 4 }));
    }
    const edges = svgElement("g", { class: "edges", "aria-hidden": "true" });
    model.edges.forEach(edge => {
      edge.element = svgElement("path", {
        d: edge.path, class: "edge" + (edge.long ? " long" : ""), "data-from": edge.from,
        "data-to": edge.to, "marker-end": "url(#arrow)",
      });
      const title = svgElement("title");
      title.textContent = edge.from + " → " + edge.to;
      edge.element.append(title);
      edges.append(edge.element);
    });
    svg.append(edges);
    const nodes = new Map();
    [...model.tasks].sort((a, b) => model.rank.get(a.id) - model.rank.get(b.id))
      .forEach(task => { const node = nodeElement(task, model, options); nodes.set(task.id, node); svg.append(node); });
    document.getElementById("extent").replaceChildren(svg);
    return { svg, nodes, edges };
  }
  function camera(model, svg) {
    const viewport = document.getElementById("viewport"), extent = document.getElementById("extent");
    let scale = 1;
    function setScale(value, preserveCenter = true) {
      const cx = (viewport.scrollLeft + viewport.clientWidth / 2) / scale;
      const cy = (viewport.scrollTop + viewport.clientHeight / 2) / scale;
      scale = Math.max(.35, Math.min(1.8, value));
      svg.style.width = model.width * scale + "px";
      svg.style.height = model.height * scale + "px";
      extent.style.width = model.width * scale + "px";
      extent.style.height = model.height * scale + "px";
      document.getElementById("zoom-value").textContent = Math.round(scale * 100) + "%";
      document.getElementById("zoom-out").disabled = scale <= .35;
      document.getElementById("zoom-in").disabled = scale >= 1.8;
      if (preserveCenter) viewport.scrollTo(cx * scale - viewport.clientWidth / 2, cy * scale - viewport.clientHeight / 2);
    }
    function jump(id) {
      const p = model.positions.get(id);
      if (p) viewport.scrollTo({ left: (p.x + p.width / 2) * scale - viewport.clientWidth / 2,
        top: (p.y + p.height / 2) * scale - viewport.clientHeight / 2, behavior: "instant" });
    }
    function reset() {
      setScale(Math.max(.85, Math.min(1, (viewport.clientWidth - 24) / model.width)), false);
      viewport.scrollTo((model.width * scale - viewport.clientWidth) / 2, 0);
    }
    bindPan(viewport);
    viewport.addEventListener("keydown", event => {
      if (event.target !== viewport || event.ctrlKey || event.metaKey) return;
      if (["+", "=", "-"].includes(event.key)) { event.preventDefault(); setScale(scale + (event.key === "-" ? -.15 : .15)); }
      if (event.key === "Home" || event.key === "End") {
        event.preventDefault(); viewport.scrollTop = event.key === "Home" ? 0 : extent.offsetHeight;
      }
    });
    return { reset, jump, setScale, get scale() { return scale; },
      fit: () => setScale(Math.min(1.8, (viewport.clientWidth - 24) / model.width)) };
  }
  function bindPan(viewport) {
    let drag = null;
    viewport.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch" || event.button !== 0 || event.target.closest(".graph-node")) return;
      drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("dragging");
      viewport.focus({ preventScroll: true });
      event.preventDefault();
    });
    viewport.addEventListener("pointermove", event => {
      if (!drag) return;
      viewport.scrollLeft = drag.left + drag.x - event.clientX;
      viewport.scrollTop = drag.top + drag.y - event.clientY;
    });
    function stop() { drag = null; viewport.classList.remove("dragging"); }
    viewport.addEventListener("pointerup", stop);
    viewport.addEventListener("pointercancel", stop);
    viewport.addEventListener("lostpointercapture", stop);
  }
  window.MessageBoxGraph = { build, render, camera };
})();
