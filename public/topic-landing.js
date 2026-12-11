"use strict";

(function() {
 const PHOTO_V = "20261209-7";
 const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 };
 const finite = v => typeof v === "number" && Number.isFinite(v);
 const nf = (max, min = 0) => new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: max,
  minimumFractionDigits: min
 });
 const num = (v, d = 0) => finite(v) ? nf(d).format(v) : "";
 const big = v => finite(v) ? Math.abs(v) >= 100 ? nf(0).format(v) : nf(1).format(v).replace(/\.0$/, "") : "";
 const metric = (src, re) => (src?.data || []).find(x => re.test(x.label || ""));
 const val = (src, re) => {
  const m = metric(src, re);
  return m && finite(m.value) ? m.value : null;
 };
 const stat = (v, label) => v === "" || v == null ? null : {
  v: String(v),
  l: label
 };
 const shortDate = iso => {
  const d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
  return isNaN(d) ? "" : d.toLocaleDateString("en-GB", {
   day: "numeric",
   month: "short",
   timeZone: "UTC"
  });
 };
 const localToday = () => new Date(Date.now() + window.KK_CONFIG.tzOffsetMs()).toISOString().slice(0, 10);
 const mondayOf = iso => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
 };
 const PHOTOS = {
  tasks: {
   file: "tasks",
   cut: true,
   p: {
    pos: "57% 50%",
    bot: "40%",
    right: "28cqw"
   },
   w: {
    pos: "50% 40%",
    bot: "28%",
    right: "16cqw"
   }
  },
  servers: {
   file: "servers",
   cut: true,
   p: {
    pos: "83% 50%",
    bot: "52%",
    right: "28cqw"
   },
   w: {
    pos: "50% 20%",
    bot: "36%",
    right: "30cqw"
   }
  },
  weather: {
   file: "weather",
   cut: true,
   dim: .82,
   p: {
    pos: "77% 50%",
    bot: "52%",
    right: "18cqw"
   },
   w: {
    pos: "50% 20%",
    bot: "40%",
    right: "8cqw"
   }
  },
  news: {
   file: "news",
   cut: true,
   p: {
    pos: "60% 100%",
    zoom: 1.12,
    bot: "36%",
    right: "34cqw"
   },
   w: {
    pos: "50% 100%",
    bot: "36%",
    right: "18cqw"
   }
  }
 };
 const SPECS = {
  tasks(S) {
   const s = S["tasks.overview"], l = s?.lists || {};
   return {
    value: finite(l.open) ? num(l.open) : "",
    unit: "",
    label: l.open === 1 ? "Task to do" : "Tasks to do",
    sub: "From email and WhatsApp",
    stats: [ stat(num(l.waiting), "Waiting"), stat(num(l.later), "Later"), stat(num(l.handled), "Handled") ],
    src: s
   };
  },
  calendar(S) {
   const s = S["calendar.next"], today = val(s, /meetings today/i), next = s?.next;
   const time = next && finite(next.from) ? String(Math.floor(next.from / 60)).padStart(2, "0") + ":" + String(next.from % 60).padStart(2, "0") : "";
   const booked = val(s, /booked/i), overlaps = val(s, /overlaps/i);
   return {
    value: today != null ? num(today) : "",
    unit: "",
    label: today === 1 ? "Meeting today" : "Meetings today",
    sub: next?.title ? "Next: " + next.title : "No meeting ahead",
    stats: [ stat(time && next?.date === localToday() ? time : next?.date ? shortDate(next.date) + (time ? " " + time : "") : "", "Next meeting"), stat(booked != null ? num(booked, 1) + " h" : "", "Booked, 7 days"), stat(overlaps != null ? num(overlaps) : "", "Overlaps") ],
    src: s
   };
  },
  servers(S) {
   const s = S["servers.system"], d = s?.detail || {};
   const gb = b => finite(b) ? b / 1e9 : null;
   return {
    value: finite(d.cpuPct) ? num(d.cpuPct) : "",
    unit: "%",
    label: "CPU in use",
    sub: d.host ? d.host + (finite(d.uptimeS) ? ", up " + upFor(d.uptimeS) : "") : "",
    stats: [ stat(finite(d.containers) ? num(d.containers) : "", "Containers"), stat(finite(d.memUsed) ? num(gb(d.memUsed)) + "/" + num(gb(d.memTotal)) + " GB" : "", "Memory"), stat(finite(d.cpuTemp) ? num(d.cpuTemp) + "°C" : "", "CPU temp") ],
    src: s
   };
  },
  weather(S) {
   const s = S["weather.current"], t = metric(s, /^temperature/i), day = (S["weather.forecast"]?.data || [])[0];
   return {
    value: t && finite(t.value) ? num(t.value) + "°" : "",
    unit: "",
    label: (window.KK_CONFIG.place || "Outside") + " now",
    sub: [ t?.note, finite(val(s, /feels/i)) ? "feels like " + num(val(s, /feels/i)) + "°" : "" ].filter(Boolean).join(", "),
    replaces: [ "weather.current" ],
    stats: [ stat(day && finite(day.high) && finite(day.low) ? num(day.high) + "° / " + num(day.low) + "°" : "", "High / low"), stat(finite(val(s, /wind/i)) ? num(val(s, /wind/i)) + " km/h" : "", "Wind"), stat(num(val(s, /uv/i)), "UV index") ],
    src: s
   };
  },
  news(S) {
   const s = S["news.headlines"], items = s?.data || [];
   const hour = items.filter(x => finite(x.ageMin) && x.ageMin <= 180).length;
   const sources = new Set(items.map(x => x.detail).filter(Boolean)).size;
   return {
    value: items.length ? num(hour) : "",
    unit: "",
    label: "New in 3 hours",
    sub: items[0]?.title ? "Latest: " + items[0].title : "",
    stats: [ stat(num(items.length), "Headlines"), stat(num(sources), "Sources"), stat(num(new Set(items.map(x => x.category).filter(Boolean)).size), "Subjects") ],
    src: s
   };
  }
 };
 function sleepStat(S) {
  const s = S["health.sleep"], score = val(s, /score/i), time = metric(s, /asleep|sleep time|time asleep/i);
  if (score != null) return stat(num(score), "Sleep score");
  if (time && time.value != null) return stat(String(time.value) + (time.unit ? " " + time.unit : ""), "Asleep");
  return null;
 }
 function monthName(m) {
  const d = new Date(String(m) + "-15T12:00:00Z");
  return isNaN(d) ? "Last month" : d.toLocaleDateString("en-GB", {
   month: "short",
   timeZone: "UTC"
  });
 }
 function upFor(s) {
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
  return d ? d + (d === 1 ? " day" : " days") : h + " h";
 }
 function generic(topic, S) {
  for (const sec of topic.sections || []) {
   const s = S[sec.source], m = (s?.data || []).find(x => finite(x?.value));
   if (s?.kind === "metrics" && m) return {
    value: big(m.value),
    unit: m.unit && m.unit.length <= 6 ? m.unit : "",
    label: m.label,
    sub: m.note || "",
    stats: (s.data || []).filter(x => x !== m && finite(x.value)).slice(0, 3).map(x => stat(num(x.value, 1) + (x.unit && x.unit.length <= 4 ? " " + x.unit : ""), x.label)),
    src: s
   };
  }
  return {
   value: "",
   label: topic.name,
   stats: [],
   src: null
  };
 }
 const shown = new Set;
 const ageHours = at => {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(String(at)) ? Date.parse(at + "T23:59:59" + window.KK_CONFIG.offsetStr()) : Date.parse(at);
  return Number.isFinite(t) ? (Date.now() - t) / 36e5 : 0;
 };
 function picture(cls, photo, suffix, onload) {
  const pic = el("picture", cls);
  if (photo.portrait) {
   const src = document.createElement("source");
   src.media = "(min-width:600px)";
   src.srcset = "/hero/" + photo.file + suffix + ".webp?v=" + PHOTO_V;
   pic.append(src);
  }
  const img = new Image;
  img.alt = "";
  img.decoding = "async";
  img.src = "/hero/" + photo.file + (photo.portrait ? "-p" : "") + suffix + ".webp?v=" + PHOTO_V;
  if (onload) img.onload = onload;
  img.onerror = () => {
   if (suffix) pic.remove();
  };
  pic.append(img);
  return pic;
 }
 function clockPart() {
  const d = new Date(Date.now() + window.KK_CONFIG.tzOffsetMs()), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return m >= 300 && m < 480 ? "dawn" : m >= 990 && m < 1140 ? "dusk" : m >= 1140 || m < 300 ? "night" : "day";
 }
 let tiltCard = null, tiltBase = null;
 function onTilt(e) {
  if (!tiltCard || !tiltCard.isConnected || e.beta == null) return;
  if (!tiltBase) tiltBase = {
   b: e.beta,
   g: e.gamma
  };
  const c = v => Math.max(-1, Math.min(1, v / 18));
  const st = tiltCard.querySelector(".fn-landing-stage");
  st.style.setProperty("--tx", c(e.gamma - tiltBase.g).toFixed(3));
  st.style.setProperty("--ty", c(e.beta - tiltBase.b).toFixed(3));
 }
 function tilt(card) {
  if (!("DeviceOrientationEvent" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof DeviceOrientationEvent.requestPermission === "function") return;
  tiltCard = card;
  tiltBase = null;
  card.classList.add("tilting");
  if (!window.__khalfanTilt) {
   window.__khalfanTilt = true;
   window.addEventListener("deviceorientation", onTilt, {
    passive: true
   });
  }
 }
 function render(topic, S, ctx = {}) {
  let spec;
  try {
   spec = (SPECS[topic.id] || (t => generic(topic, t)))(S || {});
  } catch (e) {
   console.error("For You landing failed", topic.id, e);
   spec = generic(topic, S || {});
  }
  const photo = PHOTOS[topic.id] || null;
  const card = el("section", "fn-landing" + (photo ? "" : " no-photo") + (photo?.cut ? " has-cut" : "") + (spec.attention ? " attention" : ""));
  card.dataset.landing = topic.id;
  card.dataset.clock = clockPart();
  if (spec.replaces) card.dataset.replaces = spec.replaces.join(",");
  if (shown.has(topic.id)) card.classList.add("loaded", "instant");
  card.setAttribute("aria-label", topic.name + ": " + [ spec.value, spec.unit, spec.label ].filter(Boolean).join(" "));
  const stage = el("div", "fn-landing-stage");
  if (photo) {
   const set = (k, v) => {
    if (v != null) stage.style.setProperty(k, String(v));
   };
   const p = photo.p || {}, w = photo.w || {};
   set("--pos", p.pos);
   set("--zoom", p.zoom || 1);
   set("--fbot", p.bot);
   set("--fright", p.right);
   set("--wpos", w.pos);
   set("--wzoom", w.zoom || 1);
   set("--wbot", w.bot);
   set("--wright", w.right);
   set("--dim", photo.dim);
   set("--cutdim", photo.cutdim);
   stage.append(picture("fn-landing-photo", photo, "", () => {
    card.classList.add("loaded");
    shown.add(topic.id);
   }));
  }
  const value = spec.value ? String(spec.value) : "";
  const figure = el("div", "fn-landing-figure");
  figure.setAttribute("aria-hidden", "true");
  const fig = el("span", "fn-landing-value", value || topic.name);
  const width = [ ...value || topic.name ].reduce((n, c) => n + (c === "%" ? 1.5 : /[.,°:]/.test(c) ? .5 : c === "/" ? .7 : 1), 0);
  fig.style.setProperty("--chars", String(Math.max(2.4, width + (spec.unit && spec.unit.length <= 4 ? spec.unit.length * .42 : 0))));
  if (!value) figure.classList.add("word");
  figure.append(fig);
  if (value && spec.unit) figure.append(el("span", "fn-landing-unit", spec.unit));
  stage.append(figure);
  if (photo?.cut) stage.append(picture("fn-landing-cut", photo, "-cut"));
  const copy = el("div", "fn-landing-copy");
  const kicker = el("p", "fn-landing-kicker", topic.name);
  const label = el("h2", "fn-landing-label", value ? spec.label : "Waiting for the first reading");
  copy.append(kicker, label);
  const at = spec.src?.at;
  const old = at && !spec.dated && (spec.src?.state === "stale" || spec.src?.state === "failed" || ageHours(at) > 24);
  const subText = [ spec.sub, old && ctx.syncText ? ctx.syncText(at) : "" ].filter(Boolean).join(" · ");
  if (subText) copy.append(el("p", "fn-landing-sub", subText));
  const stats = (spec.stats || []).filter(Boolean).slice(0, 3);
  if (stats.length) {
   const row = el("div", "fn-landing-stats");
   stats.forEach((s, i) => {
    const b = el("div", "fn-landing-stat"), v = el("b", "", s.v);
    if (spec.attention && i === 0) {
     b.classList.add("flag");
     v.prepend(el("i", "fn-landing-flag", "!"));
    }
    b.append(v, el("span", "", s.l));
    row.append(b);
   });
   copy.append(row);
  }
  stage.append(copy);
  card.append(stage);
  tilt(card, stage);
  return card;
 }
 window.KhalfanTopicLanding = {
  render: render,
  specs: SPECS,
  photos: PHOTOS
 };
})();
