(() => {
 "use strict";
 const SVG_NS = "http://www.w3.org/2000/svg";
 const MINUS = "−";
 const DAYS = [ "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun" ];
 const MONTHS = [ "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" ];
 const SPORTS = {
  soccer: "Football",
  hiking: "Hike",
  mountaineering: "Mountaineering",
  walking: "Walk",
  indoor_rowing: "Rowing",
  open_water_swimming: "Swim",
  lap_swimming: "Swim",
  strength_training: "Strength",
  breathwork: "Breathwork",
  cycling: "Ride",
  indoor_cycling: "Ride"
 };
 const isNum = v => typeof v === "number" && Number.isFinite(v);
 const two = n => String(n).padStart(2, "0");
 function pace(seconds) {
  if (!isNum(seconds) || seconds <= 0) return "n/a";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
 }
 function clock(seconds) {
  if (!isNum(seconds) || seconds < 0) return "n/a";
  const s = Math.round(seconds), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
 }
 function hours(seconds) {
  if (!isNum(seconds) || seconds <= 0) return "0m";
  const m = Math.round(seconds / 60), h = Math.floor(m / 60);
  return h ? `${h}h ${two(m % 60)}m` : `${m}m`;
 }
 function km(value, digits) {
  if (!isNum(value)) return "n/a";
  return value.toFixed(digits ?? (value >= 100 ? 0 : value >= 10 ? 1 : 2));
 }
 const whole = v => isNum(v) ? String(Math.round(v)) : "n/a";
 const decimalHours = seconds => isNum(seconds) ? (seconds / 3600).toFixed(1) : "n/a";
 const signed = (v, unit = "") => isNum(v) ? (v < 0 ? MINUS : "+") + Math.abs(Math.round(v)) + unit : "n/a";
 function delta(seconds) {
  if (!isNum(seconds) || Math.abs(seconds) < 1) return "same";
  return (seconds < 0 ? MINUS : "+") + clock(Math.abs(seconds));
 }
 function parseDay(iso) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return {
   y: y,
   m: m,
   d: d,
   dow: dow
  };
 }
 function dayLabel(iso, weekday = false) {
  const p = parseDay(iso);
  if (!p.d) return "";
  return (weekday ? DAYS[p.dow] + " " : "") + `${p.d} ${MONTHS[p.m - 1]}`;
 }
 function range(fromIso, toIso) {
  const a = parseDay(fromIso), b = parseDay(toIso);
  return a.m === b.m ? `${a.d} to ${b.d} ${MONTHS[b.m - 1]}` : `${dayLabel(fromIso)} to ${dayLabel(toIso)}`;
 }
 const sport = type => SPORTS[type] || String(type || "Activity").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
 const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
 function paceTicks(fast, slow, count = 3) {
  const steps = [ 15, 30, 60, 120, 300, 600, 900 ];
  const span = Math.max(1, slow - fast);
  const step = steps.find(s => span / s <= count) || steps[steps.length - 1];
  const ticks = [];
  for (let t = Math.ceil(fast / step) * step; t <= slow; t += step) ticks.push(t);
  return ticks;
 }
 function niceTicks(lo, hi, count = 3) {
  const span = Math.max(1e-9, hi - lo), raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [ 1, 2, 2.5, 5, 10 ].map(f => f * mag).find(s => span / s <= count) || 10 * mag;
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
  return ticks;
 }
 function quantile(values, q) {
  const sorted = values.filter(isNum).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * q))];
 }
 function zoneOf(hr, zones) {
  if (!isNum(hr) || !zones?.length) return null;
  let found = null;
  for (const z of zones) if (isNum(z.lo) && hr >= z.lo) found = z.z;
  return found;
 }
 function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 }
 function svg(tag, attrs = {}, text) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  if (text != null) n.textContent = text;
  return n;
 }
 function section(title, subtitle) {
  const box = el("section", "rc-sec");
  const head = el("div", "rc-sec-head");
  if (title) head.append(el("h3", "rc-h", title));
  if (subtitle) head.append(el("p", "rc-sub", subtitle));
  box.append(head);
  return box;
 }
 function isolate(node) {
  for (const type of [ "pointerdown", "contextmenu" ]) {
   node.addEventListener(type, e => {
    e.stopPropagation();
    if (type === "contextmenu") e.preventDefault();
   });
  }
  return node;
 }
 const painters = new WeakMap;
 const observer = typeof ResizeObserver === "function" ? new ResizeObserver(entries => {
  for (const entry of entries) {
   if (!entry.target.isConnected) {
    observer.unobserve(entry.target);
    continue;
   }
   const width = Math.round(entry.contentRect.width);
   if (width > 0) painters.get(entry.target)?.(width);
  }
 }) : null;
 function responsive(box, draw) {
  let drawn = 0;
  const paint = width => {
   if (Math.abs(width - drawn) < 2) return;
   drawn = width;
   box.replaceChildren(draw(width));
  };
  painters.set(box, paint);
  if (observer) observer.observe(box); else requestAnimationFrame(() => paint(box.clientWidth || 320));
  return box;
 }
 function header(card, opts = {}) {
  const run = card.run || {};
  const head = el("header", "rc-head");
  const kicker = el("div", "rc-kicker", [ opts.kicker, run.label, run.place ].filter(Boolean).join(" · "));
  const title = el("div", "rc-title", run.name || run.label || "Run");
  const when = [ dayLabel(run.date, true), String(run.start || "").slice(11, 16) ].filter(Boolean);
  if (run.te_label) {
   const effect = String(run.te_label).toLowerCase().replace(/_/g, " ");
   when.push(effect.charAt(0).toUpperCase() + effect.slice(1) + (isNum(run.te) ? ` ${run.te.toFixed(1)}` : ""));
  }
  head.append(kicker);
  if (opts.title !== false) head.append(title);
  head.append(el("div", "rc-when", when.join(" · ")));
  return head;
 }
 function hilly(run) {
  return isNum(run.gap) && isNum(run.up) && isNum(run.km) && run.km > 0 && run.up / run.km >= 15;
 }
 function tiles(card) {
  const run = card.run || {};
  const list = [ [ "Distance", km(run.km), "km" ], [ "Time", clock(run.s), "" ], [ "Avg pace", pace(run.pace), "/km" ] ];
  if (hilly(run)) list.push([ "Grade-adjusted", pace(run.gap), "/km" ]);
  list.push([ "Avg heart rate", whole(run.hr), "bpm" ]);
  if (hilly(run)) list.push([ "Climb", isNum(run.up) ? "+" + Math.round(run.up) : "n/a", "m" ]); else {
   list.push([ "Max heart rate", whole(run.max_hr), "bpm" ]);
   if (isNum(run.cadence)) list.push([ "Cadence", whole(run.cadence), "spm" ]); else list.push([ "Climb", isNum(run.up) ? "+" + Math.round(run.up) : "n/a", "m" ]);
  }
  const grid = el("dl", "rc-tiles");
  for (const [label, value, unit] of list) {
   const tile = el("div", "rc-tile");
   const dd = el("dd", "rc-tile-value", value);
   if (unit && value !== "n/a") dd.append(el("span", "rc-unit", " " + unit));
   tile.append(el("dt", "rc-tile-label", label), dd);
   grid.append(tile);
  }
  return grid;
 }
 const GUTTER = 38, RIGHT = 24, HEAD = 22, GAP = 12, AXIS = 22;
 function profilePanels(card) {
  const p = card.profile, run = card.run || {};
  if (!p?.d?.length || !p.pace?.some(isNum)) return null;
  const panels = [ {
   key: "pace",
   label: "Pace",
   unit: "/km",
   values: p.pace,
   height: 86,
   invert: true,
   fmt: v => pace(v),
   idle: `avg ${pace(run.pace)} /km`
  } ];
  if (p.hr?.some(isNum)) panels.push({
   key: "hr",
   label: "Heart rate",
   unit: "bpm",
   values: p.hr,
   height: 78,
   fmt: v => whole(v),
   idle: `avg ${whole(run.hr)}` + (isNum(run.max_hr) ? ` · max ${whole(run.max_hr)}` : "") + " bpm"
  });
  if (p.elev?.some(isNum)) panels.push({
   key: "elev",
   label: "Elevation",
   unit: "m",
   values: p.elev,
   height: 50,
   fmt: v => whole(v),
   idle: isNum(run.up) ? `+${whole(run.up)} m · ${MINUS}${whole(run.down)} m` : ""
  });
  return panels;
 }
 function profileHeight(panels) {
  return panels.reduce((sum, panel) => sum + HEAD + panel.height + GAP, 0) - GAP + AXIS;
 }
 function domain(panel) {
  const values = panel.values.filter(isNum);
  if (panel.key === "pace") {
   const fast = Math.min(...values), slow = Math.min(Math.max(...values), quantile(values, .95) * 1.25);
   const pad = Math.max(10, (slow - fast) * .08);
   return [ Math.max(60, fast - pad), Math.max(fast + 30, slow + pad) ];
  }
  if (panel.key === "hr") {
   const lo = Math.min(...values) - 6, hi = Math.max(...values) + 6;
   return [ Math.floor(lo / 10) * 10, Math.ceil(hi / 10) * 10 ];
  }
  const lo = Math.min(...values), hi = Math.max(...values), pad = Math.max(3, (hi - lo) * .12);
  return [ lo - pad, hi + pad ];
 }
 function linePath(xs, ys) {
  let d = "", pen = false;
  for (let i = 0; i < xs.length; i++) {
   if (!isNum(ys[i])) {
    pen = false;
    continue;
   }
   d += (pen ? "L" : "M") + xs[i].toFixed(1) + " " + ys[i].toFixed(1);
   pen = true;
  }
  return d;
 }
 function drawProfile(card, panels, width) {
  const p = card.profile, zones = card.zones || [];
  const total = p.d[p.d.length - 1] || 1;
  const plotW = Math.max(120, width - GUTTER - RIGHT);
  const x = d => GUTTER + d / total * plotW;
  const height = profileHeight(panels);
  const root = svg("svg", {
   class: "rc-profile",
   viewBox: `0 0 ${width} ${height}`,
   width: width,
   height: height,
   role: "img",
   tabindex: 0,
   "aria-label": profileSummary(card, panels)
  });
  const xs = p.d.map(x);
  let top = 0;
  const layers = [];
  for (const panel of panels) {
   const y0 = top + HEAD, y1 = y0 + panel.height;
   const [lo, hi] = domain(panel);
   const y = v => {
    const t = (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1);
    return panel.invert ? y0 + t * panel.height : y1 - t * panel.height;
   };
   const g = svg("g", {
    class: "rc-panel rc-panel-" + panel.key
   });
   root.append(g);
   const name = svg("text", {
    x: GUTTER,
    y: top + 13,
    class: "rc-panel-name"
   }, panel.label);
   const value = svg("text", {
    x: GUTTER + plotW,
    y: top + 13,
    class: "rc-panel-value",
    "text-anchor": "end"
   }, panel.idle);
   g.append(name, value);
   if (panel.key === "hr") {
    for (const z of zones) {
     if (!isNum(z.lo)) continue;
     const zlo = Math.max(lo, z.lo), zhi = Math.min(hi, isNum(z.hi) ? z.hi + 1 : hi);
     if (zhi <= zlo) continue;
     g.append(svg("rect", {
      x: GUTTER,
      y: y(zhi),
      width: plotW,
      height: Math.max(0, y(zlo) - y(zhi)),
      class: `rc-zone-band rc-z${z.z}`
     }));
     if (y(zlo) - y(zhi) >= 10) {
      g.append(svg("text", {
       x: GUTTER + plotW + 4,
       y: (y(zlo) + y(zhi)) / 2 + 3.5,
       class: "rc-zone-name"
      }, "Z" + z.z));
     }
    }
   }
   let ticks = panel.key === "pace" ? paceTicks(lo, hi) : niceTicks(lo, hi, panel.key === "hr" ? 4 : 3);
   if (panel.key === "elev" && ticks.length > 2) ticks = [ ticks[0], ticks[ticks.length - 1] ];
   for (const t of ticks) {
    if (t < lo || t > hi) continue;
    g.append(svg("line", {
     x1: GUTTER,
     x2: GUTTER + plotW,
     y1: y(t),
     y2: y(t),
     class: "rc-grid"
    }));
    g.append(svg("text", {
     x: GUTTER - 6,
     y: y(t) + 3.5,
     class: "rc-tick",
     "text-anchor": "end"
    }, panel.key === "pace" ? pace(t) : String(t)));
   }
   const ys = panel.values.map(v => isNum(v) ? y(v) : null);
   if (panel.key !== "hr") {
    const base = y1;
    let area = "";
    let run = [];
    const flush = () => {
     if (run.length > 1) area += "M" + run[0][0].toFixed(1) + " " + base + run.map(([px, py]) => "L" + px.toFixed(1) + " " + py.toFixed(1)).join("") + "L" + run[run.length - 1][0].toFixed(1) + " " + base + "Z";
     run = [];
    };
    ys.forEach((py, i) => {
     if (py == null) flush(); else run.push([ xs[i], py ]);
    });
    flush();
    g.append(svg("path", {
     d: area,
     class: "rc-area rc-area-" + panel.key
    }));
   }
   g.append(svg("path", {
    d: linePath(xs, ys),
    class: "rc-line rc-line-" + panel.key
   }));
   layers.push({
    panel: panel,
    ys: ys,
    value: value,
    y0: y0,
    y1: y1
   });
   top = y1 + GAP;
  }
  const axisY = height - AXIS + 15;
  const step = total <= 4 ? 1 : total <= 10 ? 2 : total <= 25 ? 5 : 10;
  const endLabel = svg("text", {
   x: GUTTER + plotW,
   y: axisY,
   class: "rc-tick",
   "text-anchor": "end"
  }, `${km(total, total >= 10 ? 1 : 2)} km`);
  for (let t = 0; t < total; t += step) {
   if (x(t) > GUTTER + plotW - 58) break;
   root.append(svg("text", {
    x: x(t),
    y: axisY,
    class: "rc-tick",
    "text-anchor": t === 0 ? "start" : "middle"
   }, String(t)));
  }
  root.append(endLabel);
  const hair = svg("line", {
   class: "rc-hair",
   y1: HEAD - 4,
   y2: height - AXIS + 2,
   visibility: "hidden"
  });
  const dots = layers.map(l => svg("circle", {
   r: 4,
   class: "rc-dot rc-dot-" + l.panel.key,
   visibility: "hidden"
  }));
  const pill = svg("text", {
   class: "rc-scrub-km",
   y: axisY,
   "text-anchor": "middle",
   visibility: "hidden"
  });
  const pillBg = svg("rect", {
   class: "rc-scrub-bg",
   y: axisY - 11,
   height: 15,
   rx: 4,
   visibility: "hidden"
  });
  root.append(hair, ...dots, pillBg, pill);
  const hit = svg("rect", {
   x: GUTTER,
   y: 0,
   width: plotW,
   height: height - AXIS + 4,
   class: "rc-hit"
  });
  root.append(hit);
  let index = -1, idleTimer = null;
  const show = i => {
   index = Math.max(0, Math.min(p.d.length - 1, i));
   const px = xs[index];
   for (const n of [ hair, pill, pillBg, ...dots ]) n.setAttribute("visibility", "visible");
   hair.setAttribute("x1", px);
   hair.setAttribute("x2", px);
   layers.forEach((l, k) => {
    const v = l.panel.values[index];
    if (isNum(v)) {
     dots[k].setAttribute("cx", px);
     dots[k].setAttribute("cy", l.ys[index]);
     l.value.textContent = l.panel.fmt(v) + " " + l.panel.unit;
    } else {
     dots[k].setAttribute("visibility", "hidden");
     l.value.textContent = "n/a";
    }
   });
   pill.textContent = `${km(p.d[index], 1)} km`;
   const half = 26, cx = Math.max(GUTTER + half, Math.min(GUTTER + plotW - half, px));
   pill.setAttribute("x", cx);
   pillBg.setAttribute("x", cx - half);
   pillBg.setAttribute("width", half * 2);
  };
  const hide = () => {
   index = -1;
   for (const n of [ hair, pill, pillBg, ...dots ]) n.setAttribute("visibility", "hidden");
   layers.forEach(l => {
    l.value.textContent = l.panel.idle;
   });
  };
  const nearest = clientX => {
   const box = root.getBoundingClientRect();
   const px = (clientX - box.left) * (width / (box.width || width));
   const d = (px - GUTTER) / plotW * total;
   let best = 0;
   for (let i = 1; i < p.d.length; i++) if (Math.abs(p.d[i] - d) < Math.abs(p.d[best] - d)) best = i;
   return best;
  };
  let active = false;
  hit.addEventListener("pointerdown", e => {
   active = true;
   clearTimeout(idleTimer);
   try {
    hit.setPointerCapture(e.pointerId);
   } catch {}
   show(nearest(e.clientX));
  });
  hit.addEventListener("pointermove", e => {
   if (active || e.pointerType === "mouse") {
    clearTimeout(idleTimer);
    show(nearest(e.clientX));
   }
  });
  const release = e => {
   active = false;
   clearTimeout(idleTimer);
   idleTimer = setTimeout(hide, e.pointerType === "mouse" ? 0 : 2200);
  };
  hit.addEventListener("pointerup", release);
  hit.addEventListener("pointercancel", release);
  hit.addEventListener("pointerleave", e => {
   if (e.pointerType === "mouse") release(e);
  });
  root.addEventListener("keydown", e => {
   const stepBy = {
    ArrowRight: 1,
    ArrowLeft: -1,
    End: Infinity,
    Home: -Infinity
   }[e.key];
   if (stepBy == null) {
    if (e.key === "Escape") hide();
    return;
   }
   e.preventDefault();
   e.stopPropagation();
   const next = index < 0 ? 0 : index + (isFinite(stepBy) ? stepBy * Math.max(1, Math.round(p.d.length / 40)) : stepBy);
   show(Math.max(0, Math.min(p.d.length - 1, next)));
  });
  root.addEventListener("blur", hide);
  isolate(root);
  return root;
 }
 function profileSummary(card, panels) {
  const run = card.run || {};
  const parts = [ `Along ${km(run.km)} km:` ];
  for (const panel of panels) parts.push(`${panel.label.toLowerCase()} ${panel.idle}`);
  return parts.join(" ") + ". Use the arrow keys to read values along the run; the splits table lists every kilometre.";
 }
 function profile(card) {
  const panels = profilePanels(card);
  if (!panels) return null;
  const box = section("Along the run", "Touch and drag across the charts to read any point.");
  const chart = el("div", "rc-chart");
  chart.style.height = profileHeight(panels) + "px";
  box.append(responsive(chart, width => drawProfile(card, panels, width)));
  return box;
 }
 function splits(card) {
  const data = card.splits;
  if (!data?.rows?.length) return null;
  const laps = data.kind === "laps";
  const rows = data.rows.filter(r => isNum(r.pace) || isNum(r.s));
  const withGap = !laps && hilly(card.run || {}) && rows.some(r => isNum(r.gap));
  const box = section(laps ? "Laps" : "Splits", laps ? "As recorded on the watch." : withGap ? "GAP is grade-adjusted pace for the same kilometre." : null);
  const speeds = rows.map(r => isNum(r.pace) && r.pace > 0 ? 1e3 / r.pace : 0);
  const top = Math.max(...speeds, .001);
  const fastest = laps ? -1 : speeds.indexOf(Math.max(...speeds.filter((_, i) => rows[i].km >= .5), 0));
  const table = el("table", "rc-table rc-splits");
  const head = el("tr");
  const columns = laps ? [ "Lap", "Dist", "Time", "Pace", "HR" ] : [ "Km", "Pace", ...withGap ? [ "GAP" ] : [], "HR", "Elev" ];
  for (const c of columns) {
   const th = el("th", "rc-col-" + c.toLowerCase(), c);
   th.scope = "col";
   head.append(th);
  }
  const thead = el("thead");
  thead.append(head);
  table.append(thead);
  const body = el("tbody");
  rows.forEach((r, i) => {
   const tr = el("tr");
   if (i === fastest) tr.className = "rc-best";
   const label = laps ? String(r.n) : r.km < .95 ? km(r.km, 2) : String(r.n);
   const th = el("th", "rc-col-n", label);
   th.scope = "row";
   tr.append(th);
   if (laps) tr.append(el("td", "rc-num", km(r.km, 2)), el("td", "rc-num", clock(r.s)));
   const cell = el("td", "rc-pace-cell");
   const track = el("span", "rc-track");
   const bar = el("span", "rc-fill");
   bar.style.width = Math.max(6, Math.round(speeds[i] / top * 100)) + "%";
   track.append(bar);
   cell.append(track, el("span", "rc-num rc-pace-value", pace(r.pace)));
   tr.append(cell);
   if (withGap) tr.append(el("td", "rc-num rc-muted", pace(r.gap)));
   const hr = el("td", "rc-num rc-hr-cell");
   const zone = zoneOf(r.hr, card.zones);
   if (zone) {
    const dot = el("span", `rc-zdot rc-z${zone}`);
    dot.title = "Zone " + zone;
    hr.append(dot);
   }
   hr.append(document.createTextNode(whole(r.hr)));
   tr.append(hr);
   if (!laps) {
    const elev = el("td", "rc-num rc-elev-cell");
    if (isNum(r.up) || isNum(r.down)) {
     elev.append(el("span", "rc-up", "+" + whole(r.up || 0)), el("span", "rc-down", " " + MINUS + whole(r.down || 0)));
    } else elev.textContent = "n/a";
    tr.append(elev);
   }
   body.append(tr);
  });
  table.append(body);
  const limit = 10;
  if (rows.length > limit + 2) {
   const extra = [ ...body.children ].slice(limit);
   for (const tr of extra) tr.hidden = true;
   const more = el("button", "rc-more", `Show all ${rows.length} ${laps ? "laps" : "splits"}`);
   more.type = "button";
   more.onclick = () => {
    for (const tr of extra) tr.hidden = false;
    more.remove();
   };
   box.append(table, more);
  } else box.append(table);
  return box;
 }
 function zonesSection(card) {
  const zones = (card.zones || []).filter(z => isNum(z.s));
  const total = zones.reduce((sum, z) => sum + z.s, 0);
  if (!total) return null;
  const box = section("Heart rate zones", "Time in each zone, using the zones your watch applied to this run.");
  const bar = el("div", "rc-zbar");
  bar.setAttribute("aria-hidden", "true");
  for (const z of zones) {
   if (z.s <= 0) continue;
   const part = el("span", `rc-zseg rc-z${z.z}`);
   part.style.flexGrow = String(z.s);
   bar.append(part);
  }
  const list = el("ul", "rc-zlist");
  for (const z of zones) {
   const li = el("li", "rc-zrow" + (z.s > 0 ? "" : " rc-zero"));
   const name = el("span", "rc-zname");
   name.append(el("span", `rc-zdot rc-z${z.z}`), document.createTextNode("Z" + z.z));
   const bounds = isNum(z.hi) ? `${z.lo} to ${z.hi} bpm` : `${z.lo}+ bpm`;
   const share = Math.round(z.s / total * 100);
   li.append(name, el("span", "rc-zrange", bounds), el("span", "rc-num rc-ztime", clock(z.s)), el("span", "rc-num rc-zpct", share + "%"));
   list.append(li);
  }
  box.append(bar, list);
  return box;
 }
 function routeNote(row) {
  if (row.route === "same") return "same route";
  if (row.route === "shared") return `${km(row.shared_km, 1)} km shared`;
  return "nearby start";
 }
 function stretchVerdict(rows) {
  const mine = rows.find(r => r.this), others = rows.filter(r => !r.this && isNum(r.s));
  if (!mine || !isNum(mine.s) || !others.length) return "";
  const last = others[0];
  const best = others.reduce((a, b) => b.s < a.s ? b : a);
  const diff = mine.s - last.s;
  const label = dayLabel(last.date) + (others.length > 1 ? " (last visit)" : "");
  let text = "This run was " + (Math.abs(diff) < 5 ? `level with ${label}` : `${clock(Math.abs(diff))} ${diff < 0 ? "quicker" : "slower"} than ${label}`);
  if (mine.s < best.s - 4) text += ". That is your best time on this stretch."; else if (best !== last) text += `. Best here: ${clock(best.s)} on ${dayLabel(best.date)}.`; else if (others.length > 1) text += ", which is also your best here."; else text += ".";
  return text;
 }
 function samePlace(card) {
  const sp = card.same_place, run = card.run || {};
  if (!sp?.rows?.length) return null;
  const where = sp.place || "here";
  const subtitle = `${plural(sp.visits, "earlier visit")} since ${dayLabel(sp.first)}` + (sp.visits > sp.rows.length ? `; the ${sp.rows.length} closest matches are below.` : ".");
  const box = section("Same place · " + where, subtitle);
  const st = sp.stretch;
  if (st?.rows?.length > 1) {
   const block = el("div", "rc-stretch");
   block.append(el("div", "rc-stretch-title", "Shared stretch"), el("p", "rc-sub", `Km ${km(st.from_km, 1)} to ${km(st.to_km, 1)} of this run: ${km(st.km, 1)} km, +${whole(st.up)} m. A shorter bar is faster.`));
   const longest = Math.max(...st.rows.map(r => r.s || 0), 1);
   const list = el("div", "rc-hbars");
   for (const r of st.rows) {
    const row = el("div", "rc-hbar-row" + (r.this ? " rc-this" : ""));
    const line = el("div", "rc-hbar-line");
    line.append(el("span", "rc-hbar-label", r.this ? "This run" : dayLabel(r.date) + (r.type === "hiking" ? " · hike" : "")));
    const value = el("span", "rc-hbar-value");
    value.append(el("span", "rc-num rc-strong", clock(r.s)));
    if (isNum(r.hr)) value.append(el("span", "rc-num rc-muted", ` · ${r.hr} bpm`));
    line.append(value);
    const track = el("div", "rc-hbar-track");
    const fill = el("span", "rc-hbar-fill");
    fill.style.width = Math.max(3, Math.round((r.s || 0) / longest * 100)) + "%";
    track.append(fill);
    row.append(line, track);
    list.append(row);
   }
   block.append(list);
   const verdict = stretchVerdict(st.rows);
   if (verdict) block.append(el("p", "rc-note", verdict));
   box.append(block);
  }
  const table = el("table", "rc-table rc-visits");
  const head = el("tr");
  for (const c of [ "Date", "Km", "Time", "Pace", "HR", "Climb" ]) {
   const th = el("th", "", c);
   th.scope = "col";
   head.append(th);
  }
  const thead = el("thead");
  thead.append(head);
  table.append(thead);
  const body = el("tbody");
  const rows = [ {
   ...run,
   this: true
  }, ...sp.rows ];
  for (const r of rows) {
   const tr = el("tr", r.this ? "rc-this" : "");
   const th = el("th", "rc-visit-date");
   th.scope = "row";
   th.append(el("span", "rc-visit-day", r.this ? "This run" : dayLabel(r.date)));
   th.append(el("span", "rc-visit-note", r.this ? dayLabel(r.date) : (r.type === "hiking" ? "hike · " : "") + routeNote(r)));
   tr.append(th, el("td", "rc-num", km(r.km, r.km >= 10 ? 1 : 2)), el("td", "rc-num", clock(r.s)), el("td", "rc-num", pace(r.pace)), el("td", "rc-num", whole(r.hr)), el("td", "rc-num", isNum(r.up) ? "+" + Math.round(r.up) : "n/a"));
   body.append(tr);
  }
  table.append(body);
  box.append(table);
  return box;
 }
 function columns(items, {height: height, label: label, value: value, current: current, title: title, ariaLabel: ariaLabel, readout: readout, initial: initial}) {
  const wrap = el("div", "rc-cols");
  wrap.style.setProperty("--rc-col-h", height + "px");
  const max = Math.max(...items.map(value), .001);
  items.forEach((item, i) => {
   const v = value(item);
   const col = el("button", "rc-col" + (current(item) ? " rc-current" : "") + (item.future ? " rc-future" : ""));
   col.type = "button";
   col.setAttribute("aria-label", ariaLabel(item));
   const top = el("span", "rc-col-value rc-num", title(item, i) || "");
   const track = el("span", "rc-col-track");
   const bar = el("span", "rc-col-bar");
   bar.style.height = v > 0 ? Math.max(3, Math.round(v / max * 100)) + "%" : "0";
   track.append(bar);
   col.append(top, track, el("span", "rc-col-label", label(item, i)));
   col.addEventListener("click", () => {
    for (const c of wrap.children) c.classList.toggle("rc-picked", c === col);
    readout.textContent = ariaLabel(item);
   });
   wrap.append(col);
  });
  if (initial) readout.textContent = initial;
  return isolate(wrap);
 }
 function weekSection(card) {
  const wk = card.week;
  if (!wk?.days?.length) return null;
  const days = wk.days;
  const total = days.reduce((a, d) => ({
   km: a.km + (d.km || 0),
   s: a.s + (d.s || 0),
   runs: a.runs + (d.runs || 0),
   up: a.up + (d.up || 0)
  }), {
   km: 0,
   s: 0,
   runs: 0,
   up: 0
  });
  const box = section("This week", range(days[0].date, days[6].date));
  const stats = el("dl", "rc-tiles rc-week-tiles");
  const weeks = wk.weeks || [];
  const previous = weeks.length > 1 ? weeks[weeks.length - 2] : null;
  const history = weeks.slice(0, -1).slice(-4);
  const avg = history.length ? history.reduce((a, w) => a + (w.km || 0), 0) / history.length : null;
  for (const [label, val, unit] of [ [ "Running", km(total.km, 1), "km" ], [ "Time", hours(total.s), "" ], [ "Runs", String(total.runs), "" ], [ "Climb", "+" + Math.round(total.up), "m" ] ]) {
   const tile = el("div", "rc-tile");
   const dd = el("dd", "rc-tile-value", val);
   if (unit) dd.append(el("span", "rc-unit", " " + unit));
   tile.append(el("dt", "rc-tile-label", label), dd);
   stats.append(tile);
  }
  box.append(stats);
  const readout = el("p", "rc-readout");
  readout.setAttribute("aria-live", "polite");
  const dayDesc = d => {
   const parts = [ `${dayLabel(d.date, true)}: ` + (d.runs ? `${km(d.km, 1)} km in ${hours(d.s)}` + (d.up >= 20 ? `, +${Math.round(d.up)} m` : "") : d.future ? "still to come" : d.today ? "no run yet" : "no run") ];
   for (const o of d.other || []) parts.push(`${sport(o.type)} ${hours(o.s)}`);
   return parts.join(" · ");
  };
  const thisDay = days.find(d => d.this);
  box.append(readout, columns(days, {
   height: 64,
   value: d => d.km || 0,
   current: d => d.this,
   label: d => DAYS[parseDay(d.date).dow].charAt(0) + (d.other?.length ? "•" : ""),
   title: d => d.km > 0 ? km(d.km, 1) : "",
   ariaLabel: dayDesc,
   readout: readout,
   initial: thisDay ? dayDesc(thisDay) : ""
  }));
  const others = days.flatMap(d => (d.other || []).map(o => `${sport(o.type)} on ${DAYS[parseDay(d.date).dow]} (${hours(o.s)})`));
  if (others.length) box.append(el("p", "rc-note", "• Other training: " + others.join(", ") + "."));
  if (weeks.length > 1) {
   const trend = el("div", "rc-trend");
   const compare = [];
   if (previous) compare.push(`last week ${km(previous.km, 1)} km`);
   if (isNum(avg)) compare.push(`the ${history.length} weeks before averaged ${km(avg, 1)} km`);
   trend.append(el("div", "rc-stretch-title", `Last ${weeks.length} weeks`), el("p", "rc-sub", compare.length ? "For comparison: " + compare.join("; ") + "." : ""));
   const weekReadout = el("p", "rc-readout");
   weekReadout.setAttribute("aria-live", "polite");
   const peak = Math.max(...weeks.map(w => w.km || 0));
   const weekDesc = w => `Week of ${dayLabel(w.start)}${w.partial ? " (so far)" : ""}: ${km(w.km, 1)} km, ${plural(w.runs, "run")}, ${hours(w.s)}` + (w.up >= 20 ? `, +${Math.round(w.up)} m` : "");
   trend.append(weekReadout, columns(weeks, {
    height: 56,
    value: w => w.km || 0,
    current: w => w.partial,
    label: (w, i) => i % 2 === (weeks.length - 1) % 2 ? dayLabel(w.start) : "",
    title: w => w.partial || w.km === peak && w.km > 0 ? km(w.km, 1) : "",
    ariaLabel: weekDesc,
    readout: weekReadout,
    initial: weekDesc(weeks[weeks.length - 1])
   }));
   box.append(trend);
  }
  return box;
 }
 function monthSection(card, opts = {}) {
  const months = (card.months || []).slice().reverse();
  if (!months.length || !months.some(m => m.runs)) return null;
  const box = section(opts.title === undefined ? "Month by month" : opts.title, "Newest first; the highlighted month is still in progress. Pace counts flat runs only (under 15 m of climb per km), so trail days do not hide road fitness.");
  const year = parseDay(card.run?.date).y;
  const peak = Math.max(...months.map(m => m.km || 0), .001);
  const table = el("table", "rc-table rc-months");
  const head = el("tr");
  for (const c of [ "Month", "Km", "Hours", "Climb", "HR", "Pace" ]) {
   const th = el("th", "", c);
   th.scope = "col";
   head.append(th);
  }
  const thead = el("thead");
  thead.append(head);
  table.append(thead);
  const body = el("tbody");
  for (const m of months) {
   const [y, mm] = m.month.split("-").map(Number);
   const tr = el("tr", m.partial ? "rc-this" : "");
   const th = el("th", "rc-visit-date");
   th.scope = "row";
   th.append(el("span", "rc-visit-day", MONTHS[mm - 1] + (y !== year ? ` ${y}` : "")), el("span", "rc-visit-note", m.runs ? plural(m.runs, "run") : "no runs"));
   const dist = el("td", "rc-dist-cell");
   const track = el("span", "rc-track");
   const fill = el("span", "rc-fill");
   fill.style.width = m.km > 0 ? Math.max(4, Math.round(m.km / peak * 100)) + "%" : "0";
   track.append(fill);
   dist.append(track, el("span", "rc-num rc-dist-value", m.runs ? km(m.km, 1) : "0"));
   tr.append(th, dist, el("td", "rc-num", m.runs ? decimalHours(m.s) : ""), el("td", "rc-num", m.runs ? "+" + Math.round(m.up || 0) : ""), el("td", "rc-num", m.runs ? whole(m.hr) : ""), el("td", "rc-num", isNum(m.flat_pace) ? pace(m.flat_pace) : m.runs ? "n/a" : ""));
   body.append(tr);
  }
  table.append(body);
  box.append(table);
  const limit = opts.limit;
  if (limit && months.length > limit + 1) {
   const extra = [ ...body.children ].slice(limit);
   for (const tr of extra) tr.hidden = true;
   const more = el("button", "rc-more", `Show ${extra.length} earlier months`);
   more.type = "button";
   more.onclick = () => {
    for (const tr of extra) tr.hidden = false;
    more.remove();
   };
   box.append(more);
  }
  return box;
 }
 const SECTIONS = {
  profile: profile,
  splits: splits,
  zones: zonesSection,
  samePlace: samePlace,
  week: weekSection,
  months: monthSection
 };
 function render(card, opts = {}) {
  const root = el("section", "rc");
  const run = card?.run || {};
  root.setAttribute("aria-label", `Run card: ${run.name || "run"}, ${dayLabel(run.date, true)}`);
  root.append(header(card, opts), tiles(card));
  for (const name of opts.sections || Object.keys(SECTIONS)) {
   try {
    const part = SECTIONS[name]?.(card, opts[name] || {});
    if (part) root.append(part);
   } catch (error) {
    console.warn("run card section failed", error);
   }
  }
  if (opts.coachLabel !== false) root.append(el("div", "rc-coach-label", "Coach notes"));
  return root;
 }
 globalThis.KhalfanRunCard = {
  render: render,
  parts: SECTIONS,
  accepts: card => !!card && card.kind === "run" && card.v === 1 && !!card.run,
  format: {
   pace: pace,
   clock: clock,
   hours: hours,
   decimalHours: decimalHours,
   km: km,
   signed: signed,
   delta: delta,
   dayLabel: dayLabel,
   range: range,
   paceTicks: paceTicks,
   niceTicks: niceTicks,
   zoneOf: zoneOf,
   plural: plural,
   parseDay: parseDay
  },
  kit: {
   el: el,
   svg: svg,
   section: section,
   isolate: isolate,
   responsive: responsive,
   columns: columns,
   isNum: isNum,
   MONTHS: MONTHS,
   DAYS: DAYS
  }
 };
})();
