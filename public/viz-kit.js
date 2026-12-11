"use strict";

(function() {
 const NS = "http://www.w3.org/2000/svg";
 const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 };
 const svg = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
 };
 const finite = v => typeof v === "number" && Number.isFinite(v);
 const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
 const nf = new Map;
 const numberFormat = (max, min = 0) => {
  const key = max + ":" + min;
  if (!nf.has(key)) nf.set(key, new Intl.NumberFormat("en-GB", {
   maximumFractionDigits: max,
   minimumFractionDigits: min
  }));
  return nf.get(key);
 };
 const isoDate = iso => new Date(String(iso).slice(0, 10) + "T12:00:00Z");
 const fmt = {
  num: (v, d = 0) => finite(v) ? numberFormat(d).format(v) : "",
  dec: (v, d = 3) => finite(v) ? numberFormat(d, d).format(v) : "",
  tick: v => !finite(v) ? "" : Math.abs(v) >= 1e6 ? numberFormat(1).format(v / 1e6) + "M" : Math.abs(v) >= 1e4 ? numberFormat(1).format(v / 1e3) + "K" : numberFormat(Math.abs(v) < 10 && v % 1 ? 1 : 0).format(v),
  pct: (v, d = 0) => finite(v) ? numberFormat(d).format(v) + "%" : "",
  signed: (v, d = 0) => !finite(v) ? "" : (v > 0 ? "+" : v < 0 ? "−" : "") + numberFormat(d, d).format(Math.abs(v)),
  hours: h => {
   if (!finite(h)) return "";
   const m = Math.round(h * 60);
   return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m";
  },
  clock: m => finite(m) ? String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(Math.round(m % 60)).padStart(2, "0") : "",
  day: (iso, o = {}) => isoDate(iso).toLocaleDateString("en-GB", {
   timeZone: "UTC",
   ...o.weekday === false ? {} : {
    weekday: "short"
   },
   day: "numeric",
   month: "short",
   ...o.year ? {
    year: "numeric"
   } : {}
  }),
  weekday: (iso, long) => isoDate(iso).toLocaleDateString("en-GB", {
   timeZone: "UTC",
   weekday: long ? "long" : "short"
  }),
  month: (iso, long) => isoDate(iso.length === 7 ? iso + "-15" : iso).toLocaleDateString("en-GB", {
   timeZone: "UTC",
   month: long ? "long" : "short"
  }),
  dayNum: iso => String(isoDate(iso).getUTCDate())
 };
 const localDay = (at = Date.now()) => new Date(at).toLocaleDateString("en-CA", {
  timeZone: window.KK_CONFIG.timeZone
 });
 const TONES = {
  accent: "var(--vz-accent)",
  soft: "var(--vz-soft)",
  muted: "var(--vz-muted)",
  good: "var(--vz-good)",
  warn: "var(--vz-warn)",
  serious: "var(--vz-serious)",
  critical: "var(--vz-critical)"
 };
 const tone = t => typeof t === "number" ? `var(--vz-${t})` : TONES[t] || t || TONES.accent;
 const heatLevel = (v, cuts) => !finite(v) || v <= 0 ? 0 : cuts.findIndex(c => v <= c) + 1 || cuts.length + 1;
 const LADDER = [ 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10 ];
 function niceMax(v) {
  if (!finite(v) || v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return +(LADDER.find(x => f <= x + 1e-9) * p).toPrecision(6);
 }
 function niceRange(lo, hi) {
  if (!finite(lo) || !finite(hi)) return [ 0, 1 ];
  if (lo === hi) {
   const pad = Math.abs(lo) * .1 || 1;
   return [ lo - pad, hi + pad ];
  }
  const span = niceMax((hi - lo) / 2) * 2, step = span / 4;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
  return [ a, b === a ? a + step : b ];
 }
 function card(s, data, cls = "") {
  const n = el("section", "fn-section vz " + cls);
  n.dataset.source = s.source;
  n.dataset.kind = data?.kind || "";
  n.dataset.viz = "1";
  return n;
 }
 function title(n, text, sub) {
  n.append(el("h2", "", text));
  if (sub) n.append(el("p", "vz-sub", sub));
  return n;
 }
 function notice(n, data) {
  if (data?.state === "failed") n.append(el("p", "fn-notice failed", "This source could not be read right now.")); else if (data?.state === "partial") n.append(el("p", "fn-notice", "Some records could not be refreshed."));
  return n;
 }
 function note(n, text) {
  if (text) n.append(el("p", "fn-note", text));
  return n;
 }
 function empty(text) {
  return el("p", "fn-empty", text);
 }
 function readout() {
  const node = el("div", "vz-readout");
  node.setAttribute("aria-live", "polite");
  return {
   node: node,
   set(rows) {
    node.replaceChildren();
    for (const r of [].concat(rows || [])) {
     if (!r) continue;
     const item = el("span", "vz-read");
     if (r.tone) {
      const key = el("i", "vz-key " + (r.kind || "box"));
      key.style.background = tone(r.tone);
      item.append(key);
     }
     item.append(el("strong", "", r.value ?? ""));
     if (r.label) item.append(el("span", "vz-read-label", r.label));
     node.append(item);
    }
   }
  };
 }
 function scrub(plot, count, mode, onPick, label) {
  if (count < 1) return;
  plot.tabIndex = 0;
  plot.setAttribute("role", "slider");
  plot.setAttribute("aria-label", label || "Chart");
  plot.setAttribute("aria-valuemin", "0");
  plot.setAttribute("aria-valuemax", String(count - 1));
  plot.dataset.noTopicSwipe = "";
  const at = e => {
   const r = plot.getBoundingClientRect(), t = (e.clientX - r.left) / Math.max(1, r.width);
   return mode === "points" ? clamp(Math.round(t * (count - 1)), 0, count - 1) : clamp(Math.floor(t * count), 0, count - 1);
  };
  plot.addEventListener("pointerdown", e => onPick(at(e)));
  plot.addEventListener("pointermove", e => {
   if (e.pointerType === "mouse" || e.buttons || e.pressure) onPick(at(e));
  });
  plot.addEventListener("keydown", e => {
   const now = Number(plot.getAttribute("aria-valuenow") || count - 1);
   const to = {
    ArrowLeft: now - 1,
    ArrowRight: now + 1,
    Home: 0,
    End: count - 1
   }[e.key];
   if (to == null) return;
   e.preventDefault();
   onPick(clamp(to, 0, count - 1));
  });
 }
 function yTicks(plot, lo, hi, format, count = 2) {
  if (count === 2 && hi - lo >= 5 && !Number.isInteger((lo + hi) / 2)) count = 1;
  const grid = el("div", "vz-grid");
  grid.setAttribute("aria-hidden", "true");
  for (let i = 0; i <= count; i++) {
   const v = lo + (hi - lo) * i / count, line = el("i");
   line.style.bottom = i / count * 100 + "%";
   line.append(el("span", "", (format || fmt.tick)(v)));
   grid.append(line);
  }
  plot.append(grid);
 }
 function xAxis(labels, mode) {
  const axis = el("div", "vz-x");
  axis.setAttribute("aria-hidden", "true");
  const n = labels.length, placed = [];
  labels.forEach((text, i) => {
   if (!text) return;
   const pos = mode === "points" ? n < 2 ? 50 : i / (n - 1) * 100 : (i + .5) / n * 100;
   placed.push({
    text: text,
    pos: pos
   });
  });
  const room = (a, b) => (a.text.length + b.text.length) * 1.1 + 3;
  const kept = [];
  for (const p of placed) {
   while (kept.length && p.pos - kept.at(-1).pos < room(kept.at(-1), p)) {
    if (p === placed.at(-1)) kept.pop(); else break;
   }
   if (!kept.length || p.pos - kept.at(-1).pos >= room(kept.at(-1), p)) kept.push(p);
  }
  for (const p of kept) {
   const s = el("span", "", p.text);
   s.style.left = p.pos + "%";
   if (p.pos < 8) s.classList.add("start"); else if (p.pos > 92) s.classList.add("end");
   axis.append(s);
  }
  return axis;
 }
 const lastFinite = values => {
  for (let i = values.length - 1; i >= 0; i--) if (finite(values[i])) return i;
  return -1;
 };
 function columns(points, o = {}) {
  const box = el("div", "vz-chart vz-columns");
  const values = points.map(p => p.value);
  const top = niceMax(Math.max(o.max || 0, ...values.filter(finite), o.goal?.value || 0) * (o.labels === "all" ? 1.12 : 1));
  const read = readout();
  if (o.read) box.append(read.node);
  const plot = el("div", "vz-plot");
  plot.style.height = (o.height || 128) + "px";
  if (o.ticks !== false) yTicks(plot, 0, top, o.tick);
  const bars = el("div", "vz-bars"), slots = [];
  const maxAt = values.indexOf(Math.max(...values.filter(finite)));
  points.forEach((p, i) => {
   const slot = el("div", "vz-slot");
   if (finite(p.value) && p.value > 0) {
    const bar = el("i", "vz-bar");
    bar.style.height = Math.max(1.5, p.value / top * 100) + "%";
    bar.style.background = tone(p.tone || o.tone || "accent");
    slot.append(bar);
    if (o.labels === "all" || o.labels === "max" && i === maxAt) {
     const v = el("b", "vz-val", (o.fmt || fmt.tick)(p.value));
     v.style.bottom = p.value / top * 100 + "%";
     slot.append(v);
    }
   } else if (!finite(p.value)) slot.classList.add("none");
   bars.append(slot);
   slots.push(slot);
  });
  plot.append(bars);
  if (o.goal && finite(o.goal.value)) {
   const g = el("div", "vz-goal");
   g.style.bottom = o.goal.value / top * 100 + "%";
   plot.append(g);
  }
  box.append(plot, xAxis(points.map((p, i) => o.axis ? o.axis(p, i) : ""), "slots"));
  if (o.goal?.label && o.goalKey !== false) box.append(legend([ {
   name: o.goal.label,
   tone: "var(--tx2)",
   kind: "line"
  }, ...o.legend || [] ])); else if (o.legend) box.append(legend(o.legend));
  const start = o.active ?? lastFinite(values);
  const pick = i => {
   slots.forEach((s, j) => s.classList.toggle("on", j === i));
   if (o.read) {
    const rows = o.read(points[i], i);
    read.set(rows);
    plot.setAttribute("aria-valuetext", [].concat(rows).filter(Boolean).map(r => r.value + " " + (r.label || "")).join(", "));
   }
   plot.setAttribute("aria-valuenow", String(i));
  };
  scrub(plot, points.length, "slots", pick, o.aria);
  if (start >= 0) pick(start);
  return box;
 }
 function stack(points, series, o = {}) {
  const box = el("div", "vz-chart vz-columns vz-stack");
  const totals = points.map(p => series.reduce((a, s) => a + (finite(p.parts?.[s.key]) ? p.parts[s.key] : 0), 0));
  const top = niceMax(Math.max(o.max || 0, ...totals) * (o.labels === "all" ? 1.12 : 1));
  const read = readout();
  if (o.read !== false) box.append(read.node);
  const plot = el("div", "vz-plot");
  plot.style.height = (o.height || 140) + "px";
  if (o.ticks !== false) yTicks(plot, 0, top, o.tick);
  const bars = el("div", "vz-bars"), slots = [];
  points.forEach((p, i) => {
   const slot = el("div", "vz-slot"), col = el("div", "vz-stackcol");
   if (totals[i] > 0) {
    col.style.height = totals[i] / top * 100 + "%";
    for (const s of series) {
     const v = p.parts?.[s.key];
     if (!finite(v) || v <= 0) continue;
     const seg = el("i", "vz-seg-part");
     seg.style.flexGrow = String(v);
     seg.style.background = tone(s.tone);
     col.append(seg);
    }
    if (o.labels === "all") {
     const v = el("b", "vz-val", (o.fmt || fmt.tick)(totals[i]));
     v.style.bottom = totals[i] / top * 100 + "%";
     slot.append(v);
    }
   } else slot.classList.add("none");
   slot.append(col);
   bars.append(slot);
   slots.push(slot);
  });
  plot.append(bars);
  if (o.goal && finite(o.goal.value)) {
   const g = el("div", "vz-goal");
   g.style.bottom = o.goal.value / top * 100 + "%";
   plot.append(g);
  }
  box.append(plot, xAxis(points.map((p, i) => o.axis ? o.axis(p, i) : ""), "slots"));
  box.append(legend([ ...series.map(s => ({
   name: s.name,
   tone: s.tone
  })), ...o.goal?.label ? [ {
   name: o.goal.label,
   tone: "var(--tx2)",
   kind: "line"
  } ] : [] ]));
  const pick = i => {
   slots.forEach((s, j) => s.classList.toggle("on", j === i));
   const p = points[i], f = o.fmt || fmt.tick;
   const rows = o.readRows ? o.readRows(p, i, totals[i]) : [ {
    value: f(totals[i]),
    label: o.axisLong ? o.axisLong(p, i) : /^\d{4}-\d{2}-\d{2}/.test(p.label) ? fmt.day(p.label) : p.label
   } ];
   read.set(rows);
   plot.setAttribute("aria-valuenow", String(i));
   plot.setAttribute("aria-valuetext", rows.map(r => r.value + " " + (r.label || "")).join(", "));
  };
  scrub(plot, points.length, "slots", pick, o.aria);
  const start = o.active ?? lastFinite(totals.map(t => t || null));
  if (start >= 0) pick(start);
  return box;
 }
 function line(o) {
  const box = el("div", "vz-chart vz-line");
  const all = o.series.flatMap(s => s.values.filter(finite)).concat(o.band ? [ o.band.lo, o.band.hi ].filter(finite) : []);
  let [lo, hi] = o.zero ? [ 0, niceMax(Math.max(...all, o.max || 0)) ] : niceRange(Math.min(...all, o.min ?? Infinity), Math.max(...all, o.max ?? -Infinity));
  if (finite(o.floor)) lo = Math.max(lo, o.floor);
  if (finite(o.ceil)) hi = Math.min(hi, o.ceil);
  const n = Math.max(...o.series.map(s => s.values.length));
  const read = readout();
  if (o.read) box.append(read.node);
  const plot = el("div", "vz-plot");
  plot.style.height = (o.height || 132) + "px";
  yTicks(plot, lo, hi, o.tick);
  const X = i => n < 2 ? 500 : i / (n - 1) * 1e3, Y = v => 100 - (v - lo) / (hi - lo || 1) * 100;
  if (o.band && finite(o.band.lo) && finite(o.band.hi)) {
   const b = el("div", "vz-band");
   b.style.bottom = clamp((o.band.lo - lo) / (hi - lo) * 100, 0, 100) + "%";
   b.style.height = clamp((o.band.hi - o.band.lo) / (hi - lo) * 100, 0, 100) + "%";
   if (o.band.label) b.append(el("span", "", o.band.label));
   plot.append(b);
  }
  for (const sp of o.spans || []) {
   if (!finite(sp.from) || !finite(sp.to) || sp.to <= sp.from) continue;
   const band = el("div", "vz-span");
   band.style.left = X(clamp(sp.from, 0, n - 1)) / 10 + "%";
   band.style.width = (X(clamp(sp.to, 0, n - 1)) - X(clamp(sp.from, 0, n - 1))) / 10 + "%";
   if (sp.label) band.append(el("span", "", sp.label));
   plot.append(band);
  }
  const art = svg("svg", {
   viewBox: "0 0 1000 100",
   preserveAspectRatio: "none",
   class: "vz-svg",
   "aria-hidden": "true"
  });
  const ends = new Map;
  for (const s of o.series) {
   let d = "", pen = false, first = -1, last = -1;
   s.values.forEach((v, i) => {
    if (!finite(v)) {
     pen = false;
     return;
    }
    d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(2);
    pen = true;
    if (first < 0) first = i;
    last = i;
   });
   if (!d) continue;
   if (s.area) {
    let a = "", run = [];
    const flush = () => {
     if (run.length > 1) a += "M" + X(run[0]).toFixed(1) + " 100" + run.map(i => "L" + X(i).toFixed(1) + " " + Y(s.values[i]).toFixed(2)).join("") + "L" + X(run.at(-1)).toFixed(1) + " 100Z";
     run = [];
    };
    s.values.forEach((v, i) => {
     if (finite(v)) run.push(i); else flush();
    });
    flush();
    if (a) {
     const p = svg("path", {
      d: a,
      class: "vz-area"
     });
     p.style.fill = tone(s.tone);
     art.append(p);
    }
   }
   const path = svg("path", {
    d: d,
    class: "vz-path" + (s.faint ? " faint" : ""),
    "vector-effect": "non-scaling-stroke"
   });
   path.style.stroke = tone(s.tone);
   art.append(path);
   ends.set(s, last);
  }
  plot.append(art);
  for (const s of o.series) {
   const end = ends.get(s);
   if (s.faint || end == null || end < 0 || o.endDots === false) continue;
   const dot = el("i", "vz-dot");
   dot.style.left = X(end) / 10 + "%";
   dot.style.top = Y(s.values[end]) + "%";
   dot.style.background = tone(s.tone);
   plot.append(dot);
  }
  const cursor = el("div", "vz-cursor");
  cursor.hidden = true;
  plot.append(cursor);
  const marks = o.series.map(s => {
   const m = el("i", "vz-dot");
   m.style.background = tone(s.tone);
   m.hidden = true;
   plot.append(m);
   return m;
  });
  box.append(plot, xAxis(Array.from({
   length: n
  }, (_, i) => o.axis ? o.axis(i) : ""), "points"));
  if (o.series.length > 1 && o.legend !== false) box.append(legend(o.series.map(s => ({
   name: s.name,
   tone: s.tone,
   kind: "line"
  }))));
  const pick = (i, quiet) => {
   cursor.hidden = !!quiet;
   cursor.style.left = X(i) / 10 + "%";
   o.series.forEach((s, k) => {
    const v = s.values[i], m = marks[k];
    m.hidden = quiet || !finite(v);
    if (finite(v)) {
     m.style.left = X(i) / 10 + "%";
     m.style.top = Y(v) + "%";
    }
   });
   if (o.read) {
    const rows = o.read(i);
    read.set(rows);
    plot.setAttribute("aria-valuetext", [].concat(rows).filter(Boolean).map(r => r.value + " " + (r.label || "")).join(", "));
   }
   plot.setAttribute("aria-valuenow", String(i));
  };
  scrub(plot, n, "points", i => pick(i, false), o.aria);
  const start = o.active ?? Math.max(...o.series.map(s => lastFinite(s.values)));
  if (start >= 0) pick(start, true);
  return box;
 }
 function segbar(parts, o = {}) {
  const wrap = el("div", "vz-segwrap");
  const shown = parts.filter(p => finite(p.value) && p.value > 0);
  const total = o.total ?? shown.reduce((a, p) => a + p.value, 0);
  const bar = el("div", "vz-seg" + (o.tall ? " tall" : ""));
  bar.setAttribute("role", "img");
  bar.setAttribute("aria-label", (o.aria ? o.aria + ": " : "") + shown.map(p => p.name + " " + (o.fmt ? o.fmt(p.value) : fmt.num(p.value, 1)) + (total ? " (" + Math.round(p.value / total * 100) + "%)" : "")).join(", "));
  for (const p of shown) {
   const part = el("i");
   part.style.flexGrow = String(p.value);
   part.style.background = tone(p.tone);
   part.title = p.name + ": " + (o.fmt ? o.fmt(p.value) : fmt.num(p.value, 1));
   const share = total ? p.value / total : 0;
   const inkClass = p.ink === "dark" ? " dark" : p.ink === "light" ? " light" : " ink-" + (typeof p.tone === "number" ? "s" + p.tone : String(p.tone || "accent").replace(/[^a-z]/g, ""));
   if (o.tall && share >= .12) part.append(el("span", "vz-seg-label" + inkClass, o.share === false ? p.text || "" : Math.round(share * 100) + "%"));
   bar.append(part);
  }
  if (total > 0 && o.rest !== false) {
   const sum = shown.reduce((a, p) => a + p.value, 0);
   if (o.total != null && sum < total) {
    const rest = el("i", "vz-seg-rest");
    rest.style.flexGrow = String(total - sum);
    bar.append(rest);
   }
  }
  wrap.append(bar);
  if (o.legend !== false) wrap.append(legend(shown.map(p => ({
   name: p.name,
   tone: p.tone,
   value: o.legendValues ? o.fmt ? o.fmt(p.value) : fmt.num(p.value, 1) : null
  }))));
  return wrap;
 }
 function hbars(rows, o = {}) {
  const list = el("div", "vz-hbars");
  const max = o.max ?? Math.max(...rows.map(r => r.value).filter(finite), 0);
  for (const r of rows) {
   const row = el(r.onClick ? "button" : "div", "vz-hbar");
   if (r.onClick) {
    row.type = "button";
    row.onclick = r.onClick;
   }
   const head = el("div", "vz-hbar-head");
   const name = el("span", "vz-hbar-name", r.name);
   name.dir = "auto";
   head.append(name, el("span", "vz-hbar-value", r.text ?? (o.fmt ? o.fmt(r.value) : fmt.num(r.value))));
   const track = el("div", "vz-track"), fill = el("i");
   fill.style.width = (max > 0 && finite(r.value) ? Math.max(1, r.value / max * 100) : 0) + "%";
   fill.style.background = tone(r.tone || o.tone || "accent");
   track.append(fill);
   row.append(head, track);
   if (r.sub) row.append(el("div", "vz-hbar-sub", r.sub));
   list.append(row);
  }
  return list;
 }
 function meter(o) {
  const row = el("div", "vz-meter");
  const head = el("div", "vz-hbar-head");
  head.append(el("span", "vz-hbar-name", o.label), el("span", "vz-hbar-value", o.text ?? ""));
  const track = el("div", "vz-track" + (o.tone && o.tone !== "accent" ? " toned" : "")), fill = el("i");
  const ratio = finite(o.value) && o.max > 0 ? clamp(o.value / o.max, 0, 1) : 0;
  fill.style.width = ratio * 100 + "%";
  fill.style.background = tone(o.tone || "accent");
  track.style.setProperty("--vz-track", tone(o.tone || "accent"));
  track.setAttribute("role", "meter");
  track.setAttribute("aria-label", o.label);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(o.max));
  if (finite(o.value)) track.setAttribute("aria-valuenow", String(o.value));
  if (o.text) track.setAttribute("aria-valuetext", o.text);
  if (o.mark != null && o.max > 0) {
   const m = el("b", "vz-mark");
   m.style.left = clamp(o.mark / o.max * 100, 0, 100) + "%";
   track.append(m);
  }
  track.append(fill);
  row.append(head, track);
  if (o.sub) row.append(el("div", "vz-hbar-sub", o.sub));
  return row;
 }
 function ring(o) {
  const size = o.size || 96, stroke = o.stroke || 9, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const ratio = finite(o.value) && o.max > 0 ? clamp(o.value / o.max, 0, 1) : 0;
  const box = el("div", "vz-ring");
  box.style.width = box.style.height = size + "px";
  box.setAttribute("role", "meter");
  box.setAttribute("aria-label", o.aria || o.sub || "Progress");
  box.setAttribute("aria-valuemin", "0");
  box.setAttribute("aria-valuemax", String(o.max));
  if (finite(o.value)) box.setAttribute("aria-valuenow", String(o.value));
  const art = svg("svg", {
   viewBox: `0 0 ${size} ${size}`,
   "aria-hidden": "true"
  });
  const track = svg("circle", {
   cx: size / 2,
   cy: size / 2,
   r: r,
   class: "vz-ring-track",
   "stroke-width": stroke
  });
  track.style.stroke = `color-mix(in srgb, ${tone(o.tone || "accent")} 16%, var(--surf))`;
  art.append(track);
  if (ratio > 0) {
   const arc = svg("circle", {
    cx: size / 2,
    cy: size / 2,
    r: r,
    class: "vz-ring-arc",
    "stroke-width": stroke,
    "stroke-dasharray": `${(c * ratio).toFixed(2)} ${c.toFixed(2)}`,
    transform: `rotate(-90 ${size / 2} ${size / 2})`
   });
   arc.style.stroke = tone(o.tone || "accent");
   art.append(arc);
  }
  const text = el("div", "vz-ring-text");
  text.append(el("strong", "", o.text ?? (finite(o.value) ? fmt.num(o.value) : "")));
  if (o.sub) text.append(el("span", "", o.sub));
  box.append(art, text);
  return box;
 }
 function heat(cells, o = {}) {
  const box = el("div", "vz-chart vz-heat");
  const read = readout();
  box.append(read.node);
  const values = cells.map(c => c.value).filter(v => finite(v) && v > 0).sort((a, b) => a - b);
  const q = f => values.length ? values[Math.min(values.length - 1, Math.floor(values.length * f))] : 0;
  const cuts = o.cuts || [ q(.25), q(.5), q(.75) ];
  const start = (isoDate(cells[0]?.date || "2000-01-01").getUTCDay() - (o.weekStart ?? 0) + 7) % 7;
  const grid = el("div", "vz-heat-grid");
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", o.aria || "Calendar");
  const days = el("div", "vz-heat-days");
  days.setAttribute("aria-hidden", "true");
  const names = [ "S", "M", "T", "W", "T", "F", "S" ];
  days.append(el("span"));
  for (let i = 0; i < 7; i++) days.append(el("span", "", i % 2 === 0 ? names[((o.weekStart ?? 0) + i) % 7] : ""));
  for (let i = 0; i < start; i++) grid.append(el("i", "vz-heat-blank"));
  const today = localDay(), nodes = [];
  cells.forEach((c, i) => {
   const cell = el("button", "vz-heat-cell l" + heatLevel(c.value, cuts) + (c.value == null ? " none" : "") + (c.date === today ? " today" : ""));
   cell.type = "button";
   cell.setAttribute("aria-label", fmt.day(c.date) + ": " + (o.fmt ? o.fmt(c.value, c) : fmt.num(c.value)));
   cell.dataset.noTopicSwipe = "";
   const pick = () => {
    nodes.forEach(n => n.classList.remove("on"));
    cell.classList.add("on");
    read.set(o.read ? o.read(c) : [ {
     value: o.fmt ? o.fmt(c.value, c) : fmt.num(c.value),
     label: fmt.day(c.date)
    } ]);
   };
   cell.onclick = pick;
   cell.onpointerenter = e => {
    if (e.pointerType === "mouse") pick();
   };
   cell.onfocus = pick;
   nodes.push(cell);
   grid.append(cell);
   c._pick = pick;
  });
  const months = el("div", "vz-heat-months");
  months.setAttribute("aria-hidden", "true");
  let lastMonth = "";
  const weeks = Math.ceil((start + cells.length) / 7);
  months.style.gridTemplateColumns = `repeat(${weeks}, 1fr)`;
  for (let w = 0; w < weeks; w++) {
   const first = cells[Math.max(0, w * 7 - start)];
   const m = first ? first.date.slice(0, 7) : "";
   months.append(el("span", "", m && m !== lastMonth ? fmt.month(m) : ""));
   lastMonth = m || lastMonth;
  }
  grid.style.gridTemplateColumns = `repeat(${weeks}, 1fr)`;
  const body = el("div", "vz-heat-body");
  const right = el("div", "vz-heat-main");
  right.style.maxWidth = weeks * 34 + "px";
  right.append(months, grid);
  body.append(days, right);
  box.append(body);
  const key = el("div", "vz-heat-key");
  key.setAttribute("aria-hidden", "true");
  key.append(el("span", "", o.less || "Less"));
  for (let i = 0; i <= 4; i++) key.append(el("i", "vz-heat-cell l" + i));
  key.append(el("span", "", o.more || "More"));
  box.append(key);
  const pickAt = o.active != null ? cells[o.active] : [ ...cells ].reverse().find(c => c.date <= today) || cells.at(-1);
  pickAt?._pick?.();
  return box;
 }
 function stats(tiles, o = {}) {
  const grid = el("div", "vz-stats" + (o.cols === 3 ? " three" : ""));
  for (const t of tiles) {
   if (!t) continue;
   const tile = el("div", "vz-stat");
   tile.append(el("span", "vz-stat-label", t.label));
   const v = el("span", "vz-stat-value" + (t.quiet ? " quiet" : ""), t.value ?? "");
   if (t.unit) v.append(el("small", "", " " + t.unit));
   tile.append(v);
   if (t.delta?.text) {
    const d = el("span", "vz-delta " + (t.delta.tone || ""), t.delta.text);
    tile.append(d);
   }
   if (t.note) tile.append(el("span", "vz-stat-note", t.note));
   grid.append(tile);
  }
  return grid;
 }
 function legend(items) {
  const box = el("div", "vz-legend");
  for (const it of items) {
   const item = el("span", "vz-legend-item");
   const key = el("i", "vz-key " + (it.kind || "box"));
   key.style.background = tone(it.tone);
   item.append(key, el("span", "", it.name));
   if (it.value) item.append(el("strong", "", " " + it.value));
   box.append(item);
  }
  return box;
 }
 function table(head, rows, summary = "All values") {
  const details = el("details", "fn-chart-data vz-table");
  details.append(el("summary", "", summary));
  const t = el("table", "fn-chart-table");
  if (head?.length) {
   const tr = el("tr");
   for (const h of head) tr.append(el("th", "vz-th", h));
   t.append(tr);
  }
  for (const r of rows) {
   const tr = el("tr");
   r.forEach((c, i) => {
    const cell = el(i === 0 ? "th" : "td", "", c ?? "");
    if (i === 0) cell.dir = "auto";
    tr.append(cell);
   });
   t.append(tr);
  }
  details.append(t);
  return details;
 }
 function chip(text, status) {
  const c = el("span", "vz-chip " + (status || ""));
  c.append(el("i"), el("span", "", text));
  return c;
 }
 function spark(values, o = {}) {
  const w = 100, h = 28, vs = values.filter(finite);
  const box = el("span", "vz-spark");
  box.setAttribute("aria-hidden", "true");
  if (vs.length < 2) return box;
  const [lo, hi] = [ Math.min(...vs), Math.max(...vs) ];
  const X = i => i / (values.length - 1) * w, Y = v => h - 3 - (v - lo) / (hi - lo || 1) * (h - 6);
  let d = "", pen = false;
  values.forEach((v, i) => {
   if (!finite(v)) {
    pen = false;
    return;
   }
   d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1);
   pen = true;
  });
  const art = svg("svg", {
   viewBox: `0 0 ${w} ${h}`,
   preserveAspectRatio: "none"
  });
  const p = svg("path", {
   d: d,
   "vector-effect": "non-scaling-stroke"
  });
  p.style.stroke = tone(o.tone || "muted");
  art.append(p);
  box.append(art);
  const li = lastFinite(values), dot = el("i");
  dot.style.left = X(li) + "%";
  dot.style.top = Y(values[li]) / h * 100 + "%";
  dot.style.background = tone(o.dot || "accent");
  box.append(dot);
  return box;
 }
 window.KhalfanViz = {
  el: el,
  svg: svg,
  finite: finite,
  clamp: clamp,
  fmt: fmt,
  tone: tone,
  localDay: localDay,
  niceMax: niceMax,
  niceRange: niceRange,
  card: card,
  title: title,
  notice: notice,
  note: note,
  empty: empty,
  readout: readout,
  scrub: scrub,
  xAxis: xAxis,
  yTicks: yTicks,
  columns: columns,
  stack: stack,
  line: line,
  segbar: segbar,
  hbars: hbars,
  meter: meter,
  ring: ring,
  heat: heat,
  stats: stats,
  legend: legend,
  table: table,
  chip: chip,
  spark: spark
 };
 window.KhalfanTopicPlugins = window.KhalfanTopicPlugins || [];
})();
