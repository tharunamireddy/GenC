"use strict";
const $ = (s) => document.querySelector(s);
const icons = {
  fork: "M6 4v16M6 12c8 0 12 0 12-7M3 4a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  tree: "M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4",
  keyboard:
    "M2 5h20v14H2zM5 9h.2M9 9h.2M13 9h.2M17 9h.2M5 12h.2M9 12h.2M13 12h.2M17 12h.2M8 15.5h8",
  sun: "M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
  moon: "M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z",
  help: "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2q-2 1-2 2.8M12 17h.1",
  split: "M3 4h18v16H3zM12 4v16",
  pen: "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4",
  copy: "M9 9h12v12H9zM15 6V3H3v12h3",
  code: "M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  expand: "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5",
  vars: "M8 3Q5 3 5 7v2q0 3-3 3 3 0 3 3v2q0 4 3 4M16 3q3 0 3 4v2q0 3 3 3-3 0-3 3v2q0 4-3 4M9 9l6 6m0-6-6 6",
  stack: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  bulb: "M9 18h6c0-4 4-4 4-9a7 7 0 1 0-14 0c0 5 4 5 4 9M10 21h4",
  brain:
    "M12 5a4 4 0 0 0-8 1q-4 4-1 8-1 5 4 5 3 4 5 0V5a4 4 0 0 1 8 1q4 4 1 8 1 5-4 5-3 4-5 0M7 10q4 0 5-4M17 14q-4 0-5 4",
  history: "M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v6l4 2",
  reset: "M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7",
  prev: "M6 5v14M18 5L9 12l9 7z",
  next: "M18 5v14M6 5l9 7-9 7z",
  end: "M3 6l8 6-8 6zM12 6l8 6-8 6z",
  play: "M6 4l13 8-13 8z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  speed: "M3 18a10 10 0 1 1 18 0H3zM12 14l5-6",
  close: "M6 6l12 12M6 18L18 6",
};
function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${["play", "pause"].includes(name) ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const dialog = $("dialog"),
  slider = $("#progress"),
  play = $("#play");
let current, sampleIndex, language = "python";
const languages = {python:"Python 3",java:"Java",cpp:"C++17"};
let nums = [1, 2, 3],
  data = [5, 3, 7, 2, 4, 6, 8],
  options = { k: 3, p: 2, q: 4 };
let mode = "loop",
  runs = [],
  index = 0,
  max = 0,
  timer;
const isSubset = (key) => ["loop","choice","compare"].includes(key);
const at = (r, i = index) => r.steps[Math.min(i, r.steps.length - 1)];
const escapeHTML = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function highlight(line) {
  return escapeHTML(line).replace(/\b(\w+)\b/g, (word, _, i, s) => {
    const cls =
      /^(if|while|and|or|not|in|for|return|def|from|import|True|False|None|else|elif|continue|nonlocal|class|public|private|int|boolean|bool|long|char|void|new|auto|true|false|null|nullptr|using|namespace|include|const)$/.test(
        word,
      )
        ? "kw"
        : /^\d+$/.test(word)
          ? "digit"
          : s[i - 1] === "."
            ? "meth"
            : s[i + word.length] === "("
              ? "fun"
              : "";
    return cls ? `<span class="${cls}">${word}</span>` : word;
  });
}
function panel(r) {
  const intro =
    r.key === "loop"
      ? "<b>For Loop</b> · Save every call. An exhausted range ends the branch."
      : "<b>Include / Exclude</b> · Save only leaves when i reaches the list length.";
  return `<div class="view">
 ${mode === "compare" ? '<div class="summary">' + intro + "</div>" : ""}
 <article><div class="head">${icon("code")}<select class="language" aria-label="Solution language">${Object.entries(languages).map(([key,name])=>'<option value="'+key+'"'+(key===language?' selected':'')+'>'+name+'</option>').join("")}</select><button title="Copy ${languages[language]} code" class="copy">${icon("copy", 16)}</button></div>
 <div class="source"><code>${r.code
   .split("\n")
   .map(
     (line, i) =>
       `<div class="ln"><span class="num">${i + 1}</span>${highlight(line)}</div>`,
   )
   .join("")}</code></div>
 <div class="foot"><span>${languages[language]}</span><span class="loc"></span></div></article>
 <article class="graph"><div class="head">${icon("tree")}${r.sample ? escapeHTML(r.topic) : r.subset ? "Recursion Tree" : "Binary Tree"}
 <div class="zoom"><button title="Zoom out">${icon("minus", 15)}</button><button title="Reset zoom">100%</button><button title="Zoom in">${icon("plus", 15)}</button></div>
 <button class="expand" title="Expand or restore visualization">${icon("expand", 16)}</button></div>
 <div class="activity"></div><div class="viewport"></div>
 <div class="legend">${Object.entries(r.sample && !r.nodes ? diagramLegend(r) : {
   blue: "Active",
   green: "Visited",
   orange: "Returning",
   purple: "Result",
   ...(r.subset ? {} : { dim: "Unvisited" }),
   ...(r.key === "valid" ? { red: "Invalid" } : {}),
 })
   .map(([c, t]) => `<span style="--c:var(--${c})">${t}</span>`)
   .join("")}</div></article>
 <aside><article><div class="head">${icon("vars")}Variables</div><div class="vars"></div></article>
 <article><div class="head">${icon("stack")}Call Stack<span class="badge"></span></div><div class="stack"></div></article></aside></div>`;
}
function load(key, start = 0) {
  const sub = isSubset(key), item = examples[key];
  let next;
  try {
    next = item ? [sampleRun(key, sampleIndex)] : (key === "compare" ? ["loop", "choice"] : [key]).map((k) =>
      trace(k, sub ? nums : data, options),
    );
  } catch (e) {
    edit(key, e.message);
    return;
  }
  pause();
  mode = key;
  runs = next.map(run=>localizeRun(run,language));
  for (const id of ["loop", "choice", "compare"]) {
    $("#"+id).classList.toggle("on", id===key);
    $("#"+id).setAttribute("aria-pressed", id===key);
  }
  $("#title").textContent = questions.get(current).title;
  $("#modes").hidden = !sub;
  $("#edit").hidden = !!item;
  const sample = $("#sample");
  sample.hidden = !item;
  if (item) {
    sample.replaceChildren(...item.examples.map((e,i)=>new Option("Example "+(i+1)+" · "+e.inputs.map(x=>JSON.stringify(x)).join(", "),i)));
    sample.value = sampleIndex;
  }
  $("#edit").innerHTML =
    "Input <code>" +
    fmt(sub ? nums : data) +
    (key === "kth"
      ? "  k=" + options.k
      : key === "lca"
        ? "  p=" + options.p + "  q=" + options.q
        : "") +
    "</code>" +
    icon("pen", 15);
  max = slider.max = Math.max(...runs.map((r) => r.steps.length)) - 1;
  index = start;
  $("#views").classList.toggle("dual", runs.length > 1);
  $("#views").innerHTML = runs.map(panel).join("");
  runs.forEach((r, j) => {
    const el = (r.el = document.querySelectorAll(".view")[j]);
    r.zoom = 1;
    el.querySelector(".language").onchange = e => {
      language = e.target.value;
      const zooms = runs.map(run=>run.zoom);
      load(mode,index);
      runs.forEach((run,i)=>{run.zoom=zooms[i];draw(run);});
      runs[j].el.querySelector(".language").focus({preventScroll:true});
    };
    el.querySelector(".copy").onclick = async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(r.code);
        btn.textContent = "Copied";
        setTimeout(() => (btn.innerHTML = icon("copy", 16)), 1300);
      } catch {
        modal(
          "Select and copy "+languages[language],
          "<pre>" + escapeHTML(r.code) + "</pre>",
        );
      }
    };
    el.querySelectorAll(".zoom button").forEach(
      (b, i) =>
        (b.onclick = () => {
          r.zoom =
            i === 1 ? 1 : Math.max(0.4, Math.min(2.4, r.zoom + (i - 1) * 0.2));
          draw(r);
        }),
    );
    el.querySelector(".expand").onclick = () => {
      el.querySelector(".graph").classList.toggle("full");
      draw(r);
    };
    el.querySelector(".viewport").onclick = (e) => {
      const btn = e.target.closest("[data-node]");
      if (!btn) return;
      const id = +btn.dataset.node,
        n = r.nodes[id],
        first = r.steps.findIndex((s) => s.id === id);
      const end = r.steps.findIndex((s) => s.id === id && s.ret !== undefined);
      modal(
        "Inspect " + n.label,
        `<p>${n.arg || "Node " + n.label} · Depth ${n.depth}</p>` +
          (first < 0
            ? "This execution skips the node."
            : `<button data-step="${first}">First active · Step ${first + 1}</button>`) +
          (end < 0
            ? ""
            : `<button data-step="${end}">Return ${fmt(r.steps[end].ret)} · Step ${end + 1}</button>`),
      );
    };
  });
  render();
}
// Arrange leaves in trace order, then center each parent over its children.
function setupView(s) {
  const cells = s.vars.nums
    .map((num, i) => `<div><small>[${i}]</small><strong>${num}</strong></div>`)
    .join("");
  const labels = [
    "Enter subsets(nums)",
    "Create res",
    "Create path",
    "Define backtrack",
    "Call backtrack(0)",
  ];
  const i = [1, 2, 3, 5].indexOf(s.traceLine ?? s.line);
  const stage = i === -1 ? 4 : i;
  return `<div class="setup"><code>nums</code><div class="cells">${cells || "[]"}</div>
  <div class="milestones">${labels.map((text, j) => `<div class="${j === stage ? "here" : j < stage ? "past" : ""}"><span>${j < stage ? "✓" : j + 1}</span>${text}</div>`).join("")}</div></div>`;
}
function describeChange(s, prev, r) {
  const caller = s.frames.at(-1);
  let action = "",
    detail = "",
    tone = s.kind;
  if (s.ret !== undefined) {
    action = "Return";
    detail =
      (Array.isArray(s.ret)
        ? "res · " + s.ret.length + " entries"
        : fmt(s.ret)) +
      " → " +
      (s.frames.at(-2)?.name ?? "finished");
  } else if (!prev || s.frames.length > prev.frames.length) {
    action = "Enter";
    detail = caller.name;
  } else {
    const resumed = s.frames.length < prev.frames.length;
    const changed = Object.keys(s.vars).filter(
      (k) => JSON.stringify(prev.vars[k]) !== JSON.stringify(s.vars[k]),
    );
    const key = [
      "path",
      "res",
      "queue",
      "stack",
      "level",
      "left",
      "right",
      "k",
      "i",
      "root",
      "node",
      "_",
    ].find((k) => changed.includes(k));
    if (resumed) {
      action = "Resume " + caller.name;
      tone = "return";
    }
    if (key) {
      const before = prev.vars[key],
        after = s.vars[key];
      if (!action) action = key;
      const prefix = action === key ? "" : key + " ";
      detail =
        prefix +
        (key === "res" && after.length
          ? "save " + fmt(after.at(-1)) + " · " + after.length + " total"
          : (before === undefined ? "= " : fmt(before) + " → ") + fmt(after));
    } else {
      if (!action)
        action = s.kind === "invalid" ? "Violation" : "Line " + s.line;
      detail = r.code.split("\n")[s.line - 1].trim();
    }
  }
  return `<b class="${tone}">${escapeHTML(action)}</b><code>${escapeHTML(detail)}</code>`;
}
function draw(r) {
  const el = r.el,
    box = el.querySelector(".viewport"),
    s = at(r),
    nodes = r.nodes;
  const prior = index > 0 ? at(r, index - 1) : null;
  const activity = el.querySelector(".activity");
  if (r.sample && !nodes) return drawSample(r,s,box,activity,prior);
  if (r.sample) activity.innerHTML = diagramCaptionHTML(r,s);
  else activity.innerHTML = describeChange(s, prior, r);
  if (r.sample && !s.nodeCount) {
    const root = nodes[0];
    box.innerHTML = '<div class="diagram"><div class="tree-seed"><b>'+escapeHTML(root.label)+'</b>Starting path</div></div>';
    return;
  }
  if (r.subset && !s.nodeCount) {
    box.innerHTML = setupView(s);
    return;
  }
  const w = box.clientWidth,
    h = box.clientHeight;
  if (!w || !h) return;

  el.querySelector(".zoom button:nth-child(2)").textContent =
    Math.round(r.zoom * 100) + "%";
  const kids = nodes.map(() => []);
  for (let n of nodes) if (n.parent != null) kids[n.parent].push(n);
  let leaves = 0;
  function place(n) {
    const list = kids[n.id];
    list.forEach(place);
    n.u = list.length ? (list[0].u + list.at(-1).u) / 2 : leaves++;
  }
  if (nodes.length) place(nodes[0]);
  const depth = Math.max(1, ...nodes.map((n) => n.depth));
  const compact =
    r.key === "loop" &&
    nodes.length === 8 &&
    r.steps[0].vars.nums.every((x) => x >= 0 && x <= 9);
  const spacing = r.subset
    ? Math.max(88, ...nodes.map((n) => n.label.length * 9 + 32))
    : 86;
  const fit = Math.min(
    1,
    Math.max(0.63, Math.min(w / (leaves * spacing), h / (depth * 88 + 105))),
  );
  const scale = r.zoom * fit;
  const W = Math.max(w / scale, leaves * spacing),
    H = Math.max(h / scale, depth * 88 + 105);
  const chain = new Set();
  for (let n = nodes[s.id ?? s.frames.at(-2)?.id]; n; n = nodes[n.parent])
    chain.add(n.id);
  let paths = "",
    labels = "",
    html = "",
    motion = "";
  for (let n of nodes) {
    let { id, parent, edge } = n;
    if (id >= s.nodeCount) continue;
    const entering = r.subset && id >= (prior?.nodeCount ?? 0);
    n.x =
      W *
      (compact
        ? [0.5, 0.225, 0.14, 0.14, 0.388, 0.55, 0.68, 0.84][id]
        : (n.u + 0.5) / leaves);
    n.y = nodes.length === 1 ? H / 2 : 44 + (n.depth * (H - 106)) / depth;
    const a = nodes[parent],
      active = s.id === id,
      bad = s.visited[id] === "bad",
      complete = id in s.done;
    const state = bad
      ? "bad"
      : active
        ? "live " + s.kind
        : complete || s.visited[id]
          ? "seen"
          : chain.has(id)
            ? "branch"
            : "";
    if (a) {
      const hot = chain.has(id);
      const color = hot
        ? active && s.kind === "return"
          ? "orange"
          : "blue"
        : complete
          ? "green"
          : "wire";
      const mid = (n.y + a.y) / 2;
      paths += `<path d="M${a.x} ${a.y} C${a.x} ${mid + 9} ${n.x} ${mid - 9} ${n.x} ${n.y}" stroke="var(--${color})" fill="none" stroke-width="${hot ? 2.6 : 1.7}"/>`;
      if (edge)
        labels += `<span class="tag" style="left:${(a.x + n.x) / 2}px;top:${mid + 6}px;color:var(--${hot ? "blue" : "dim"})">${edge}</span>`;
      if (active && s.ret != null && r.key !== "kth" && r.key !== "bfs")
        motion = `<span class="flight" style="left:${n.x}px;top:${n.y}px;--x:${a.x}px;--y:${a.y}px">${fmt(s.ret)}</span>`;
    }
    const info =
      complete && s.done[id] != null ? "↩ " + fmt(s.done[id]) : n.arg;
    html += `<button class="node ${entering ? "entering" : ""} ${r.subset ? "" : "round"} ${state}" data-node="${id}" style="left:${n.x}px;top:${n.y}px">${n.label}<small>${info}</small></button>`;
  }
  if (!nodes.length)
    html = '<span class="node live" style="top:50%;left:50%">None</span>';
  if (
    s.id == null &&
    s.frames.length > 1 &&
    !r.subset &&
    s.frames.at(-2).id != null
  ) {
    const a = nodes[s.frames.at(-2).id],
      right = r.code.split("\n")[s.frames.at(-2).line - 1].includes("right");
    const x = Math.min(W - 32, Math.max(32, a.x + (right ? 46 : -46))),
      y = Math.min(H - 14, a.y + 52);
    paths += `<path d="M${a.x} ${a.y} L${x} ${y}" stroke="var(--blue)" stroke-dasharray="4 3"/>`;
    html += `<span class="tag" style="left:${x}px;top:${y}px;color:var(--blue)">None</span>`;
    if (s.ret != null)
      motion = `<span class="flight" style="left:${x}px;top:${y}px;--x:${a.x}px;--y:${a.y}px">${fmt(s.ret)}</span>`;
  }
  box.innerHTML = `<div style="width:${W * scale}px;height:${H * scale}px;overflow:hidden"><div class="map" style="width:${W}px;height:${H}px;transform:scale(${scale})"><svg width="${W}" height="${H}">${paths}</svg>${labels + html + motion}</div></div>`;
  const focus = nodes[s.id] || nodes[s.frames.at(-2)?.id] || nodes[0];
  if (focus) {
    let x = focus.x * scale,
      y = focus.y * scale;
    if (x < box.scrollLeft + 70 || x > box.scrollLeft + w - 70 || index === 0)
      box.scrollLeft = x - w / 2;
    if (y < box.scrollTop + 45 || y > box.scrollTop + h - 66 || index === 0)
      box.scrollTop = y - h / 2;
  }
}
function renderRun(r) {
  const el = r.el,
    s = at(r),
    old = index ? at(r, index - 1) : null;
  const source = el.querySelector(".source");
  source.querySelector(".current")?.classList.remove("current");
  const line = source.querySelectorAll(".ln")[s.line - 1];
  line.classList.add("current");
  const offset =
    line.getBoundingClientRect().top - source.getBoundingClientRect().top;
  if (offset < 0 || offset + line.offsetHeight > source.clientHeight)
    source.scrollTop += offset - source.clientHeight / 2;
  source.scrollLeft =
    line.textContent.trim().length > 2 &&
    line.scrollWidth > source.clientWidth + 30
      ? Math.min(
          line.scrollWidth - source.clientWidth,
          (line.textContent.match(/^\d+( +)/)?.[1].length || 0) * 6,
        )
      : 0;
  el.querySelector(".loc").textContent =
    "Line " + s.line + " of " + r.code.split("\n").length;
  const vars = { ...s.vars };
  if ("res" in vars) {
    delete vars.res;
    vars.res = s.vars.res;
  }
  if (s.ret !== undefined && s.frames.length === 1 && !vars.res)
    vars.return = s.ret;
  if (r.key === "bfs" && vars.level)
    vars["level number"] =
      vars.res.length +
      ([17,18,8].includes(s.traceLine ?? s.line) ? 0 : 1);
  if (r.key === "loop" && "start" in vars && !("i" in vars)) {
    const result = vars.res;
    delete vars.res;
    vars.i = "unassigned";
    vars.res = result;
  }
  const v = el.querySelector(".vars");
  v.innerHTML = Object.entries(vars)
    .map(([name, val]) => {
      const prev = old?.vars[name],
        changed = JSON.stringify(val) !== JSON.stringify(prev);
      let delta = "";
      if (name === "path" && Array.isArray(prev) && changed && prev.length !== val.length)
        delta =
          '<small class="delta">' +
          (prev.length > val.length ? "− " + prev.at(-1) : "+ " + val.at(-1)) +
          "</small>";
      return `<div class="row ${changed ? "changed" : ""} ${name === "res" || name === "return" ? "output" : ""}"><b>${name}</b>${delta}<span>${escapeHTML(fmt(val))}</span></div>`;
    })
    .join("");
  if (s.kind === "insert" || (s.ret !== undefined && s.frames.length === 1))
    v.scrollTop = v.scrollHeight;
  else if (s.kind !== "return") v.scrollTop = 0;
  const stack = el.querySelector(".stack");
  el.querySelector(".badge").textContent = s.frames.length;
  const prior = r.last,
    leaving = prior && prior.frames.length > s.frames.length;
  const first = stack.firstElementChild;
  if (
    leaving &&
    first &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const ghost = first.cloneNode(true),
      b = first.getBoundingClientRect();
    ghost.style.cssText = `position:fixed;top:${b.top}px;left:${b.left}px;width:${b.width}px;pointer-events:none;color:var(--orange);z-index:4`;
    document.body.append(ghost);
    ghost
      .animate(
        [{ opacity: 0.9 }, { opacity: 0, transform: "translateY(-22px)" }],
        210,
      )
      .finished.then(() => ghost.remove());
  }
  stack.classList.remove("enter");
  stack.innerHTML = s.frames
    .slice()
    .reverse()
    .map(
      (f, i) =>
        `<div class="frame" title="${escapeHTML(fmt(f.vars))}"><span>${f.name}</span><small>${i ? "L" + f.line : s.ret !== undefined ? "↩ Return" : "Active"}</small></div>`,
    )
    .join("");
  if (prior && prior.frames.length < s.frames.length) {
    void stack.offsetWidth;
    stack.classList.add("enter");
  }
  stack.scrollTop = 0;
  r.last = s;
  draw(r);
}
function render() {
  runs.forEach(renderRun);
  const s = at(runs[0]),
    dual = runs.length === 2;
  slider.value = index;
  slider.style.setProperty("--pct", (index / max) * 100 + "%");
  $("#count").innerHTML = "<b>Step " + (index + 1) + "</b> / " + (max + 1);
  $("#prev").disabled = $("#restart").disabled = !index;
  $("#next").disabled =
    $("#end").disabled =
    $("#quiz").disabled =
      index === max;
  const titles = {
    return: "Return to caller",
    pop: s.vars.path ? "Backtrack" : "Remove an item",
    insert: "Save result",
    append: "Add an item",
    invalid: "Bound violation",
  };
  $("#event").textContent = dual
    ? "Compare approaches"
    : index === max
      ? "Execution complete"
      : titles[s.kind] ||
        (s.msg.startsWith("Enter") ? "Function call" : "Step explanation");
  $("#event").className = dual ? "" : s.kind;
  $("#line").textContent = dual
    ? ""
    : "Line " +
      s.line +
      (index < max ? "  →  Next line " + at(runs[0], index + 1).line : "");
  const upcoming = runs[0].steps[index + 1];
  const hint = $("#nextStatement");
  hint.hidden = dual || !upcoming;
  if (!hint.hidden) {
    const stmt = runs[0].code.split("\n")[upcoming.line - 1].trim();
    hint.textContent =
      "Next  " +
      (upcoming.ret === null && !stmt.startsWith("return")
        ? "implicit return"
        : stmt);
  }
  $("#why").innerHTML =
    runs
      .map((r, j) => {
        const t = at(r),
          next = r.steps[index + 1];
        return (
          (dual
            ? `<b>${j ? "Include / Exclude" : "For Loop"} · L${t.line}${next ? " → L" + next.line : " · Done"}</b> &nbsp;`
            : "") + escapeHTML(t.msg)
        );
      })
      .join("<br>") +
    (dual && index === max
      ? "<br>Both enumerate each set of chosen indices once. Saving prefixes first or waiting for leaves changes only the order."
      : "");
}
function pause() {
  clearInterval(timer);
  timer = null;
  play.innerHTML = icon("play", 16) + "Play";
}
function go(i) {
  pause();
  index = Math.min(max, Math.max(0, i));
  render();
}
function toggle() {
  if (timer) return pause();
  if (index === max) go(0);
  play.innerHTML = icon("pause", 16) + "Pause";
  timer = setInterval(
    () => {
      index++;
      render();
      if (index >= max) pause();
    },
    1450 / parseFloat($("#speed").value),
  );
}
play.onclick = toggle;
$("#speed").onchange = () => {
  if (timer) {
    pause();
    toggle();
  }
};
slider.oninput = () => go(+slider.value);
for (let [id, fn] of Object.entries({
  next: () => index + 1,
  prev: () => index - 1,
  end: () => max,
  restart: () => 0,
}))
  $("#" + id).onclick = () => go(fn());
