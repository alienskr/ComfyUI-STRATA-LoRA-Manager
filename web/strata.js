import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";
import { gsap } from "./motion.mjs";
const icons = {
  edit: "M4 16L16 4L20 8L8 20H4ZM14 6L18 10",
  add: "M12 4V20M4 12H20",
  down: "M5 9L12 16L19 9",
  up: "M5 15L12 8L19 15",
  close: "M5 5L19 19M19 5L5 19",
  check: "M3 12L9 18L21 5",
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  list: "M3 5H21M3 12H21M3 19H21",

  lib: "M3 4H7V20H3ZM10 4H13V20H10ZM16 5L19 4L23 19L20 20Z",
};
const ic = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="' +
  icons[k] +
  '"/></svg>';
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (a, t, c = "", label = "") =>
  `<button class="${c}" data-a="${a}" ${label ? 'title="' + esc(label) + '" aria-label="' + esc(label) + '"' : ""}>${t}</button>`;
const copy = structuredClone,
  pad = (n) => String(n).padStart(2, "0"),
  base = (i) =>
    i
      .split("/")
      .pop()
      .replace(/\.[^.]+$/, ""),
  dir = (i) => (i.includes("/") ? i.slice(0, i.lastIndexOf("/")) : "根目录");
let files = [];
let scanVersion = 0;
let covers = new Map();
const noCover = new Map();
const patterns = new Map();
async function loadCoverPaths() {
  const next = new Map();
  try {
    const response = await api.fetchApi("/experiment/models/loras");
    if (!response.ok) return;
    for (const entry of await response.json()) {
      const file = entry.name.replaceAll("\\", "/");
      if (!next.has(file))
        next.set(
          file,
          api.apiURL(
            "/experiment/models/preview/loras/" +
              entry.pathIndex +
              "/" +
              file.split("/").map(encodeURIComponent).join("/") +
              "?v=" +
              encodeURIComponent(entry.modified ?? 0),
          ),
        );
    }
    covers = next;
    for (const [url, until] of noCover)
      if (until <= Date.now()) noCover.delete(url);
  } catch {
    /* Some ComfyUI versions expose only the filename list. */
  }
}
async function scan() {
  const version = ++scanVersion;
  const response = await api.fetchApi("/models/loras");
  if (!response.ok) throw Error("无法读取 ComfyUI 模型目录");
  const next = (await response.json()).map((path) =>
    path.replaceAll("\\", "/"),
  );
  if (version !== scanVersion) return;
  if (next.length !== files.length || next.some((path, i) => path !== files[i]))
    files = next;
}

const keys = [
  "3320272_epoch_20",
  "Mrpopo anime",
  "masterpieces-v51",
  "light_c1-st7000",
  "zy_Cinematic",
  "KREA_MIDJ_1",
  "rainywindow",
  "sunsetblur",
  "whitelineart",
  "wlop_c1",
];
const ids = [];
const name = (i) =>
  [
    "Krea 2 In Real",
    "Mrpopo Anime",
    "Masterpieces V51",
    "Light C1",
    "Cinematic Shot",
    "KREA MIDJ 1",
    "Rainy Window",
    "Sunset Blur",
    "White Line Art",
    "WLOP",
  ][ids.indexOf(i)] || base(i);
function preset(n, weights) {
  return {
    n,
    rows: weights
      .map((v, k) => ({ id: ids[k], w: Math.abs(v || 0), on: v > 0 }))
      .filter((r, k) => weights[k] != null && r.id),
  };
}
const defaults = () => ({
  fav: [],
  recent: [],
  presets: [
    preset("日系通透插画", [1, 0.8, 0.7, 0.4, 0.4, -0.45]),
    preset("电影感厚涂", [1, 0.65, 0.85, 0.6, 0.8, null, null, 0.3, null, 0.4]),
    preset("平面设计海报", [0.8, 0.9, 0.6, null, null, 0.45, null, null, 0.35]),
    preset("雨窗微光", [0.8, 0.75, null, 0.35, 0.5, null, 0.7]),
    preset("落日柔焦", [0.85, 0.7, 0.6, null, 0.45, null, null, 0.65]),
  ],
});

