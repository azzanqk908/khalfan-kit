(() => {
 "use strict";
 const RC = globalThis.KhalfanRunCard;
 if (!RC?.kit) return;
 const {el: el, svg: svg, section: section, responsive: responsive, columns: columns, isNum: isNum, MONTHS: MONTHS} = RC.kit;
 const {km: km, dayLabel: dayLabel, plural: plural, parseDay: parseDay} = RC.format;
 const DAYS_LONG = [ "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday" ];
 const MONTHS_LONG = [ "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December" ];
 const booked = mins => {
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h}h${m ? " " + m + "m" : ""}` : `${m}m`;
 };
 const CUR = window.KK_CONFIG?.currency || "";
 const money = v => isNum(v) ? Math.round(v).toLocaleString("en-US") : "n/a";
 const minutes = hm => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
 };
 function opener(node, open) {
  node.addEventListener("click", e => {
   e.preventDefault();
   open();
  });
  return node;
 }
 const openTopic = id => () => window.__khalfanOpenTopic?.(id);
 const openTask = id => () => window.__khalfanOpenTask?.(id);
 function moduleSection(title, topic, alerts) {
  const box = section(title);
  const head = box.querySelector(".rc-sec-head");
  if (topic && window.__khalfanOpenTopic) {
   const more = el("button", "dc-open", "Open");
   more.type = "button";
   more.setAttribute("aria-label", `Open ${title}`);
   head.classList.add("dc-head-row");
   head.append(opener(more, openTopic(topic)));
  }
  if (alerts?.length) {
   const chips = el("div", "dc-alerts");
   for (const a of alerts) {
    const note = typeof a === "string" ? {
     text: a,
     tone: "info"
    } : a;
    chips.append(el("span", "dc-alert dc-tone-" + ([ "bad", "warn", "good" ].includes(note.tone) ? note.tone : "info"), note.text));
   }
   box.append(chips);
  }
  return box;
 }
 function tiles(list, cls = "") {
  const grid = el("dl", "rc-tiles dc-tiles " + (list.length === 2 ? "dc-two " : "") + cls);
  for (const [label, value, unit, note] of list) {
   const tile = el("div", "rc-tile");
   const dd = el("dd", "rc-tile-value", value);
   if (unit && value !== "n/a") dd.append(el("span", "rc-unit", " " + unit));
   tile.append(el("dt", "rc-tile-label", label), dd);
   if (note) tile.append(el("dd", "dc-tile-note", note));
   grid.append(tile);
  }
  return grid;
 }
 function meter(label, value, max, valueText, note, tone) {
  const row = el("div", "dc-meter" + (tone ? " dc-" + tone : ""));
  const line = el("div", "dc-meter-line");
  line.append(el("span", "dc-meter-label", label));
  const v = el("span", "dc-meter-value");
  v.append(el("span", "rc-num rc-strong", valueText));
  if (note) v.append(el("span", "rc-muted", " · " + note));
  line.append(v);
  const track = el("div", "dc-meter-track");
  const fill = el("span", "dc-meter-fill");
  fill.style.width = isNum(value) ? Math.max(2, Math.min(100, value / max * 100)) + "%" : "0";
  track.append(fill);
  row.append(line, track);
  row.setAttribute("aria-label", `${label}: ${valueText}${note ? ", " + note : ""}`);
  return row;
 }
 function header(card) {
  const d = parseDay(card.date), h = card.header || {};
  const head = el("header", "rc-head");
  head.append(el("div", "rc-kicker", "Daily summary"));
  head.append(el("div", "rc-title", `${DAYS_LONG[d.dow]} ${d.d} ${MONTHS_LONG[d.m - 1]}`));
  const w = h.weather;
  if (w) {
   const bits = [ `${w.temp}°` + (w.desc ? " " + String(w.desc).toLowerCase() : "") ];
   if (isNum(w.high) && isNum(w.low)) bits.push(`high ${w.high}°, low ${w.low}°`);
   if (h.place) bits.push(h.place);
   head.append(el("div", "rc-when", bits.join(" · ")));
  }
  const m = h.messages || {};
  const chips = el("div", "dc-chips");
  if (m.email_need_reply) chips.append(el("span", "dc-chip dc-chip-strong", `${plural(m.email_need_reply, "email")} need a reply`)); else if (m.email_review) chips.append(el("span", "dc-chip", `${plural(m.email_review, "email")} to review`));
  if (m.whatsapp) chips.append(el("span", "dc-chip", `${m.whatsapp} WhatsApp waiting`));
  if (chips.children.length) head.append(chips);
  return head;
 }
 function calendarSection(card) {
  const c = card.calendar || {
   events: []
  };
  const timed = c.events.filter(e => !e.all_day);
  const sub = c.events.length ? [ timed.length ? plural(timed.length, "meeting") : null, c.busy_min ? `${booked(c.busy_min)} booked` : null, c.events.length > timed.length ? plural(c.events.length - timed.length, "all-day item") : null ].filter(Boolean).join(" · ") : "Nothing on the calendar" + (c.tomorrow ? `; tomorrow starts with ${c.tomorrow.title}${c.tomorrow.start ? " at " + c.tomorrow.start : ""}.` : ".");
  const box = moduleSection("Today", "calendar");
  box.querySelector(".rc-sec-head").append(el("p", "rc-sub", sub));
  if (timed.length) {
   let lo = 7 * 60, hi = 21 * 60;
   for (const e of timed) {
    const a = minutes(e.start), b = minutes(e.end) ?? (a != null ? a + 30 : null);
    if (a != null) lo = Math.min(lo, Math.floor(a / 60) * 60);
    if (b != null) hi = Math.max(hi, Math.ceil(b / 60) * 60);
   }
   const span = hi - lo;
   const strip = el("div", "dc-day");
   strip.setAttribute("aria-hidden", "true");
   const track = el("div", "dc-day-track");
   for (const e of timed) {
    const a = minutes(e.start), b = minutes(e.end) ?? a + 30;
    if (a == null) continue;
    const block = el("span", "dc-day-block");
    block.style.left = (a - lo) / span * 100 + "%";
    block.style.width = Math.max(1.5, (Math.max(b, a + 15) - a) / span * 100) + "%";
    track.append(block);
   }
   const ticks = el("div", "dc-day-ticks");
   for (let t = lo; t <= hi; t += 180) {
    const tick = el("span", "dc-day-tick", String(Math.floor(t / 60)).padStart(2, "0") + ":00");
    tick.style.left = (t - lo) / span * 100 + "%";
    ticks.append(tick);
   }
   strip.append(track, ticks);
   box.append(strip);
  }
  const training = card.training || {}, sessions = training.sessions || [];
  if (c.events.length || sessions.length) {
   const list = el("ul", "dc-list");
   for (const s of sessions) {
    const li = el("li");
    const row = el("button", "dc-row dc-train");
    row.type = "button";
    row.append(el("span", "dc-row-time dc-train-time", "Training"));
    const body = el("span", "dc-row-body");
    body.append(el("span", "dc-row-title", s.title));
    const race = training.race;
    const meta = [ s.how, s.amount, race ? race.days === 0 ? "race day" : `${race.title} in ${plural(race.days, "day")}` : null ].filter(Boolean).join(" · ");
    if (meta) body.append(el("span", "dc-row-meta", meta));
    row.append(body);
    row.setAttribute("aria-label", `Training today: ${s.title}${meta ? ", " + meta : ""}`);
    li.append(window.__khalfanOpenTopic ? opener(row, openTopic("running")) : row);
    list.append(li);
   }
   for (const e of c.events) {
    const li = el("li", "dc-row");
    li.append(el("span", "dc-row-time rc-num", e.all_day ? "All day" : e.start + (e.end ? ` to ${e.end}` : "")));
    const body = el("span", "dc-row-body");
    body.append(el("span", "dc-row-title", e.title));
    if (e.location) body.append(el("span", "dc-row-meta", e.location));
    li.append(body);
    list.append(li);
   }
   box.append(list);
  }
  return box;
 }
 function dueLabel(due, today) {
  if (!due) return null;
  const a = Date.UTC(...due.split("-").map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  const b = Date.UTC(...today.split("-").map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  const days = Math.round((a - b) / 864e5);
  if (days < 0) return {
   text: `overdue ${plural(-days, "day")}`,
   late: true
  };
  if (days === 0) return {
   text: "due today",
   late: true
  };
  if (days === 1) return {
   text: "due tomorrow"
  };
  return {
   text: "due " + dayLabel(due, days < 7)
  };
 }
 function todoSection(card) {
  const t = card.todos || {
   items: []
  };
  const sub = t.count ? [ plural(t.count, "item"), t.high && t.high < t.count ? `${t.high} high priority` : null, t.due_today ? `${t.due_today} due or overdue` : null ].filter(Boolean).join(" · ") : "Nothing needs you right now.";
  const box = moduleSection("To do", "tasks");
  box.querySelector(".rc-sec-head").append(el("p", "rc-sub", sub));
  const list = el("ul", "dc-list dc-todos");
  for (const item of t.items || []) {
   const li = el("li");
   const row = el("button", "dc-row dc-todo" + (item.priority === "high" ? " dc-high" : ""));
   row.type = "button";
   row.append(el("span", "dc-flag"));
   const body = el("span", "dc-row-body");
   body.append(el("span", "dc-row-title", item.title));
   const meta = [ item.who, {
    work: "work email",
    gmail: "Gmail",
    whatsapp: "WhatsApp"
   }[item.account] || item.account ].filter(Boolean).join(" · ");
   const metaEl = el("span", "dc-row-meta", meta);
   const due = dueLabel(item.due, card.date);
   if (due) metaEl.append(el("span", due.late ? "dc-due dc-late" : "dc-due", (meta ? " · " : "") + due.text));
   body.append(metaEl);
   row.append(body);
   row.setAttribute("aria-label", `${item.priority === "high" ? "High priority: " : ""}${item.title}${meta ? ", " + meta : ""}${due ? ", " + due.text : ""}`);
   li.append(opener(row, openTask(item.id)));
   list.append(li);
  }
  for (const r of t.reminders || []) {
   const li = el("li", "dc-row");
   li.append(el("span", "dc-row-time rc-num", r.when || "Today"));
   const body = el("span", "dc-row-body");
   body.append(el("span", "dc-row-title", r.title), el("span", "dc-row-meta", "Reminder"));
   li.append(body);
   list.append(li);
  }
  if (list.children.length) box.append(list);
  if (t.count > (t.items || []).length) {
   const more = el("button", "rc-more", `See all ${t.count} in Tasks`);
   more.type = "button";
   box.append(opener(more, openTopic("tasks")));
  }
  return box;
 }
 const tone = (value, low, high) => !isNum(value) ? null : value < low ? "bad" : value < high ? "warn" : "good";
 function body(m) {
  const box = moduleSection("Body", "health", m.alerts);
  const r = m.readiness || {}, b = m.battery || {}, s = m.sleep || {};
  if (isNum(r.value)) box.append(meter("Training readiness", r.value, 100, String(r.value), r.label, tone(r.value, 25, 50)));
  if (isNum(b.value)) box.append(meter("Body Battery", b.value, 100, String(b.value), b.label, tone(b.value, 25, 50)));
  if (isNum(s.score)) box.append(meter("Sleep score", s.score, 100, String(s.score), s.label, tone(s.score, 60, 80)));
  const facts = [ isNum(s.hours) ? `${s.hours} h sleep` : null, isNum(s.deep) ? `${s.deep} h deep` : null, isNum(s.rem) ? `${s.rem} h REM` : null, isNum(m.steps) ? `${m.steps.toLocaleString("en-US")} steps yesterday` : null ].filter(Boolean);
  if (facts.length) box.append(el("p", "rc-note", facts.join(" · ")));
  return box;
 }
 function running(m) {
  const box = moduleSection("Running", "running", m.alerts);
  const last = m.last || {};
  if (last.km) {
   const when = last.days_ago === 0 ? "Today" : last.days_ago === 1 ? "Yesterday" : dayLabel(last.date, true);
   box.append(tiles([ [ when, km(last.km), "km", last.name ], [ "Pace", last.pace || "n/a", "/km", isNum(last.up) && last.up >= 20 ? `+${last.up} m climb` : null ], [ "Avg heart rate", isNum(last.hr) ? String(last.hr) : "n/a", "bpm" ] ]));
  }
  const weeks = m.weeks || [];
  if (weeks.length) {
   const readout = el("p", "rc-readout");
   readout.setAttribute("aria-live", "polite");
   const peak = Math.max(...weeks.map(w => w.km || 0));
   const desc = w => `Week of ${dayLabel(w.start)}: ${km(w.km, 1)} km`;
   const wrap = el("div", "rc-trend dc-trend");
   wrap.append(el("div", "rc-stretch-title", "Weekly distance"), readout, columns(weeks, {
    height: 48,
    value: w => w.km || 0,
    current: (w, i) => w === weeks[weeks.length - 1],
    label: (w, i) => i % 2 === (weeks.length - 1) % 2 ? dayLabel(w.start) : "",
    title: w => w === weeks[weeks.length - 1] || w.km === peak && w.km > 0 ? km(w.km, 1) : "",
    ariaLabel: desc,
    readout: readout,
    initial: `This week so far: ${km(weeks[weeks.length - 1].km, 1)} km`
   }));
   box.append(wrap);
  }
  const race = m.race;
  if (race) {
   const target = race.target ? `, target ${race.target}${race.target_status === "proposed" ? " (proposed)" : ""}` : "";
   box.append(el("p", "rc-note", race.days === 0 ? `${race.title} is today${target}.` : `${race.title}: ${plural(race.days, "day")} to go${target}.`));
  }
  if (m.coming?.length) {
   const wrap = el("div", "dc-plan");
   wrap.append(el("div", "rc-stretch-title", "Coming up in your plan"));
   const list = el("ul", "dc-list");
   for (const s of m.coming) {
    const li = el("li", "dc-row");
    li.append(el("span", "dc-row-time rc-num", dayLabel(s.date, true)));
    const body = el("span", "dc-row-body");
    body.append(el("span", "dc-row-title", s.title));
    const meta = [ s.how, s.amount ].filter(Boolean).join(" · ");
    if (meta) body.append(el("span", "dc-row-meta", meta));
    li.append(body);
    list.append(li);
   }
   wrap.append(list);
   box.append(wrap);
  }
  return box;
 }
 function spending(m) {
  const box = moduleSection("Spending", "spending", m.alerts);
  const month = m.month || {}, y = m.yesterday || {};
  box.append(tiles([ [ "This month", money(month.total), CUR, isNum(month.typical_to_date) ? `usually about ${money(month.typical_to_date)} by now` : null ], [ "Yesterday", y.count ? money(y.total) : "0", CUR, y.count ? plural(y.count, "payment") : "no card payments" ] ], "dc-two"));
  const months = m.months || [];
  if (months.length > 1) {
   const readout = el("p", "rc-readout");
   readout.setAttribute("aria-live", "polite");
   const desc = x => {
    const [yy, mm] = x.month.split("-").map(Number);
    return `${MONTHS[mm - 1]} ${yy}${x.partial ? " so far" : ""}: ${money(x.total)}${CUR ? " " + CUR : ""}`;
   };
   const wrap = el("div", "rc-trend dc-trend");
   wrap.append(el("div", "rc-stretch-title", "By month"), readout, columns(months, {
    height: 48,
    value: x => x.total || 0,
    current: x => x.partial,
    label: x => MONTHS[Number(x.month.split("-")[1]) - 1],
    title: () => "",
    ariaLabel: desc,
    readout: readout,
    initial: desc(months[months.length - 1])
   }));
   box.append(wrap);
  }
  if (y.top?.length) box.append(el("p", "rc-note", "Biggest yesterday: " + y.top.map(t => `${t.name}, ${money(t.amount)}${CUR ? " " + CUR : ""}`).join("; ") + "."));
  return box;
 }
 function servers(m) {
  const box = moduleSection("Servers", "servers", m.alerts);
  for (const d of m.disks || []) box.append(meter(`${d.label} disk`, d.pct, 100, `${d.pct}%`, "used", d.pct >= 85 ? "bad" : d.pct >= 70 ? "warn" : "good"));
  const facts = [ isNum(m.cpu_temp) ? `CPU ${m.cpu_temp}°C` : null, isNum(m.load) ? `load ${m.load}${m.cores ? " of " + m.cores + " cores" : ""}` : null, isNum(m.containers) ? `${m.containers} containers` : null ].filter(Boolean);
  if (facts.length) box.append(el("p", "rc-note", facts.join(" · ")));
  if (m.security?.attention) {
   const sec = el("button", "dc-link", `Security: ${plural(m.security.attention, "item")} need attention` + (m.security.note ? ` (${m.security.note})` : ""));
   sec.type = "button";
   box.append(opener(sec, openTopic("security")));
  }
  if (m.down?.length) box.append(el("p", "rc-note dc-bad-text", "Unavailable: " + m.down.join(", ")));
  return box;
 }
 function play(m) {
  const box = moduleSection("Google Play", "google-play", m.alerts);
  for (const app of m.apps || []) {
   const block = el("div", "dc-app");
   block.append(el("div", "rc-stretch-title", app.name + (app.stage ? ` · ${app.stage}` : "") + (app.release ? ` ${app.release}` : "")));
   const list = [];
   if (isNum(app.yesterday)) list.push([ "Players yesterday", String(app.yesterday), "" ]);
   if (isNum(app.active)) list.push([ "Players, 2 weeks", app.active.toLocaleString("en-US"), "" ]);
   if (isNum(app.installed)) list.push([ "Installed", String(app.installed), "", isNum(app.installed_change) && app.installed_change ? `${app.installed_change > 0 ? "+" : ""}${app.installed_change} in 4 weeks` : null ]);
   if (app.testing != null && !isNum(app.yesterday)) list.push([ "Testing criteria", String(app.testing), "of 3" ]);
   if (list.length) block.append(tiles(list.slice(0, 3)));
   const days = (app.days || []).filter(d => isNum(d.players));
   if (days.length >= 5) {
    const readout = el("p", "rc-readout");
    readout.setAttribute("aria-live", "polite");
    const desc = d => `${dayLabel(d.date, true)}: ${plural(d.players, "player")}` + (isNum(d.sessions) ? `, ${plural(d.sessions, "session")}` : "");
    const cols = columns(days, {
     height: 40,
     value: d => d.players || 0,
     current: d => d === days[days.length - 1],
     label: (d, i) => i === 0 || i === days.length - 1 ? dayLabel(d.date) : "",
     title: () => "",
     ariaLabel: desc,
     readout: readout,
     initial: desc(days[days.length - 1])
    });
    cols.classList.add("dc-edge-labels");
    block.append(readout, cols);
   }
   box.append(block);
  }
  return box;
 }
 function portfolio(m) {
  const box = moduleSection("Portfolio", "stocks", m.alerts);
  box.append(tiles([ [ "Value", money(m.value), CUR, m.as_of ? `as of ${dayLabel(m.as_of)}` : null ], [ "Unrealised gain", money(m.gain), CUR ], [ "Dividends", money(m.dividends), CUR ] ]));
  const points = (m.history || []).filter(p => isNum(p.value));
  if (points.length > 2) {
   const chart = el("div", "rc-chart dc-spark");
   chart.style.height = "56px";
   box.append(responsive(chart, width => {
    const lo = Math.min(...points.map(p => p.value)), hi = Math.max(...points.map(p => p.value));
    const x = i => 2 + i / (points.length - 1) * (width - 4), y = v => 6 + (1 - (v - lo) / (hi - lo || 1)) * 44;
    const root = svg("svg", {
     viewBox: `0 0 ${width} 56`,
     width: width,
     height: 56,
     role: "img",
     "aria-label": `Portfolio value over the last ${points.length} snapshots, from ${money(points[0].value)} to ${money(points[points.length - 1].value)}${CUR ? " " + CUR : ""}`
    });
    const d = points.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.value).toFixed(1)).join("");
    root.append(svg("path", {
     d: d + `L${x(points.length - 1).toFixed(1)} 52L${x(0).toFixed(1)} 52Z`,
     class: "dc-spark-area"
    }), svg("path", {
     d: d,
     class: "dc-spark-line"
    }), svg("circle", {
     cx: x(points.length - 1),
     cy: y(points[points.length - 1].value),
     r: 4,
     class: "dc-spark-dot"
    }));
    return root;
   }));
   box.append(el("p", "rc-note", "Value includes purchases, so a rise is not all return."));
  }
  return box;
 }
 const MODULES = {
  body: body,
  running: running,
  spending: spending,
  servers: servers,
  play: play,
  portfolio: portfolio
 };
 function also(card) {
  if (!card.also?.length) return null;
  const box = section("Also today");
  const list = el("ul", "dc-list dc-also");
  for (const a of card.also) {
   const li = el("li");
   const row = el("button", "dc-row dc-also-row", a.line);
   row.type = "button";
   li.append(window.__khalfanOpenTopic ? opener(row, openTopic(a.topic)) : row);
   list.append(li);
  }
  box.append(list);
  return box;
 }
 function render(card) {
  const root = el("section", "rc dc");
  root.setAttribute("aria-label", "Daily summary for " + dayLabel(card.date, true));
  root.append(header(card));
  const parts = [ calendarSection, todoSection, ...(card.featured || []).map(key => () => MODULES[key]?.(card.modules?.[key] || {})), also ];
  for (const build of parts) {
   try {
    const part = build(card);
    if (part) root.append(part);
   } catch (error) {
    console.warn("daily card section failed", error);
   }
  }
  root.append(el("div", "rc-coach-label", "In short"));
  return root;
 }
 globalThis.KhalfanDailyCard = {
  render: render,
  accepts: card => !!card && card.kind === "daily" && card.v === 1 && !!card.date,
  dueLabel: dueLabel
 };
})();