for (let key of ["loop", "choice", "compare"])
  $("#" + key).onclick = () => load(key);
function modal(title, html) {
  pause();
  $("#caption").textContent = title;
  $("#content").innerHTML = html;
  dialog.showModal();
}

$("#close").onclick = () => dialog.close();
$("#content").onclick = (e) => {
  const btn = e.target.closest("[data-step]");
  if (btn) {
    dialog.close();
    go(+btn.dataset.step);
  }
};
function edit(key = mode, error = "") {
  const sub = isSubset(key),
    lca = key === "lca",
    kth = key === "kth";
  modal(
    "Edit input · " + (sub ? "Subsets" : algorithms[key][0]),
    `
 <form><label>${sub ? "Up to 6 distinct integers" : "Level order · up to 31 nodes. Use null for missing children."}
 <input id="raw" maxlength="400" value="${JSON.stringify(sub ? nums : data)}"></label>
 ${kth ? '<label>Rank k<input id="k" type="number" min="1" required value="' + options.k + '"></label>' : ""}
 ${lca ? '<label>Target p<select id="p"></select></label><label>Target q<select id="q"></select></label>' : ""}
 <button type="button" id="resetInput">${key === "valid" ? "Valid example" : "Default input"}</button>
 ${key === "valid" ? '<button type="button" id="invalid">Invalid example</button>' : ""}
 <p id="error" role="alert"></p><button class="primary">Apply input</button></form>`,
  );
  const raw = $("#raw");
  $("#error").textContent = error;
  function targets() {
    if (!lca) return;
    try {
      const list = parseInput(raw.value, false).filter((n) => n !== null);
      for (const id of ["p", "q"]) {
        const el = $("#" + id),
          last = el.value === "" ? options[id] : +el.value;
        el.innerHTML = list.map((x) => "<option>" + x + "</option>").join("");
        el.value = list.includes(last) ? last : list[id === "p" ? 0 : 1];
      }
    } catch {}
  }
  targets();
  raw.oninput = targets;
  $("#resetInput").onclick = () => {
    raw.value = sub ? "[1,2,3]" : "[5,3,7,2,4,6,8]";
    targets();
    if (kth) $("#k").value = 3;
    if (lca) {
      $("#p").value = 2;
      $("#q").value = 4;
    }
  };
  if (key === "valid")
    $("#invalid").onclick = () => (raw.value = "[5,3,7,2,6,null,8]");
  $("form").onsubmit = (e) => {
    e.preventDefault();
    try {
      const a = parseInput(raw.value, sub),
        opts = { ...options };
      if (kth) opts.k = +$("#k").value;
      if (lca) {
        opts.p = +$("#p").value;
        opts.q = +$("#q").value;
      }
      trace(key === "compare" ? "loop" : key, a, opts);
      if (sub) nums = a;
      else data = a;
      options = opts;
      dialog.close();
      load(key);
    } catch (e) {
      $("#error").textContent = e.message;
    }
  };
}
$("#edit").onclick = () => edit();
$("#history").onclick = () => {
  modal(
    "Execution history",
    Array.from({ length: index + 1 }, (_, j) => {
      const i = index - j;
      return `<button class="entry" data-step="${i}">Step ${i + 1} · ${runs.map((r) => "L" + at(r, i).line + " " + escapeHTML(at(r, i).msg)).join("<br>")}</button>`;
    }).join(""),
  );
};
$("#quiz").onclick = () => {
  const r = runs.find((r) => r.steps[index + 1]),
    t = at(r, index + 1),
    s = at(r);
  let question = "Which line runs next?",
    answer = "Line " + t.line;
  if (t.kind === "pop" && r.subset && !r.sample) {
    question = "What is path after removing the last item?";
    answer = fmt(t.vars.path);
  } else if (t.frames.length < s.frames.length) {
    question = "Which function resumes?";
    answer = t.frames.at(-1).name;
  } else if (t.vars.i !== undefined && s.vars.i !== t.vars.i) {
    question = "What will i be?";
    answer = t.vars.i;
  } else if (!r.subset && t.id != null && t.id !== s.id) {
    question = "Which node becomes active?";
    answer = r.nodes[t.id].label;
  }
  modal(
    "Predict the next step",
    `<p>${mode === "compare" ? (r.key === "loop" ? "For Loop · " : "Include / Exclude · ") : ""}${question}</p><details><summary>Reveal answer</summary><p><b>${answer}</b> · ${escapeHTML(t.msg)}</p><button data-step="${index + 1}">Take step</button></details>`,
  );
};
$("#help").onclick = () =>
  modal(
    "Explore an execution",
    `<p>Choose a topic and question. Reveal three hints one at a time, then open the solution and choose Python, Java or C++. Switch examples to compare recorded runs, or edit the input on interactive trees and subsets.</p><p>Play or step through the highlighted line. Each snapshot shows its effects. A return shows the departing frame one last time, then the caller resumes.</p><p>Select a tree node to jump to its first visit or return. Green marks visited nodes, including saved subsets whose calls are still open. The stack shows the active call first. Hover over a frame to inspect its local values.</p><p>In the decision tree, ✓ includes a number and − skips it. Compare advances each method one event at a time. The shorter trace waits at its final return.</p><p>Change Input to try your own examples. Tree algorithms share their input. Use Predict to check your reasoning and History to revisit earlier steps.</p>`,
  );