const libraryEvents = new EventTarget();
const store = "hana-lora-presets-v1.json";
let db = defaults(),
  storeError = "",
  pending = Promise.resolve();
async function load() {
  await scan();
  keys.forEach((key, k) => (ids[k] = files.find((f) => base(f).includes(key))));
  const response = await api.getUserData(store);
  if (response.status === 404) {
    db = defaults();
    return;
  }
  if (!response.ok) throw Error("读取预设库失败");
  const saved = await response.json();
  if (
    !saved?.presets?.length ||
    !saved.presets.every(valid) ||
    !Array.isArray(saved.fav) ||
    !Array.isArray(saved.recent)
  )
    throw Error("预设文件格式无效");
  db = saved;
}
function valid(p) {
  return (
    typeof p?.n === "string" &&
    Array.isArray(p.rows) &&
    p.rows.every(
      (r) =>
        typeof r?.id === "string" &&
        typeof r.on === "boolean" &&
        Number.isFinite(r.w) &&
        Math.abs(r.w) <= 2 &&
        Math.abs(Math.round(r.w * 20) - r.w * 20) < 1e-7,
    )
  );
}

const ticksPerUnit = 20;
const snapWeight = (v) =>
  Math.max(-2, Math.min(2, Math.round(v * ticksPerUnit) / ticksPerUnit));

