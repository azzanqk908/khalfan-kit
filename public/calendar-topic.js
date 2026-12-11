"use strict";

(function() {
 window.KhalfanTopicPlugins = window.KhalfanTopicPlugins || [];
 window.KhalfanTopicPlugins.push(ctx => {
  const V = ctx.viz;
  if (!V) return null;
  const {el: el, fmt: fmt} = V;
  const DAY = 864e5;
  const clock = m => fmt.clock(Math.min(m, 1439.99)).replace(/^23:59$/, "24:00");
  const range = d => d.allDay ? "All day" : d.noEnd ? clock(d.from) : clock(d.from) + " to " + (d.to >= 1440 ? "24:00" : clock(d.to));
  const dayDiff = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / DAY);
  const dayName = (date, today) => {
   const n = dayDiff(today, date);
   return n === 0 ? "Today" : n === 1 ? "Tomorrow" : fmt.day(date);
  };
  const short = date => fmt.weekday(date) + " " + fmt.dayNum(date);
  const nowMin = () => {
   const d = new Date(Date.now() + window.KK_CONFIG.tzOffsetMs());
   return d.getUTCHours() * 60 + d.getUTCMinutes();
  };
  const text = (tag, cls, value) => {
   const n = el(tag, cls, value);
   n.dir = "auto";
   return n;
  };
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  const hrs = min => {
   const m = Math.round(min || 0);
   if (m < 60) return m + " min";
   return m % 60 ? Math.floor(m / 60) + "h " + m % 60 + "m" : m / 60 + " h";
  };
  function countdown(next, today) {
   if (next.status === "now") return "Now, until " + (next.to >= 1440 ? "24:00" : clock(next.to));
   const days = dayDiff(today, next.date);
   if (days === 0) {
    const mins = Math.max(0, next.from - nowMin());
    if (mins < 60) return "In " + mins + " min";
    const h = Math.floor(mins / 60), m = mins % 60;
    return "In " + h + " h" + (m ? " " + m + " min" : "");
   }
   return days === 1 ? "Tomorrow" : "In " + days + " days";
  }
  function strip(pieces, win, {now: now, axis: axis} = {}) {
   const box = el("div", "cal-strip-wrap");
   const timed = pieces.filter(p => !p.allDay);
   const meetings = timed.filter(p => !p.hold).sort((a, b) => a.from - b.from || b.to - a.to);
   const lanes = [];
   for (const m of meetings) {
    let lane = lanes.findIndex(end => end <= m.from);
    if (lane < 0) {
     lane = lanes.length;
     lanes.push(0);
    }
    lanes[lane] = Math.max(m.to, m.from + 15);
    m._lane = lane;
   }
   const rows = Math.max(1, lanes.length);
   const bar = el("div", "cal-strip");
   bar.style.setProperty("--rows", rows);
   bar.setAttribute("aria-hidden", "true");
   const pos = m => V.clamp((m - win.from) / (win.to - win.from) * 100, 0, 100);
   for (let h = Math.ceil(win.from / 120) * 120; h < win.to; h += 120) {
    if (h <= win.from) continue;
    const t = el("b", "cal-tick");
    t.style.left = pos(h) + "%";
    bar.append(t);
   }
   for (const p of timed.filter(p => p.hold)) {
    const b = el("i", "cal-hold");
    b.style.left = pos(p.from) + "%";
    b.style.width = Math.max(.8, pos(p.to) - pos(p.from)) + "%";
    bar.append(b);
   }
   for (const m of meetings) {
    const b = el("i", "cal-block" + (m.overlap?.length ? " clash" : "") + (m.noEnd ? " point" : ""));
    b.style.left = pos(m.from) + "%";
    if (!m.noEnd) b.style.width = Math.max(1.2, pos(m.to) - pos(m.from)) + "%";
    b.style.top = "calc(" + m._lane + " * (var(--lane) + 3px))";
    bar.append(b);
   }
   if (now != null && now >= win.from && now <= win.to) {
    const n = el("i", "cal-now");
    n.style.left = pos(now) + "%";
    bar.append(n);
   }
   box.append(bar);
   if (axis) {
    const ax = el("div", "cal-axis");
    ax.setAttribute("aria-hidden", "true");
    for (let h = Math.ceil(win.from / 240) * 240; h <= win.to; h += 240) {
     const s = el("span", "", clock(h));
     s.style.left = pos(h) + "%";
     if (pos(h) < 6) s.classList.add("start"); else if (pos(h) > 94) s.classList.add("end");
     ax.append(s);
    }
    box.append(ax);
   }
   return box;
  }
  function openMeeting(r) {
   const d = r.detailData || {};
   const {body: body} = ctx.dialog(r.title);
   body.querySelector("h2")?.setAttribute("dir", "auto");
   const grid = el("dl", "fn-detail-grid");
   const row = (k, v) => {
    if (v) grid.append(el("dt", "", k), text("dd", "", v));
   };
   row("When", fmt.day(d.date) + ", " + range(d));
   row("Place", d.location);
   row("Calendar", d.source === "google" ? "Google" : "Work (Outlook)");
   if (d.hold) row("Type", "Routine hold");
   if (d.overlap?.length) row("Overlaps with", d.overlap.join(", "));
   body.append(grid);
   body.append(ctx.btn("Ask Khalfan about this meeting", () => {
    body.closest("dialog")?.close();
    ctx.handoff("Help me prepare for this meeting: " + r.title + " on " + fmt.day(d.date) + ", " + range(d) + (d.location ? ", at " + d.location : "") + ".");
   }, "quiet"));
  }
  function hero(s, data) {
   const n = V.card(s, data, "hero cal-hero");
   n.append(el("h2", "", s.title));
   V.notice(n, data);
   if (data.data == null) {
    n.append(V.empty("The work calendar could not be read right now."));
    return n;
   }
   const today = V.localDay(), next = data.next;
   if (next) {
    n.append(el("p", "cal-countdown" + (next.status === "now" ? " now" : ""), countdown(next, today)));
    n.append(text("p", "cal-next-title", next.title));
    n.append(el("p", "cal-next-when", dayName(next.date, today) + (dayDiff(today, next.date) > 1 ? "" : ", " + fmt.day(next.date)) + " · " + range(next)));
    if (next.location) n.append(text("p", "cal-next-place", next.location));
    if (next.overlap?.length) {
     const c = V.chip("Double-booked with " + next.overlap[0] + (next.overlap.length > 1 ? " and " + (next.overlap.length - 1) + " more" : ""), "serious");
     c.classList.add("cal-clash-chip");
     c.dir = "auto";
     n.append(c);
    }
   } else {
    n.append(el("p", "cal-next-title", "No meetings ahead"));
    n.append(el("p", "cal-next-when", "Nothing in the next " + (data.days >= 14 ? "two weeks" : data.days + " days") + "."));
   }
   const t = data.today;
   if (t) {
    const part = el("div", "vz-part");
    const head = el("div", "cal-day-head");
    head.append(el("strong", "", "Today, " + fmt.day(t.date)));
    const tags = el("span", "cal-tags");
    for (const a of t.allDay) {
     const c = V.chip(a, "");
     c.dir = "auto";
     tags.append(c);
    }
    if (t.weekend) tags.append(V.chip("Weekend", ""));
    head.append(tags);
    part.append(head);
    const pieces = (t.pieces || []).map(r => ({
     ...r.detailData,
     title: r.title
    }));
    part.append(strip(pieces, data.window || {
     from: 480,
     to: 1080
    }, {
     now: nowMin(),
     axis: true
    }));
    const meetings = pieces.filter(p => !p.allDay && !p.hold), left = meetings.filter(p => p.noEnd ? p.from >= nowMin() : p.to > nowMin());
    const holds = pieces.filter(p => p.hold);
    part.append(el("p", "vz-line-note", meetings.length ? plural(meetings.length, "meeting", "meetings") + ", " + hrs(t.bookedMin) + " booked." + (left.length < meetings.length ? " " + left.length + " still to come." : "") : "No meetings today." + (holds.length ? " Held: " + holds.map(h => h.title + ", " + range(h)).join("; ") + "." : "")));
    n.append(part);
   }
   const w = data.week || {}, part = el("div", "vz-part cal-week-figures");
   part.append(el("p", "vz-part-title", "Next 7 days"));
   part.append(V.stats([ {
    label: "Meetings",
    value: V.fmt.num(w.meetings || 0)
   }, {
    label: "Booked",
    value: w.bookedMin ? hrs(w.bookedMin) : "0 h"
   }, {
    label: "Overlaps",
    value: V.fmt.num(w.overlaps || 0),
    note: w.overlaps ? "Double-booked" : "None"
   } ], {
    cols: 3
   }));
   n.append(part);
   return n;
  }
  function week(s, data) {
   const n = V.card(s, data, "cal-week");
   V.title(n, s.title, "The next seven days. Light blocks are routine holds.");
   V.notice(n, data);
   if (data.data == null) {
    n.append(V.empty("The work calendar could not be read right now."));
    return n;
   }
   const today = V.localDay(), win = data.window || {
    from: 480,
    to: 1080
   };
   const records = data.data || [], days = data.days || [];
   const head = el("div", "cal-axis-top");
   head.append(strip([], win, {
    axis: true
   }).querySelector(".cal-axis"));
   n.append(head);
   for (const d of days) {
    const row = el("div", "cal-day" + (d.weekend ? " weekend" : "") + (d.date === today ? " today" : ""));
    const top = el("div", "cal-day-head");
    const name = el("strong", "", short(d.date));
    top.append(name);
    if (d.date === today) top.append(el("span", "cal-today", "Today"));
    const tags = el("span", "cal-tags");
    for (const a of d.allDay) {
     const c = V.chip(a, "");
     c.dir = "auto";
     tags.append(c);
    }
    if (!d.meetings) tags.append(el("span", "cal-weekend", d.weekend ? "Weekend, no meetings" : "No meetings"));
    if (d.overlaps) tags.append(V.chip(plural(d.overlaps, "overlap", "overlaps"), "serious"));
    top.append(tags);
    row.append(top);
    const rs = records.filter(r => r.detailData?.date === d.date);
    const pieces = rs.map(r => ({
     ...r.detailData,
     title: r.title
    }));
    row.append(strip(pieces, win, {
     now: d.date === today ? nowMin() : null
    }));
    const meetings = rs.filter(r => !r.detailData.allDay && !r.detailData.hold);
    if (meetings.length) {
     const list = el("div", "cal-list");
     for (const r of meetings) {
      const d2 = r.detailData, b = el("button", "cal-item" + (d2.overlap?.length ? " clash" : ""));
      b.type = "button";
      b.append(el("span", "cal-item-time", range(d2)));
      const body = el("span", "cal-item-body");
      body.append(text("span", "cal-item-title", r.title));
      const sub = [ d2.location, d2.overlap?.length ? "Double-booked" : "" ].filter(Boolean).join(" · ");
      if (sub) body.append(text("span", "cal-item-sub", sub));
      b.append(body);
      b.onclick = () => openMeeting(r);
      list.append(b);
     }
     row.append(list);
    }
    n.append(row);
   }
   const key = V.legend([ {
    name: "Meeting",
    tone: "accent"
   }, {
    name: "Routine hold",
    tone: "soft"
   }, {
    name: "Double-booked",
    tone: "serious"
   } ]);
   n.append(key);
   return n;
  }
  function load(s, data) {
   const n = V.card(s, data, "cal-load");
   V.title(n, s.title, "Booked hours per day, the next two weeks.");
   V.notice(n, data);
   const points = Array.isArray(data.data) ? data.data : [];
   if (!points.length) {
    n.append(V.empty(data.data == null ? "The work calendar could not be read right now." : "No days to show."));
    return n;
   }
   const today = V.localDay();
   const describe = p => [ p.meetings ? plural(p.meetings, "meeting", "meetings") : "No meetings", p.overlaps ? plural(p.overlaps, "overlap", "overlaps") : "", ...p.allDay || [] ].filter(Boolean).join(", ");
   n.append(V.columns(points.map(p => ({
    label: p.label,
    value: p.value,
    tone: p.weekend ? "soft" : "accent"
   })), {
    height: 120,
    tick: v => fmt.tick(v) + " h",
    axis: (p, i) => p.label === today ? "Today" : fmt.weekday(p.label) === "Sun" ? short(p.label) : "",
    read: (p, i) => [ {
     value: points[i].minutes ? hrs(points[i].minutes) : "0 h",
     label: dayName(p.label, today) + (dayDiff(today, p.label) > 1 ? "" : ", " + fmt.day(p.label)) + " · " + describe(points[i])
    } ],
    active: Math.max(0, points.findIndex(p => p.label >= today && p.meetings > 0)),
    aria: "Booked hours per day"
   }));
   n.append(V.legend([ {
    name: "Workday",
    tone: "accent"
   }, {
    name: "Weekend",
    tone: "soft"
   } ]));
   const work = points.filter(p => !p.weekend), busiest = [ ...points ].sort((a, b) => b.minutes - a.minutes)[0];
   const free = work.filter(p => !p.meetings && !(p.allDay || []).length).length;
   n.append(V.stats([ {
    label: "Booked",
    value: hrs(points.reduce((a, p) => a + p.minutes, 0)),
    note: "Next two weeks"
   }, {
    label: "Busiest day",
    value: busiest && busiest.minutes ? short(busiest.label) : "None",
    note: busiest && busiest.minutes ? hrs(busiest.minutes) + " booked" : ""
   }, {
    label: "Free workdays",
    value: V.fmt.num(free),
    note: "No meetings"
   } ], {
    cols: 3
   }));
   n.append(V.table([ "Day", "Booked", "Meetings", "Overlaps" ], points.map(p => [ fmt.day(p.label), p.minutes ? hrs(p.minutes) : "0 h", String(p.meetings), String(p.overlaps) ])));
   V.note(n, data.note);
   return n;
  }
  return {
   render(s, data) {
    if (s.source === "calendar.next") return hero(s, data);
    if (s.source === "calendar.week") return week(s, data);
    if (s.source === "calendar.load") return load(s, data);
    return null;
   }
  };
 });
})();
