"use strict";

window.KhalfanTopicPlugins = window.KhalfanTopicPlugins || [];

window.KhalfanTopicPlugins.push(function tasksTopic(ctx) {
 const V = ctx.viz;
 if (!V) return null;
 const {el: el, fmt: fmt, finite: finite} = V;
 const LISTS = [ [ "open", "To do" ], [ "later", "Later" ], [ "waiting", "Waiting" ], [ "snoozed", "Snoozed" ] ];
 const ACCOUNTS = {
  whatsapp: "var(--tk-whatsapp)",
  work: "var(--tk-work)",
  gmail: "var(--tk-gmail)",
  teams: "var(--tk-teams)"
 };
 const AGE_TONES = [ "var(--tk-age-1)", "var(--tk-age-2)", "var(--tk-age-3)", "var(--tk-age-4)" ];
 const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
 function scrub(plot, count, onPick, label) {
  plot.tabIndex = 0;
  plot.setAttribute("role", "slider");
  plot.setAttribute("aria-label", label);
  plot.setAttribute("aria-valuemin", "0");
  plot.setAttribute("aria-valuemax", String(count - 1));
  plot.dataset.noTopicSwipe = "";
  const at = e => {
   const r = plot.getBoundingClientRect();
   return V.clamp(Math.floor((e.clientX - r.left) / Math.max(1, r.width) * count), 0, count - 1);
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
   onPick(V.clamp(to, 0, count - 1));
  });
 }
 const ceil = v => {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return [ 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10 ].find(x => f <= x + 1e-9) * p;
 };
 function flowChart(flow) {
  const box = el("div", "vz-chart tk-flow");
  const read = V.readout();
  box.append(read.node);
  const up = ceil(Math.max(1, ...flow.map(d => d.raised))), down = ceil(Math.max(1, ...flow.map(d => d.closed)));
  const span = up + down, zero = down / span * 100;
  const plot = el("div", "vz-plot tk-flow-plot");
  plot.style.height = "140px";
  const grid = el("div", "vz-grid");
  grid.setAttribute("aria-hidden", "true");
  for (const [pos, text, cls] of [ [ 100, fmt.num(up), "" ], [ zero, "0", "tk-zero" ], [ 0, fmt.num(down), "" ] ]) {
   const line = el("i", cls);
   line.style.bottom = pos + "%";
   line.append(el("span", "", text));
   grid.append(line);
  }
  plot.append(grid);
  const bars = el("div", "vz-bars"), slots = [];
  flow.forEach(d => {
   const slot = el("div", "vz-slot tk-slot");
   if (d.raised > 0) {
    const b = el("i", "tk-bar tk-new");
    b.style.bottom = zero + "%";
    b.style.height = d.raised / span * 100 + "%";
    slot.append(b);
   }
   if (d.closed > 0) {
    const b = el("i", "tk-bar tk-closed");
    b.style.top = 100 - zero + "%";
    b.style.height = d.closed / span * 100 + "%";
    slot.append(b);
   }
   bars.append(slot);
   slots.push(slot);
  });
  plot.append(bars);
  const axis = el("div", "vz-x");
  axis.setAttribute("aria-hidden", "true");
  const today = V.localDay();
  for (const i of [ 0, Math.floor((flow.length - 1) / 2), flow.length - 1 ]) {
   const s = el("span", "", flow[i].label === today ? "Today" : fmt.day(flow[i].label, {
    weekday: false
   }));
   s.style.left = (i + .5) / flow.length * 100 + "%";
   if (i === 0) s.classList.add("start"); else if (i === flow.length - 1) s.classList.add("end");
   axis.append(s);
  }
  box.append(plot, axis);
  const pick = i => {
   const d = flow[i];
   slots.forEach((s, j) => s.classList.toggle("on", j === i));
   const rows = [ {
    value: "",
    label: d.label === today ? "Today" : fmt.day(d.label)
   }, {
    value: String(d.raised),
    label: "new",
    tone: "var(--tk-new)"
   }, {
    value: String(d.closed),
    label: "closed" + (d.closedByYou ? ", " + d.closedByYou + " by you" : ""),
    tone: "var(--tk-closed)"
   } ];
   read.set(rows);
   plot.setAttribute("aria-valuenow", String(i));
   plot.setAttribute("aria-valuetext", fmt.day(d.label) + ": " + d.raised + " new, " + d.closed + " closed");
  };
  scrub(plot, flow.length, pick, "New and closed tasks per day");
  pick(flow.length - 1);
  box.append(V.legend([ {
   name: "New",
   tone: "var(--tk-new)"
  }, {
   name: "Closed",
   tone: "var(--tk-closed)"
  } ]));
  return box;
 }
 function overview(s, data) {
  if (!data.lists || !Array.isArray(data.flow)) return null;
  const n = V.card(s, data, "tk-overview");
  V.title(n, s.title, "How your task list moves");
  V.notice(n, data);
  const lists = el("div", "tk-lists");
  for (const [key, label] of LISTS) {
   const b = el("button", "tk-list" + (key === "open" ? " main" : ""));
   b.type = "button";
   b.append(el("span", "tk-list-value", fmt.num(data.lists[key] ?? 0)), el("span", "tk-list-label", label));
   b.setAttribute("aria-label", label + ": " + plural(data.lists[key] ?? 0, "task", "tasks") + ". Show this list");
   b.onclick = () => {
    ctx.openTasks?.(key);
   };
   lists.append(b);
  }
  n.append(lists);
  const t = data.totals || {};
  const flowPart = el("div", "vz-part");
  const head = el("p", "vz-part-title");
  head.append(el("span", "", "Last " + data.flow.length + " days"), el("small", "", plural(t.raised || 0, "new", "new") + " · " + (t.closed || 0) + " closed"));
  flowPart.append(head, flowChart(data.flow));
  flowPart.append(V.table([ "Day", "New", "Closed", "By you" ], data.flow.slice().reverse().map(d => [ fmt.day(d.label), String(d.raised), String(d.closed), String(d.closedByYou) ])));
  n.append(flowPart);
  const accounts = (data.accounts || []).filter(a => a.count > 0);
  if (accounts.length) {
   const part = el("div", "vz-part"), total = accounts.reduce((a, x) => a + x.count, 0);
   const title = el("p", "vz-part-title");
   title.append(el("span", "", "Open tasks by account"), el("small", "", plural(total, "task", "tasks")));
   part.append(title, V.segbar(accounts.map(a => ({
    name: a.label,
    value: a.count,
    tone: ACCOUNTS[a.account] || "muted"
   })), {
    legendValues: true,
    fmt: v => fmt.num(v),
    aria: "Open tasks by account"
   }));
   n.append(part);
  }
  const ages = (data.ages || []).filter(a => finite(a.count));
  const aged = ages.reduce((a, x) => a + x.count, 0);
  if (aged) {
   const part = el("div", "vz-part");
   const title = el("p", "vz-part-title");
   title.append(el("span", "", "How old they are"), el("small", "", "To do, Later and Waiting"));
   const bar = V.segbar(ages.map((a, i) => ({
    name: a.label,
    value: a.count,
    tone: AGE_TONES[i] || "muted"
   })), {
    tall: true,
    legendValues: true,
    fmt: v => fmt.num(v),
    aria: "Open tasks by age of their latest message"
   });
   for (const seg of bar.querySelectorAll(".vz-seg > i")) {
    const i = ages.findIndex(a => String(seg.title || "").startsWith(a.label + ":"));
    if (i >= 0) seg.dataset.age = String(i + 1);
   }
   part.append(title, bar);
   part.append(el("p", "fn-note", "Age counts from the latest message about each task."));
   n.append(part);
  }
  V.note(n, data.note);
  return n;
 }
 return {
  render: (s, data) => s.source === "tasks.overview" ? overview(s, data) : null
 };
});