function createWidget(owner, field) {
  const host = document.createElement("div");
  host.dataset.strataWidget = "";
  const root = host.attachShadow({ mode: "open" });
  const $ = (s) => root.querySelector(s);
  root.innerHTML =
    '<link rel="stylesheet"><article id="node"></article><dialog id="ed"></dialog><dialog id="lib"></dialog><div id="toast" role="status" popover="manual"></div>';
  $("link").href = new URL("./strata.css", import.meta.url);
  const node = $("#node"),
    ed = $("#ed"),
    lib = $("#lib"),
    toast = $("#toast");
  let current = { n: "未选择预设", rows: [] },
    draft,
    index,
    expanded = false,
    timer,
    filter = "全部",
    selected,
    view = "grid",
    direct = false;
  let height = 272,
    raw = "",
    ready = false;
  const ps = db.presets;
  const onLibraryChange = () => {
    if ($("#change")) changes();
  };
  libraryEvents.addEventListener("change", onLibraryChange);
  const idx = () => ps.findIndex((p) => p.n === current.n);
  const dirty = () => JSON.stringify(current) !== JSON.stringify(ps[idx()]);
  const save = (announce = true) => {
    if (storeError) {
      notice(storeError);
      return;
    }
    libraryEvents.dispatchEvent(new Event("change"));
    const data = copy(db);
    pending = pending.then(async () => {
      try {
        const result = await api.storeUserData(store, data);
        if (!result.ok) throw Error(result.status);
        if (announce) notice("预设库已保存");
      } catch (e) {
        notice("写入失败，修改仅保留在当前页面");
        console.error(e);
      }
    });
  };
  const widget = owner.addDOMWidget(field, "HANA_LORA_STACK", host, {
    hideOnZoom: false,
    serialize: true,
    getValue: () => raw,
    setValue(v) {
      if (!v || v === raw) return;
      try {
        let p = JSON.parse(v);
        if (!valid(p)) throw Error("Invalid stack");
        current = { n: p.n, rows: p.rows };
        expanded = !!p.expanded;
        raw = v;
        draw();
      } catch (e) {
        console.error(e);
        raw = v;
        node.textContent = "快照格式错误，请重新添加节点";
      }
    },
  });
  widget.serializeValue = () =>
    JSON.stringify({ n: current.n, rows: current.rows });
  widget.computeLayoutSize = () => ({
    minWidth: 400,
    minHeight: height,
    maxHeight: height,
  });
  function resize() {
    const next = Math.ceil(node.offsetHeight);
    if (next < 100 || next === height) return;
    height = next;
    owner.setSize([Math.max(owner.size[0], 440), owner.computeSize()[1]]);
    owner.setDirtyCanvas(true, true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(node);
  const removed = owner.onRemoved;
  owner.onRemoved = function (...args) {
    observer.disconnect();
    releaseLibrary();
    libraryEvents.removeEventListener("change", onLibraryChange);
    clearTimeout(timer);
    return removed?.apply(this, args);
  };
  for (const event of [
    "pointerdown",
    "mousedown",
    "dblclick",
    "wheel",
    "keydown",
    "keyup",
    "contextmenu",
  ])
    root.addEventListener(event, (e) => e.stopPropagation());
  function sync() {
    const json = JSON.stringify({ ...current, expanded });
    if (json === raw) return;
    raw = json;
    if (ready) {
      widget.callback?.(raw);
      owner.graph?.change();
      owner.setDirtyCanvas(true, true);
    }
  }

  const motion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function enter(el) {
    if (!motion()) return;
    gsap.killTweensOf(el);
    gsap
      .timeline({ defaults: { ease: "power3.out", overwrite: "auto" } })
      .fromTo(
        el,
        { opacity: 0, y: 9 },
        { opacity: 1, y: 0, duration: 0.19, clearProps: "transform,opacity" },
      );
    const rows = el.querySelectorAll(".row,.card");
    if (rows.length)
      gsap.fromTo(
        [...rows].slice(0, 6),
        { opacity: 0, x: -5 },
        {
          x: 0,
          opacity: 1,
          duration: 0.16,
          stagger: 0.018,
          clearProps: "transform,opacity",
        },
      );
  }
  function hide(d) {
    if (d.closing) return;
    d.closing = true;
    const done = () => {
      d.close();
      d.closing = false;
      d.style.cssText = "";
    };
    if (motion()) {
      gsap.killTweensOf(d);
      gsap.to(d, {
        opacity: 0,
        y: 5,
        duration: 0.115,
        ease: "power2.in",
        onComplete: done,
      });
    } else done();
  }
  function notice(t) {
    if (!host.isConnected) return;
    toast.textContent = t;
    toast.showPopover();
    enter(toast);
    clearTimeout(timer);
    timer = setTimeout(() => toast.hidePopover(), 1800);
  }
  function stepper(id, w) {
    const label = esc(name(id));
    return `<span class="stepper">
      <button type="button" data-a="decrease" aria-label="${label} 权重减 0.05" ${w <= -2 ? "disabled" : ""}>−</button>
      <input aria-label="权重数值" type="number" step="${1 / ticksPerUnit}" min="-2" max="2" value="${w.toFixed(2)}">
      <button type="button" data-a="increase" aria-label="${label} 权重加 0.05" ${w >= 2 ? "disabled" : ""}>+</button>
    </span>`;
  }
  function rows(p, e = false) {
    return (
      p.rows
        .map(
          ({ id, on, w }, k) =>
            `<div class="row ${on ? "" : "off"}" data-k="${k}">${e ? '<span class="drag" title="拖动排序" tabindex="0">⠿</span>' : ""}${btn("toggle", on ? ic("check") : "", "tick " + (on ? "on" : ""), (on ? "禁用 " : "启用 ") + name(id))}<span class="num">${pad(k + 1)}</span><span class="name truncate ${files.includes(id) ? "" : "missing"}" title="${esc(id)}">${files.includes(id) ? "" : "缺失 · "}${esc(name(id))}</span><input type="range" aria-label="${esc(name(id))} 权重" min="-2" max="2" step="${1 / ticksPerUnit}" value="${w}" style="--v:${(w + 2) * 25}%">${stepper(id, w)}${e ? btn("remove", ic("close"), "flat remove danger", "移除") : ""}</div>`,
        )
        .join("") || "<p>还没有 LoRA，请从模型库添加。</p>"
    );
  }
  function draw() {
    node.innerHTML = `<div class="hero"><small>// STRATA</small><h1>LoRA 管理器</h1></div>
<div class="content"><div class="cap">// STYLE PRESET　风格预设</div>
<div class="pick">${btn("menu", '<span class="truncate">' + esc(current.n) + "</span>" + ic("down"), "wide")}${btn("edit", ic("edit"), "primary", "编辑当前预设")}${btn("new", ic("add"), "", "新建预设")}</div>
<div class="bar"><span class="cap">// LORA STACK</span><span class="count">${pad(current.rows.filter((r) => r.on).length)} / ${pad(current.rows.length)} 启用</span><i></i>${btn("expand", (expanded ? "收起" : "展开") + ic(expanded ? "up" : "down"), "flat")}</div>
<div id="stack">${expanded ? rows(current) : ""}</div><footer>${btn("library", ic("lib") + "模型库")}<i></i><div class="flex" id="change"></div></footer></div>`;
    changes();
    requestAnimationFrame(resize);
  }
  function changes() {
    sync();
    if (storeError) {
      $("#change").innerHTML = "<small>预设库只读</small>";
      return;
    }
    if (idx() < 0) {
      $("#change").innerHTML = current.rows.length
        ? btn("edit", "保存为预设", "primary")
        : "<small>未加载 LoRA</small>";
      return;
    }
    $("#change").innerHTML = dirty()
      ? btn("undo", "恢复", "flat") + btn("commit", "保存修改", "primary")
      : "<small>已同步预设</small>";
    $(".pick .truncate").textContent = current.n + (dirty() ? " *" : "");
  }
  function menu() {
    if ($("#menu")) return $("#menu").remove();
    const box = document.createElement("div");
    box.id = "menu";
    box.popover = "auto";
    box.innerHTML = ps
      .map(
        (p, k) =>
          `<div class="flex">${btn("switch:" + k, '<span class="truncate">' + esc(p.n) + "</span>" + (k === idx() ? ic("check") : ""), "wide " + (k === idx() ? "chosen" : ""))}${btn("edit:" + k, ic("edit"), "", "编辑 " + p.n)}</div>`,
      )
      .join("");
    root.append(box);
    box.ontoggle = (e) => {
      if (e.newState === "closed") box.remove();
    };
    const anchor = $(".pick");
    box.style.transformOrigin = "top left";
    box.showPopover();

    // A top-layer popover does not inherit the canvas transform.
    // Track the rendered control only while its menu is open.
    function positionMenu() {
      if (!box.matches(":popover-open")) return;
      const rect = anchor.getBoundingClientRect();
      const width = anchor.offsetWidth;
      if (
        !width ||
        !rect.width ||
        rect.bottom <= 0 ||
        rect.top >= innerHeight ||
        rect.right <= 0 ||
        rect.left >= innerWidth
      ) {
        box.remove();
        return;
      }
      const scale = rect.width / width;
      const gap = 4 * scale;
      const margin = 6;
      const menuWidth = Math.min(rect.width, innerWidth - 2 * margin);
      const below = innerHeight - rect.bottom - gap - margin;
      const above = rect.top - gap - margin;
      const room = Math.max(above, below);
      box.style.width = menuWidth / scale + "px";
      box.style.scale = String(scale);
      box.style.maxHeight = Math.min(310, Math.max(48, room / scale)) + "px";
      const height = box.offsetHeight * scale;
      const top =
        below >= height || below >= above
          ? rect.bottom + gap
          : rect.top - gap - height;
      box.style.left =
        Math.max(margin, Math.min(rect.left, innerWidth - menuWidth - margin)) +
        "px";
      box.style.top = top + "px";
      requestAnimationFrame(positionMenu);
    }
    positionMenu();
    enter(box);
  }

  const head = (en, cn) =>
    `<header><div><small>// ${en}</small><h2>${cn}</h2></div><i></i><i class="hatch"></i>${btn("cancel", ic("close"), "flat", "关闭")}</header>`;
  function edit(k) {
    index = k;
    draft =
      k === -2 ? { n: "", rows: [] } : copy(k === idx() ? current : ps[k]);
    if (k === -1 && draft.n === "未选择预设") draft.n = "";
    ed.innerHTML =
      head(
        k < 0 ? "NEW PRESET" : "EDIT PRESET",
        k < 0 ? "新建预设" : "编辑预设",
      ) +
      `<div class="body"><label class="cap" for="title">预设名称</label><input id="title" maxlength="60" placeholder="输入风格名称" value="${esc(draft.n)}"><div class="bar"><small>// LORA STACK</small><i></i>${btn("all", "全部关闭", "flat")}${btn("add", ic("add") + "添加 LoRA")}</div></div><div id="editrows"></div><footer>${k >= 0 ? btn("delete", "删除预设", "flat danger") : ""}<i></i>${btn("cancel", "取消", "flat")}${k >= 0 ? btn("copy", "另存为") : ""}${btn("save", "保存", "primary")}</footer>`;
    refresh();
    ed.showModal();
    $("#title").focus();
    enter(ed);
  }
  function refresh() {
    $("#editrows").innerHTML = rows(draft, true);
    $("[data-a=all]").textContent = draft.rows.some((r) => r.on)
      ? "全部关闭"
      : "全部启用";
  }
  function commit(asCopy) {
    let n = $("#title").value.trim();
    if (asCopy) n = prompt("另存为", n + " 副本")?.trim();
    if (!n) return notice("请输入预设名称");
    if (ps.some((p, k) => p.n === n && (asCopy || index !== k)))
      return notice("已有同名预设");
    const activate = asCopy || index < 0 || index === idx();
    if (
      activate &&
      index !== idx() &&
      dirty() &&
      current.rows.length &&
      !confirm("切换到新预设将放弃当前临时修改，继续吗？")
    )
      return;
    draft.n = n;
    if (asCopy || index < 0) ps.push(copy(draft));
    else ps[index] = copy(draft);
    if (activate) current = copy(draft);
    save();
    draw();
    hide(ed);
  }

  // Keep button indexes tied to this dialog's snapshot during background scans.
  let gridKey,
    catalog,
    fileIndex,
    coverObserver,
    generation = 0,
    coverTimer;
  const visible = new Set();
  const thumbnails = new Map();
  function releaseLibrary() {
    generation++;
    clearTimeout(coverTimer);
    coverObserver?.disconnect();
    visible.clear();
  }
  function updateCatalog() {
    gridKey = null;
    catalog = files;
    fileIndex = new Map(catalog.map((file, i) => [file, i]));
    const folders = new Set(catalog.map(dir));
    const select = $("#dir"),
      previous = select.value;
    select.innerHTML =
      '<option value="">全部目录</option>' +
      [...folders].map((d) => "<option>" + esc(d) + "</option>").join("");
    if (folders.has(previous)) select.value = previous;
    for (const file of selected)
      if (!fileIndex.has(file)) selected.delete(file);
  }
  function library() {
    if (!host.isConnected || (!direct && !ed.open) || lib.open) return;
    const token = ++generation;
    selected = new Set();
    filter = "全部";
    if (!coverObserver) {
      lib.innerHTML =
        head("LORA LIBRARY", "LoRA 模型库") +
        `<div class="flex tools"><input type="search" id="search" placeholder="搜索名称或路径…" aria-label="搜索模型"><select id="dir" aria-label="目录"><option value="">全部目录</option></select></div><div class="flex tabs"></div><div id="grid"></div><footer><small id="total"></small><i></i>${btn("cancel", "取消", "flat")}${btn("apply", "", "primary")}</footer>`;

      lib.addEventListener("close", () => {
        if (!lib.open) releaseLibrary();
      });
      coverObserver = new IntersectionObserver(
        (entries) => {
          for (const { target: box, isIntersecting } of entries) {
            if (!lib.open || !box.isConnected || !isIntersecting) {
              visible.delete(box);
              box.replaceChildren();
              continue;
            }
            visible.add(box);
            const i = Number(box.dataset.index);
            box.style.backgroundImage = art(i);
            if (!coverTimer) showCover(box);
          }
        },
        { root: $("#grid") },
      );
    }
    $("#search").value = "";
    $("#dir").value = "";
    if (catalog !== files) updateCatalog();
    grid();
    lib.showModal();
    $("#grid").scrollTop = 0;
    $("#search").focus({ preventScroll: true });
    enter(lib);

    // The startup catalog is usable immediately, even on slow model drives.
    const active = () =>
      token === generation && lib.open && !lib.closing && host.isConnected;
    scan()
      .then(() => {
        if (!active() || catalog === files) return;
        updateCatalog();
        grid();
        draw();
        if (ed.open) refresh();
      })
      .catch((e) => {
        if (active()) notice(e.message);
      });
    coverTimer = setTimeout(async () => {
      if (!active()) return;
      await loadCoverPaths();
      if (!active()) return;
      coverTimer = null;
      visible.forEach(showCover);
    }, 180);
  }
  function showCover(box) {
    const url = covers.get(catalog[Number(box.dataset.index)]);
    if (!url || noCover.get(url) > Date.now()) return;
    let img = thumbnails.get(url);
    if (!img) {
      img = new Image();
      img.alt = "";
      img.decoding = "async";
      img.onload = () => {
        img.style.opacity = 1;
      };
      img.onerror = () => {
        noCover.set(url, Date.now() + 60000);
        thumbnails.delete(url);
        img.remove();
      };
      img.src = url;
    }
    // Reuse decoded thumbnails without holding a whole library in memory.
    thumbnails.delete(url);
    thumbnails.set(url, img);
    if (thumbnails.size > 48) thumbnails.delete(thumbnails.keys().next().value);
    box.replaceChildren(img);
  }
  function art(i) {
    // The pattern repeats every 360 indices.
    i %= 360;
    if (patterns.has(i)) return patterns.get(i);
    let c = ["#edcc77", "#95b6cf", "#cb9e95", "#a9bba3", "#bab0cc"][i % 5];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 95" fill="none" stroke="${c}">${Array.from({ length: 15 }, (_, k) => `<g transform="translate(85 48) rotate(${k * (3 + (i % 8)) + i * 13}) scale(${1 - k * 0.046})">${i % 3 === 0 ? '<rect x="-45" y="-31" width="90" height="62"/>' : i % 3 === 1 ? '<ellipse rx="54" ry="23"/>' : '<path d="M0 -52L53 33H-53Z"/>'}</g>`).join("")}</svg>`;
    const image = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    patterns.set(i, image);
    return image;
  }
  function grid() {
    coverObserver.disconnect();
    visible.clear();
    const added = (direct ? current : draft).rows.map((r) => r.id),
      q = $("#search").value.toLowerCase(),
      d = $("#dir").value;
    let list =
      { 收藏: db.fav, 最近: db.recent, 已添加: added }[filter] ||
      [...new Set([...ids, ...catalog])].filter(Boolean);
    list = list.filter(
      (i) =>
        fileIndex.has(i) && (!d || dir(i) === d) && i.toLowerCase().includes(q),
    );
    $(".tabs").innerHTML =
      ["全部", "收藏", "最近", "已添加"]
        .map((t) => btn("filter:" + t, t, filter === t ? "chosen" : ""))
        .join("") +
      "<i></i>" +
      btn("view", ic(view === "grid" ? "list" : "grid"), "", "切换列表 / 网格");
    const key = JSON.stringify([view, list, added, db.fav, [...selected]]);
    if (gridKey !== key) {
      gridKey = key;
      $("#grid").className = view;
      $("#grid").innerHTML =
        list
          .map(
            (i) =>
              `<div class="card"><button title="${esc(i)}" data-a="select:${fileIndex.get(i)}" class="${selected.has(i) ? "chosen" : ""}" ${added.includes(i) ? "disabled" : ""}>${view === "grid" ? `<div class="art" data-index="${fileIndex.get(i)}"></div>` : ""}<b class="truncate">${esc(name(i))}</b><small class="truncate">${esc(dir(i))}</small></button>${btn("fav:" + fileIndex.get(i), db.fav.includes(i) ? "★" : "☆", "star " + (db.fav.includes(i) ? "fav" : ""), "收藏模型")}${added.includes(i) ? '<span class="added">已添加</span>' : ""}</div>`,
          )
          .join("") || "<p>没有匹配的模型</p>";
    }
    if (view === "grid") {
      for (const box of $("#grid").querySelectorAll(".art"))
        coverObserver.observe(box);
    }
    $("#total").textContent = list.length + " 个模型";
    updateSelection();
  }
  function updateSelection() {
    let b = $("[data-a=apply]");
    b.disabled = !selected.size;
    b.textContent = "确认添加 ( " + selected.size + " )";
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"),
      [a, v] = (b?.dataset.a || "").split(":"),
      k = ["select", "fav"].includes(a) ? catalog[Number(v)] : Number(v),
      dlg = b?.closest("dialog");
    if (storeError && ["save", "commit", "delete", "copy", "fav"].includes(a))
      return notice(storeError);
    if (a !== "menu") $("#menu")?.remove();
    if (!a || dlg?.closing) return;
    const p = dlg === ed ? draft : current,
      j = Number(b.closest(".row")?.dataset.k);
    switch (a) {
      case "menu":
        menu();
        break;
      case "switch":
        if (
          dirty() &&
          current.rows.length &&
          !confirm("放弃临时修改并切换预设？")
        )
          return;
        current = copy(ps[k]);
        draw();
        enter($("#stack"));
        break;
      case "expand":
        expanded = !expanded;
        draw();
        if (expanded) enter($("#stack"));
        break;
      case "edit":
        edit(v === undefined ? idx() : k);
        break;
      case "new":
        edit(-2);
        break;
      case "undo":
        current = copy(ps[idx()]);
        draw();
        break;
      case "commit":
        ps[idx()] = copy(current);
        save();
        draw();
        break;
      case "decrease":
      case "increase": {
        const slider = b.closest(".row").querySelector('input[type="range"]');
        if (a === "increase") slider.stepUp();
        else slider.stepDown();
        weight(slider);
        break;
      }
      case "toggle":
        p.rows[j].on = !p.rows[j].on;
        dlg ? refresh() : draw();
        break;
      case "remove":
        draft.rows.splice(j, 1);
        refresh();
        break;
      case "all":
        let on = !draft.rows.some((r) => r.on);
        draft.rows.forEach((r) => (r.on = on));
        refresh();
        break;
      case "cancel":
        hide(dlg);
        break;
      case "copy":
      case "save":
        commit(a === "copy");
        break;
      case "delete":
        if (ps.length === 1) return notice("请至少保留一个预设");
        if (!confirm("删除预设「" + ps[index].n + "」？当前工作流仍保留快照。"))
          return;
        ps.splice(index, 1);
        save();
        draw();
        hide(ed);
        break;
      case "add":
      case "library":
        direct = a === "library";
        library();
        break;
      case "view":
        view = view === "grid" ? "list" : "grid";
        grid();
        break;
      case "filter":
        filter = v;
        grid();
        $("#grid").scrollTop = 0;
        break;
      case "select":
        gridKey = null;
        selected.has(k) ? selected.delete(k) : selected.add(k);
        b.classList.toggle("chosen", selected.has(k));
        updateSelection();
        break;
      case "fav":
        db.fav = db.fav.includes(k)
          ? db.fav.filter((i) => i !== k)
          : [k, ...db.fav];
        save(false);
        grid();
        break;
      case "apply":
        for (let id of selected)
          (direct ? current : draft).rows.push({ id, w: 1, on: true });
        db.recent = [...new Set([...selected, ...db.recent])].slice(0, 30);
        save(false);
        hide(lib);
        if (direct) {
          expanded = true;
          draw();
        } else {
          refresh();
          $("#editrows").scrollTop = $("#editrows").scrollHeight;
        }
        notice("已添加 " + selected.size + " 个 LoRA");
        break;
    }
  });
  function weight(t, final = false) {
    let r = t.closest(".row");
    if (!r) return;
    let p = t.closest("dialog") ? draft : current,
      m = p.rows[r.dataset.k],
      w = t.value === "" ? m.w : snapWeight(+t.value);
    m.w = w;
    let [s, n] = r.querySelectorAll("input");
    s.value = w;
    s.style.setProperty("--v", (w + 2) * 25 + "%");
    n.previousElementSibling.disabled = w <= -2;
    n.nextElementSibling.disabled = w >= 2;
    if (t === s || final) n.value = w.toFixed(2);
    if (p === current) changes();
  }
  root.addEventListener("input", (e) => {
    if (["search", "dir"].includes(e.target.id)) {
      grid();
      $("#grid").scrollTop = 0;
    } else weight(e.target);
  });
  root.addEventListener("change", (e) => weight(e.target, true));
  for (let d of [ed, lib])
    d.oncancel = (e) => {
      e.preventDefault();
      hide(d);
    };
  function reorder(a, b) {
    if (b < 0 || b >= draft.rows.length || a === b) return;
    draft.rows.splice(b, 0, draft.rows.splice(a, 1)[0]);
    refresh();
    $("#editrows").children[b].firstChild.focus();
  }
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("#menu")?.remove();
    if (e.target.matches(".drag") && ["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      let a = +e.target.parentNode.dataset.k;
      reorder(a, a + (e.key === "ArrowUp" ? -1 : 1));
    }
  });
  ed.onpointerdown = (e) => {
    let h = e.target;
    if (!h.matches(".drag")) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    let a = +h.parentNode.dataset.k,
      to = a;
    h.parentNode.style.opacity = 0.5;
    h.onpointermove = (ev) => {
      let t = root
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest("#editrows .row");
      if (!t) return;
      $(".over")?.classList.remove("over");
      t.classList.add("over");
      to = +t.dataset.k;
    };
    h.onpointerup = h.onpointercancel = (ev) => {
      h.onpointermove = null;
      h.parentNode.style.opacity = "";
      $(".over")?.classList.remove("over");
      if (ev.type === "pointerup") reorder(a, to);
    };
  };

  draw();
  ready = true;
  return { widget };
}