$("#keys").onclick = () =>
  modal(
    "Keyboard shortcuts",
    "Space &nbsp; Play or pause<br>← &nbsp; Previous step<br>→ &nbsp; Next step<br>Home &nbsp; Restart<br>End &nbsp; Run to completion<br>Escape &nbsp; Close dialog or restore tree",
  );
function theme(light) {
  document.body.classList.toggle("light", light);
  $("#theme").innerHTML = icon(light ? "moon" : "sun", 19);
  try {
    localStorage.setItem("trace-theme", light ? "light" : "dark");
  } catch {}
}
$("#theme").onclick = () => theme(!document.body.classList.contains("light"));
try {
  theme(localStorage.getItem("trace-theme") === "light");
} catch {
  theme(false);
}
document.addEventListener("keydown", (e) => {
  if (!$("#guide").hidden || dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") $(".full .expand")?.click();
  if (
    e.target.matches("input,select") ||
    (e.key === " " && e.target.matches("button"))
  )
    return;
  const id = {
    " ": "play",
    ArrowRight: "next",
    ArrowLeft: "prev",
    Home: "restart",
    End: "end",
  }[e.key];
  if (id) {
    e.preventDefault();
    $("#" + id).click();
  }
});
window.addEventListener("resize", () => { if($("#guide").hidden) runs.forEach(draw); });
initPicker();