// ComfyUI forwards wheel events from DOM widgets to the canvas during capture.
// Stop only inside STRATA scroll surfaces, preserving the native scroll action.
function routeWheel(event) {
  const path = event.composedPath();
  if (!path.some((el) => el.dataset?.strataWidget !== undefined)) return;
  if (path.some((el) => el.matches?.("dialog[open], #menu, #stack"))) {
    event.stopPropagation();
  }
}

app.registerExtension({
  name: "STRATA.LoRAManager",
  async init() {
    window.addEventListener("wheel", routeWheel, {
      capture: true,
      passive: true,
    });
    try {
      await load();
    } catch (e) {
      storeError = "预设库读取失败，已禁止覆盖";
      console.error(e);
    }
    const face = new FontFace(
      "StrataSaira",
      "url(" + new URL("./Saira.ttf", import.meta.url) + ")",
    );
    document.fonts.add(face);
    face.load().catch(console.warn);
  },
  getCustomWidgets() {
    return { HANA_LORA_STACK: createWidget };
  },
  nodeCreated(node) {
    if (node.comfyClass !== "HanaLoRAManager") return;
    node.shape = "box";
    node.color = "#191a1c";
    node.bgcolor = "#222326";
    node.size = [Math.max(452, node.size[0]), node.computeSize()[1]];
  },
});
