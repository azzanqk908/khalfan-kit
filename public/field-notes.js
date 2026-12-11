window.initFieldNotes = function(B) {
 const $ = id => document.getElementById(id), api = B.getJson;
 let model = null, topicId = localStorage.getItem("fn-topic") || "running", sectionScroll = {}, newsCategory = "all", selected = null, threads = [], flags = {}, account = "all", filter = "needs", search = "", searchSource = "all", listSeq = 0, chatSeq = 0, composer = null, helpSeq = 0, externalPoll = null;
 const reads = new KhalfanReadCache(api, {
  maxAge: 18e5
 }), inboxPages = new Map, inboxScroll = {};
 let inboxPoll = null, inboxRefresh = null, inboxLive = null, externalRefresh = null, liveThread = null, waEvents = null, threadKeeper = null, threadVoice = null, threadMedia = null, threadSched = null, nativePaused = false, rowLimit = 80, flagsVersion = 0, youSeq = 0, youAt = 0, saveYouTimer = null, forceYouNext = false;
 const listPane = () => document.body.classList.contains("fn-list-pane"), listScroller = () => listPane() ? $("scr-inbox") : $("content");
 let listOn = false;
 const active = screen => !document.hidden && !nativePaused && (document.body.dataset.screen === screen || screen === "inbox" && listPane());
 function invalidateChat(a, id) {
  if (a !== "whatsapp" && a !== "teams") return;
  inboxPages.delete(a);
  if (a === "whatsapp" && typeof id === "string" && id) {
   const one = "/api/comms/message?account=whatsapp&id=" + encodeURIComponent(id);
   reads.invalidate(key => key.startsWith("/api/comms/threads?account=whatsapp") || key === one || key.startsWith(one + "&"));
   return;
  }
  reads.invalidate(key => key.includes("account=" + a) || key.includes("/teams/"));
 }
 const WA_THREAD = "/api/comms/message?account=whatsapp&id=";
 const emojiShow = e => String(e || "").replace(/\p{Extended_Pictographic}(?![\uFE0F\u{1F3FB}-\u{1F3FF}])/gu, c => /\p{Emoji_Presentation}/u.test(c) ? c : c + "️");
 function syncLive() {
  const want = typeof EventSource === "function" && (active("inbox") || active("external") && !!liveThread);
  if (want && !waEvents) {
   waEvents = new EventSource("/api/comms/events");
   waEvents.addEventListener("wa", e => {
    let d = null;
    try {
     d = JSON.parse(e.data);
    } catch {}
    if (d) waChanged(Array.isArray(d.chats) ? d.chats : [], Array.isArray(d.touched) ? d.touched : []);
   });
  } else if (!want && waEvents) {
   waEvents.close();
   waEvents = null;
  }
 }
 function waChanged(chats, touched = []) {
  const ids = new Set([ ...chats.map(c => String(c.id)), ...touched.map(String) ]);
  reads.invalidate(k => chats.length > 0 && k === "/api/comms/threads?account=whatsapp" || k.startsWith(WA_THREAD) && ids.has(decodeURIComponent(k.slice(WA_THREAD.length))));
  if (liveThread && ids.has(liveThread) && active("external")) void externalRefresh?.(true);
  if (chats.length && active("inbox")) void inboxLive?.();
  if (active("inbox")) setTimeout(() => {
   for (const c of chats.slice(0, 4)) {
    const id = String(c.id);
    if (id && id !== liveThread) prefetchThread({
     account: "whatsapp",
     id: id
    });
   }
  }, 300);
 }
 new MutationObserver(() => setTimeout(syncLive, 0)).observe(document.body, {
  attributes: true,
  attributeFilter: [ "data-screen", "class" ]
 });
 const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 };
 const btn = (text, fn, cls = "") => {
  const n = el("button", "fn-btn " + cls, text);
  n.type = "button";
  n.onclick = fn;
  return n;
 };
 const SYMBOLS = {
  attach: '<path d="m21 11-8 8a5.7 5.7 0 0 1-8-8l9-9a3.5 3.5 0 0 1 5 5l-9 9a1.4 1.4 0 0 1-2-2l8-8"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  compose: '<path d="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M15 4l5 5M10 14l-1 4 4-1 8-8a2.1 2.1 0 0 0-5-5z"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18A8 8 0 0 1 5 15"/>',
  spark: '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>',
  running: '<circle cx="15" cy="4" r="2"/><path d="m8 10 4-3 4 4 4 1M12 7l-2 7-5 6M10 14l5 2v5M8 10l-4-1"/>',
  health: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="M3 12h4l2-4 4 8 2-4h6"/>',
  stocks: '<path d="M4 4v16h16M7 14l4-4 4 2 5-6M16 6h4v4"/>',
  spending: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2"/>',
  tasks: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 3h6v4H9zM8 14l3 3 5-6"/>',
  servers: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M12 6.5h5M12 17.5h5"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  weather: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  news: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h3M14 15h2M8 18h3M14 18h2"/>'
 };
 SYMBOLS["google-play"] = '<path d="m5 3 16 9-16 9V3Z"/><path d="m5 3 11 13M5 21 16 8"/>';
 SYMBOLS.star = '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>';
 SYMBOLS["star-on"] = '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>';
 SYMBOLS.edit = '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>';
 SYMBOLS.forward = '<path d="m14 7 5 5-5 5"/><path d="M19 12H9a5 5 0 0 0-5 5v1"/>';
 SYMBOLS["forward-many"] = '<path d="m11 7 5 5-5 5"/><path d="m16 7 5 5-5 5"/><path d="M16 12H8a5 5 0 0 0-5 5v1"/>';
 SYMBOLS.school = '<path d="M2 9.5 12 5l10 4.5-10 4.5Z"/><path d="M6 11.3V16c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.7M22 9.5v5.5"/>';
 Object.assign(SYMBOLS, {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sliders: '<path d="M4 7.5h9M18 7.5h2M4 16.5h3M11 16.5h9"/><circle cx="15.5" cy="7.5" r="2.2"/><circle cx="8.5" cy="16.5" r="2.2"/>',
  wave: '<path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="3"/><path d="m22 8-6 4 6 4z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  vmore: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  mute: '<path d="M8.7 3.9A6 6 0 0 1 18 8c0 3.2.6 5.2 1.3 6.5"/><path d="M17 17H3s3-2 3-9c0-.5.1-1 .2-1.5"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/><path d="m2 2 20 20"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
 });
 Object.assign(SYMBOLS, {
  camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.6"/>'
 });
 const symbol = name => {
  const n = el("span", "fn-symbol");
  n.setAttribute("aria-hidden", "true");
  n.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (SYMBOLS[name] || SYMBOLS.spark) + "</svg>";
  return n;
 };
 const iconBtn = (label, name, fn, cls = "") => {
  const n = btn("", fn, "fn-icon-btn " + cls);
  n.setAttribute("aria-label", label);
  n.title = label;
  n.append(symbol(name));
  return n;
 };
 const paintScrollEdges = n => {
  const left = Math.abs(n.scrollLeft), max = n.scrollWidth - n.clientWidth;
  n.classList.toggle("can-prev", left > 2);
  n.classList.toggle("can-next", max - left > 2);
 };
 function scrollEdges(n, selected) {
  n.classList.add("fn-scroll-track");
  n.addEventListener("scroll", () => paintScrollEdges(n), {
   passive: true
  });
  requestAnimationFrame(() => {
   if (!n.isConnected) return;
   if (selected) {
    const a = selected.getBoundingClientRect(), b = n.getBoundingClientRect();
    if (a.right > b.right) n.scrollLeft += a.right - b.right + 4; else if (a.left < b.left) n.scrollLeft += a.left - b.left - 4;
   }
   paintScrollEdges(n);
  });
 }
 window.addEventListener("resize", () => document.querySelectorAll(".fn-scroll-track").forEach(paintScrollEdges), {
  passive: true
 });
 const download = url => {
  if (window.KhalfanFiles) window.KhalfanFiles.download(url); else window.open(url, "_blank", "noopener");
 };
 const post = async (url, body, headers = {}) => {
  const a = url === "/api/comms/teams/chat" ? "teams" : url === "/api/comms/send" ? body.account : null, id = url === "/api/comms/send" ? body.threadId : null;
  if (a) invalidateChat(a, id);
  try {
   return await api(url, {
    method: "POST",
    headers: {
     "Content-Type": "application/json",
     ...headers
    },
    body: JSON.stringify(body)
   });
  } finally {
   if (a) invalidateChat(a, id);
   if (/^\/api\/you\/.*(?:archive|builder\/chat)$/.test(url)) {
    forceYouNext = true;
    reads.invalidate(key => key === "/api/you");
   }
  }
 };
 const fmt = v => v == null ? "No data" : typeof v === "number" ? new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 3
 }).format(v) : String(v);
 const DAY = 864e5, dayStart = d => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
 }, clock = d => d.toLocaleTimeString("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
 });
 const parseWhen = v => {
  if (v == null || v === "") return null;
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (typeof v === "number") return new Date(v < 1e11 ? v * 1e3 : v);
  const s = String(v).trim();
  let m;
  if (m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  if (m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)) return new Date(+m[3], +m[2] - 1, +m[1], 12);
  if (m = s.match(/^(\d{4})-(\d{2})$/)) return new Date(+m[1], +m[2] - 1, 1, 12);
  if (!/\d{4}-\d{2}-\d{2}|^\d{9,}$/.test(s)) return null;
  const d = new Date(s.replace(" ", "T"));
  return isNaN(d) ? null : d;
 };
 const dayName = d => {
  const n = Math.round((dayStart(d) - dayStart(Date.now())) / DAY);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return d.toLocaleDateString("en-GB", {
   weekday: "short",
   day: "numeric",
   month: "short",
   ...d.getFullYear() !== (new Date).getFullYear() ? {
    year: "numeric"
   } : {}
  });
 };
 const stamp = v => {
  const d = parseWhen(v);
  if (!d) return "Sync time unavailable";
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? dayName(d) : dayName(d) + " " + clock(d);
 };
 const when = v => {
  const d = parseWhen(v);
  if (!d) return String(v ?? "");
  const s = String(v);
  if (/^\d{4}-\d{2}$/.test(s)) return d.toLocaleDateString("en-GB", {
   month: "short",
   year: "numeric"
  });
  if (/^\d{4}-\d{2}-\d{2}$|^\d{2}\/\d{2}\/\d{4}$/.test(s)) return dayName(d);
  return dayName(d) + " · " + clock(d);
 };
 const syncText = at => {
  const d = parseWhen(at);
  if (!d) return "Sync time unknown";
  const n = Math.round((dayStart(d) - dayStart(Date.now())) / DAY), dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(at));
  if (n === 0) return dateOnly ? "Synced today" : "Synced " + clock(d);
  if (n === -1) return "Synced yesterday" + (dateOnly ? "" : " " + clock(d));
  return "Synced " + d.toLocaleDateString("en-GB", {
   weekday: "short",
   day: "numeric",
   month: "short"
  });
 };
 const money = v => String(v ?? "").replace(/(^|[^\d.,])(\d{4,})(?=(?:\.\d+)?(?:\s|$))/g, (m, a, n) => a + Number(n).toLocaleString("en-GB"));
 const hms = s => {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" : "") + String(m).padStart(h ? 2 : 1, "0") + ":" + String(x).padStart(2, "0");
 };
 const GROUPED = new Set([ "calendar.events", "spending.transactions" ]);
 const STATUS = {
  done: "Done",
  failed: "Failed",
  running: "Running",
  queued: "Queued",
  pending: "Pending",
  cancelled: "Cancelled",
  open: "Open"
 };
 const BANKS = window.KK_CONFIG.banks || {};
 function rowParts(r, s, grouped) {
  const d = r.detailData || {};
  let title = r.title || "", detail = friendly(r.detail || ""), value = money(r.value || ""), badge = null, cls = "";
  if (grouped && r.detail) {
   const parts = String(r.detail).split(" · ");
   if (parts.length > 1 && parseWhen(parts[0])) detail = friendly(parts.slice(1).join(" · "));
  }
  if (s.source === "calendar.events") {
   value = d.at ? d.at + (d.end ? " to " + d.end : "") : "";
   detail = d.location || "";
  }
  if (s.source === "spending.transactions") {
   const credit = d.type === "credit";
   value = (credit ? "+" : "") + money(String(r.value || "").replace(/^[−+-]\s*/, ""));
   cls = credit ? "credit" : "";
   detail = [ BANKS[d.bank] || (d.bank ? String(d.bank).toUpperCase() : ""), d.kind === "card" ? "Card" : d.kind === "account" ? "Transfer" : d.kind, d.category && d.category !== title ? d.category : "" ].filter(Boolean).join(" · ");
  }
  if (/^tasks\./.test(s.source)) {
   const st = String(r.detail || "").toLowerCase();
   if (STATUS[st]) {
    badge = el("span", "fn-status-badge " + st, STATUS[st]);
    detail = s.source === "tasks.work" && d.at ? when(d.at) : "";
   }
  }
  if (/^security\./.test(s.source) && r.securityStatus) {
   badge = el("span", "fn-status-badge " + ({
    ok: "done",
    attention: "failed"
   }[r.securityStatus] || "pending"), r.value || {
    ok: "OK",
    attention: "Needs attention"
   }[r.securityStatus] || "Unchecked");
  }
  if (s.source === "stocks.holdings" && d.shares) detail = Number(d.shares).toLocaleString("en-GB") + " shares" + (d.price ? " · " + Number(d.price).toFixed(2) + " " + (window.KK_CONFIG.currency || "") + " each" : "");
  return {
   title: title,
   detail: detail,
   value: value,
   badge: badge,
   cls: cls
  };
 }
 const KEYS = {
  recorded_at: "Recorded",
  source: "Source",
  status: "Status",
  date: "Date",
  distance_km: "Distance",
  terrain: "Terrain",
  goal: "Goal",
  isin: "ISIN",
  shares: "Shares",
  price: "Price",
  value: "Value",
  bank: "Bank",
  kind: "Type",
  type: "Direction",
  amount: "Amount",
  category: "Category",
  merchant: "Merchant",
  ts: "Time",
  at: "Starts",
  end: "Ends",
  created: "Created",
  startedAt: "Started",
  finishedAt: "Finished",
  due: "Due",
  done: "Done",
  doneAt: "Completed",
  target: "Target",
  duration_s: "Duration",
  elev_gain_m: "Elevation gain",
  avg_hr: "Heart rate",
  max_hr: "Max heart rate",
  avg_pace: "Pace",
  calories: "Calories",
  location: "Location"
 };
 const humanKey = k => KEYS[k] || k.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
 function humanVal(k, v) {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (k === "source") return /^Khalfan user message/i.test(String(v)) ? "You told Khalfan" : {
   outlook: "Work calendar",
   gcal: "Google Calendar"
  }[v] || String(v);
  if (k === "status") return v === "user_stated" ? "" : STATUS[String(v).toLowerCase()] || String(v).replace(/_/g, " ");
  if (k === "terrain") return String(v).replace(/\/non-terrain$/, "").replace(/^./, c => c.toUpperCase());
  if (k === "bank") return BANKS[v] || String(v).toUpperCase();
  if (k === "kind") return {
   card: "Card",
   account: "Transfer"
  }[v] || String(v);
  if (k === "type") return {
   debit: "Paid out",
   credit: "Received"
  }[v] || String(v);
  if (k === "date") return when(v);
  if (/(_at$|At$|^ts$|^created$|^due$)/.test(k)) return when(v);
  if (typeof v === "number") {
   if (/_km$/.test(k)) return fmt(v) + " km";
   if (/_m$/.test(k)) return fmt(v) + " m";
   if (/_s$/.test(k)) return hms(v);
   if (k === "amount" || k === "price" || k === "value") return v.toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
   }) + (window.KK_CONFIG.currency ? " " + window.KK_CONFIG.currency : "");
   return fmt(v);
  }
  return friendly(String(v));
 }
 const friendly = v => String(v || "").replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?/g, d => when(d)).replace(/\b\d{4}-\d{2}-\d{2}\b/g, d => when(d)).replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, d => when(d));
 const accountName = a => ({
  whatsapp: "WhatsApp",
  work: "Work email",
  gmail: "Gmail",
  teams: "Teams"
 }[a] || a);
 const isChat = a => a === "whatsapp" || a === "teams";
 const teamsLink = url => {
  try {
   const u = new URL(url);
   return u.protocol === "https:" && !u.username && !u.password && [ "teams.microsoft.com", "teams.cloud.microsoft" ].includes(u.hostname) ? u.href : null;
  } catch {
   return null;
  }
 };
 const err = (box, e) => {
  box.replaceChildren(el("p", "fn-error", e.message || String(e)));
 };
 let dialogId = 0;
 function dialog(title) {
  topicSwipe.cancel();
  const d = el("dialog", "fn-dialog"), head = el("div", "fn-dialog-head"), body = el("div", "fn-dialog-body"), heading = el("h2", "", title);
  heading.id = "fn-dialog-" + ++dialogId;
  d.setAttribute("aria-labelledby", heading.id);
  head.append(heading, iconBtn("Close", "close", () => d.close(), "quiet fn-close"));
  d.append(head, body);
  document.body.append(d);
  d.addEventListener("close", () => {
   helpSeq++;
   d.remove();
  });
  d.addEventListener("click", e => {
   if (e.target === d) {
    const r = d.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close();
   }
  });
  d.showModal();
  return {
   d: d,
   body: body
  };
 }
 function handoff(text) {
  B.switchTab("chat");
  $("text").value = text;
  $("text").dispatchEvent(new Event("input"));
  $("text").focus();
 }
 function restoreScroll() {
  requestAnimationFrame(() => {
   $("content").scrollTop = sectionScroll[topicId] || 0;
  });
 }
 const widgets = window.createTopicWidgets({
  el: el,
  btn: btn,
  api: api,
  post: post,
  dialog: dialog,
  openThread: openThread,
  scrollEdges: scrollEdges,
  snack: B.showSnack,
  metricsPaused: B.metricsPaused,
  onTasksChanged: updated => tasksChanged(updated),
  source: id => model?.sources?.[id]
 });
 const running = window.createRunningTopic?.({
  el: el,
  btn: btn,
  api: api,
  dialog: dialog,
  handoff: handoff,
  stamp: stamp,
  source: id => model?.sources?.[id]
 }) || null;
 const stocks = window.createStocksTopic?.({
  el: el,
  btn: btn,
  dialog: dialog,
  openDashboard: () => B.switchTab("stocks"),
  source: id => model?.sources?.[id]
 }) || null;
 const topicPlugins = (window.KhalfanTopicPlugins || []).map(make => {
  try {
   return make({
    el: el,
    btn: btn,
    api: api,
    post: post,
    dialog: dialog,
    handoff: handoff,
    stamp: stamp,
    when: when,
    syncText: syncText,
    friendly: friendly,
    openRecord: (r, s) => openRecord(r, s),
    openThread: openThread,
    openTasks: view => openTasks(view),
    switchTab: B.switchTab,
    openSpend: B.openSpend,
    source: id => model?.sources?.[id],
    viz: window.KhalfanViz
   });
  } catch (e) {
   console.error("For You plugin failed to start", e);
   return null;
  }
 }).filter(p => p && typeof p.render === "function");
 const topicSwipe = new KhalfanTopicSwipe({
  surface: $("content"),
  page: $("scr-you"),
  enabled: () => active("you") && !!model,
  neighbor: direction => {
   const topics = model.topics.filter(t => !model.meta[t.id]?.archived), index = topics.findIndex(t => t.id === topicId), step = getComputedStyle($("topicNav")).direction === "rtl" ? -direction : direction;
   return index < 0 ? null : topics[index + step]?.id;
  },
  navigate: selectTopic
 });
 function selectTopic(id) {
  if (id === topicId || !model?.topics.some(t => t.id === id)) return false;
  sectionScroll[topicId] = $("content").scrollTop;
  topicId = id;
  renderYou();
  restoreScroll();
  return true;
 }
 function saveYouSnapshot(value, at) {
  clearTimeout(saveYouTimer);
  saveYouTimer = setTimeout(() => {
   const snapshot = {
    ...value,
    sources: {
     ...value.sources
    }
   };
   if (snapshot.sources["tasks.actions"]) snapshot.sources["tasks.actions"] = {
    kind: "records",
    label: "Email & WhatsApp",
    data: [],
    at: null,
    state: "pending",
    savedOnly: true
   };
   try {
    localStorage.setItem("fn-you-cache", JSON.stringify(snapshot));
    localStorage.setItem("fn-you-cache-at", String(at));
   } catch {}
  }, 50);
 }
 async function you(force = false) {
  if (document.body.dataset.screen !== "you") return;
  force = force || forceYouNext;
  forceYouNext = false;
  const seq = ++youSeq, box = $("scr-you");
  if (!model) try {
   const savedAt = Number(localStorage.getItem("fn-you-cache-at"));
   if (Date.now() - savedAt < 864e5) {
    const saved = JSON.parse(localStorage.getItem("fn-you-cache"));
    if (saved?.topics && saved?.sources && saved?.meta) {
     model = saved;
     youAt = savedAt;
    }
   }
  } catch {}
  let rendered = false;
  if (model) {
   renderYou(true, false);
   restoreScroll();
   rendered = true;
  } else box.replaceChildren(el("p", "fn-loading", "Loading your topics"));
  const notice = (text, detail) => {
   const n = box.querySelector(".fn-sync");
   if (n) {
    n.dataset.base = n.dataset.base || n.textContent;
    n.textContent = n.dataset.base + " · " + text;
    n.classList.add("stale");
    if (detail) n.title = detail;
   }
  };
  if (model && Date.now() - youAt > 6e4) notice("Updating");
  try {
   await reads.read("/api/you", {
    force: force,
    ttl: 6e4,
    onValue: value => {
     if (seq !== youSeq || !active("you")) return;
     if (value === model && rendered) return;
     const top = $("content").scrollTop;
     model = value;
     youAt = Date.now() - Math.max(0, value._cache?.ageMs || 0);
     saveYouSnapshot(model, youAt);
     renderYou(!rendered, !value._cache?.stale);
     if (rendered) $("content").scrollTop = top; else restoreScroll();
     rendered = true;
     if (value._cache?.stale) notice("Updating");
    }
   });
  } catch (e) {
   if (seq !== youSeq || !active("you")) return;
   if (model) notice("Update unavailable", e.message); else {
    err(box, e);
    box.append(btn("Try again", () => you(true)));
   }
  }
 }
 function renderYou(recordVisit = true, allowFallback = true) {
  topicSwipe.cancel();
  const box = $("scr-you");
  box.replaceChildren();
  const active = model.topics.filter(t => !model.meta[t.id]?.archived);
  let topic = model.topics.find(t => t.id === topicId);
  if (!topic && !allowFallback) {
   widgets.leave();
   renderTopicNav(active);
   box.append(el("p", "fn-loading", "Loading your topic"));
   return;
  }
  topic = topic || active[0];
  if (!topic) {
   box.append(el("p", "fn-empty", "Your topics are in Archive."), btn("Open Archive", () => B.switchTab("archive")));
   return;
  }
  topicId = topic.id;
  if (!model.meta[topicId]?.archived) localStorage.setItem("fn-topic", topicId);
  renderTopicNav(active);
  const h = el("div", "fn-topic-head");
  const source = topic.sections.map(x => model.sources[x.source]).find(x => x?.at);
  const states = topic.sections.map(x => model.sources[x.source]?.state).filter(Boolean), worst = states.includes("failed") ? "failed" : states.includes("partial") ? "partial" : states.includes("stale") ? "stale" : "ready", sync = el("span", "fn-sync " + worst, topic.sections[0]?.source === "tasks.actions" ? "Email & WhatsApp" : source ? source.label + " · " + syncText(source.at) : topic.name);
  sync.title = {
   stale: "Some of this data is more than a day and a half old",
   failed: "A source could not be read",
   partial: "Some records could not be refreshed"
  }[worst] || "Up to date";
  h.append(sync, iconBtn("More", "more", () => topicMenu(topic), "quiet"));
  box.append(h);
  box.dataset.topic = topic.id;
  if (model.meta[topicId]?.archived) {
   const notice = el("div", "fn-notice", "Archived topic · sources keep syncing");
   notice.append(btn("Restore", async () => {
    await post("/api/you/" + topicId + "/archive", {
     archived: false
    });
    await you();
   }, "quiet"));
   box.append(notice);
  }
  let landing = null;
  try {
   landing = window.KhalfanTopicLanding?.render(topic, model.sources, {
    syncText: syncText
   });
   if (landing) box.append(landing);
  } catch (e) {
   console.error("For You landing failed", e);
  }
  const replaced = new Set((landing?.dataset.replaces || "").split(",").filter(Boolean));
  let hero = !!landing;
  for (const s of topic.sections) {
   const data = model.sources[s.source];
   if (!data || replaced.has(s.source)) continue;
   const n = renderSection(s, data, !hero);
   if (n.classList.contains("hero")) hero = true;
   box.append(n);
  }
  widgets.activate(topic, model);
  if (recordVisit) post("/api/you/" + topicId + "/visit", {}).catch(() => {});
 }
 function renderTopicNav(active) {
  const host = $("topicNav");
  let strip = host.firstElementChild, scroll = strip?.querySelector(".fn-topic-scroll");
  if (!strip) {
   strip = el("div", "fn-strip");
   scroll = el("div", "fn-topic-scroll");
   scroll.addEventListener("scroll", () => scroll.classList.toggle("scrolled", scroll.scrollLeft > 1), {
    passive: true
   });
   const more = btn("", topicPicker, "quiet fn-topics-button");
   more.setAttribute("aria-label", "All topics and add topic");
   more.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><path d="M16.75 13.5v6.5M13.5 16.75H20"/></svg>';
   strip.append(scroll, more);
   host.replaceChildren(strip);
  }
  const key = active.map(t => t.id + ":" + t.name).join("|");
  if (scroll.dataset.topics !== key) {
   const previous = scroll.scrollLeft;
   scroll.replaceChildren();
   for (const t of active) {
    const n = el("button", "fn-topic", t.name);
    n.dataset.topic = t.id;
    n.onclick = () => selectTopic(t.id);
    scroll.append(n);
   }
   scroll.dataset.topics = key;
   scroll.scrollLeft = previous;
  }
  for (const n of scroll.children) {
   const selected = n.dataset.topic === topicId;
   n.classList.toggle("active", selected);
   n.setAttribute("aria-pressed", String(selected));
   if (selected) n.setAttribute("aria-current", "page"); else n.removeAttribute("aria-current");
  }
  const selected = scroll.querySelector(".active");
  if (selected) {
   const a = selected.getBoundingClientRect(), v = scroll.getBoundingClientRect();
   if (a.left < v.left + 12) scroll.scrollLeft += a.left - v.left - 12; else if (a.right > v.right - 100) scroll.scrollLeft += a.right - v.right + 100;
  }
 }
 window.addEventListener("resize", () => {
  if (model && document.body.dataset.screen === "you") renderTopicNav(model.topics.filter(t => !model.meta[t.id]?.archived));
 });
 function topicPicker() {
  const {d: d, body: body} = dialog("Topics");
  const q = el("input", "fn-search");
  q.placeholder = "Find a topic";
  q.setAttribute("aria-label", "Find a topic");
  q.type = "search";
  q.enterKeyHint = "search";
  const list = el("div", "fn-picker-grid");
  const render = () => {
   list.replaceChildren();
   for (const t of model.topics.filter(t => t.name.toLowerCase().includes(q.value.toLowerCase()))) {
    const archived = !!model.meta[t.id]?.archived, n = el("button", "fn-picker-item" + (t.id === topicId ? " current" : "") + (archived ? " archived" : ""));
    n.type = "button";
    const first = t.sections.map(x => model.sources[x.source]).find(x => x?.at);
    const copy = el("span", "fn-picker-copy");
    copy.append(el("span", "fn-picker-name", t.name), el("small", "", archived ? "Archived" : t.id === topicId ? "Open now" : first ? first.label : ""));
    n.append(symbol(t.id), copy);
    if (t.id === topicId) n.setAttribute("aria-current", "page");
    n.onclick = () => {
     d.close();
     sectionScroll[topicId] = $("content").scrollTop;
     topicId = t.id;
     B.switchTab("you");
     renderYou();
     restoreScroll();
    };
    list.append(n);
   }
   if (!list.children.length) list.append(el("p", "fn-empty", "No topic matches."));
  };
  q.oninput = render;
  body.append(q, list, btn("Add a topic", () => {
   d.close();
   B.switchTab("builder");
  }, "primary fn-wide fn-top-space"));
  render();
 }
 function topicMenu(topic) {
  const {d: d, body: body} = dialog(topic.name);
  const menu = el("div", "fn-menu");
  const item = (title, sub, fn, cls = "") => {
   const b = el("button", "fn-menu-item" + (cls ? " " + cls : ""));
   b.type = "button";
   b.append(el("span", "", title), el("small", "", sub));
   b.onclick = fn;
   menu.append(b);
  };
  item("Ask Khalfan about " + topic.name, "Opens the assistant with this topic in context", () => {
   d.close();
   handoff("Help me understand my " + topic.name + " data.");
  });
  item("Refresh data", "Pulls the latest from every source now", async () => {
   d.close();
   await you(true);
  });
  item("Archive topic", "Hides it from You. Sources keep syncing and it can be restored", async () => {
   await post("/api/you/" + topic.id + "/archive", {
    archived: true
   });
   d.close();
   topicId = model.topics.find(t => t.id !== topic.id && !model.meta[t.id]?.archived)?.id;
   await you();
  }, "danger");
  body.append(menu);
  const sources = topic.sections.map(x => model.sources[x.source]).filter(x => x && x.at);
  const lines = [ ...new Map(sources.map(x => [ x.label, x ])).values() ].map(x => x.label + " · " + syncText(x.at));
  if (model.lastLayoutAt) lines.push("Layout adapts nightly · last change " + stamp(model.lastLayoutAt));
  body.append(el("p", "fn-note fn-top-space", lines.join("\n")));
 }
 function renderNews(s, data) {
  const box = el("div", "fn-news");
  box.dataset.source = s.source;
  const groups = data.groups?.length ? data.groups : [ {
   id: "all",
   label: s.title
  } ], records = data.data || [];
  const safeUrl = (value, image = false) => {
   try {
    const u = new URL(value);
    return (image ? u.protocol === "https:" : [ "https:", "http:" ].includes(u.protocol)) && !u.username && !u.password ? u.href : null;
   } catch {
    return null;
   }
  };
  const age = r => {
   const at = Date.parse(data.at);
   if (typeof r.ageMin !== "number" || !Number.isFinite(r.ageMin) || !Number.isFinite(at)) return "";
   const minutes = Math.max(0, Math.floor(r.ageMin + (Date.now() - at) / 6e4));
   return minutes < 1 ? "Just now" : minutes < 60 ? minutes + "m ago" : minutes < 1440 ? Math.floor(minutes / 60) + "h ago" : Math.floor(minutes / 1440) + "d ago";
  };
  if (data.state === "failed") box.append(el("p", "fn-notice failed", "Headlines could not be refreshed right now.")); else if (data.state === "partial") box.append(el("p", "fn-notice", "Some headlines could not be refreshed."));
  const filters = el("div", "fn-news-filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "News categories");
  const sections = [];
  const select = id => {
   newsCategory = id;
   for (const button of filters.children) {
    const active = button.dataset.category === id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
   }
   for (const section of sections) section.hidden = id !== "all" && section.dataset.category !== id;
  };
  if (groups.length > 1) {
   for (const group of [ {
    id: "all",
    label: "All"
   }, ...groups ]) {
    const button = btn(group.label, () => select(group.id), "fn-news-filter");
    button.dataset.category = group.id;
    filters.append(button);
   }
   box.append(filters);
  }
  for (const group of groups) {
   const items = records.filter(r => group.id === "all" || r.category === group.id), section = el("section", "fn-section fn-news-category"), heading = el("div", "fn-news-heading");
   section.dataset.category = group.id;
   heading.append(el("h2", "", group.label), el("span", "fn-news-count", String(items.length)));
   section.append(heading);
   if (!items.length) section.append(el("p", "fn-empty", "No " + group.label.toLowerCase() + " headlines right now."));
   const list = el("div", "fn-news-list");
   let count = 4;
   const draw = () => {
    list.replaceChildren();
    for (const [i, r] of items.slice(0, count).entries()) {
     const url = safeUrl(r.url), imageUrl = safeUrl(r.imageUrl, true), story = el(url ? "a" : "article", "fn-news-story" + (i === 0 ? " lead" : ""));
     if (url) {
      story.href = url;
      story.target = "_blank";
      story.rel = "noopener noreferrer";
     }
     if (imageUrl) {
      const image = el("img", "fn-news-image");
      image.alt = "";
      image.width = 640;
      image.height = 360;
      image.loading = "lazy";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      image.onerror = () => {
       image.remove();
       story.classList.remove("has-image");
      };
      story.classList.add("has-image");
      image.src = imageUrl;
      story.append(image);
     }
     const copy = el("div", "fn-news-copy"), title = el("h3", "fn-news-title", r.title), source = el("p", "fn-news-source", [ r.detail, age(r) ].filter(Boolean).join(" · "));
     title.dir = "auto";
     source.dir = "auto";
     copy.append(title, source);
     story.append(copy);
     list.append(story);
    }
    if (count < items.length) list.append(btn("Show " + (items.length - count) + " more", () => {
     count += 20;
     draw();
    }, "quiet fn-more"));
   };
   draw();
   section.append(list);
   sections.push(section);
   box.append(section);
  }
  select(groups.some(g => g.id === newsCategory) ? newsCategory : "all");
  return box;
 }
 function renderSection(s, data, allowHero) {
  if (window.renderPlayStoreProgress && /^play\.[a-z]+\.progress$/.test(s.source)) return window.renderPlayStoreProgress(s, data, {
   el: el,
   when: when,
   syncText: syncText
  });
  if (s.source === "news.headlines") return renderNews(s, data);
  const runView = running?.render(s, data);
  if (runView) return runView;
  const stockView = stocks?.render(s, data);
  if (stockView) return stockView;
  for (const p of topicPlugins) {
   let v = null;
   try {
    v = p.render(s, data);
   } catch (e) {
    console.error("For You section failed", s.source, e);
   }
   if (v) return v;
  }
  const widget = widgets.render(s, data);
  if (widget) return widget;
  const n = el("section", "fn-section" + (s.component === "hero" && allowHero ? " hero" : ""));
  n.dataset.source = s.source;
  n.dataset.kind = data.kind;
  n.append(el("h2", "", s.title));
  if (data.state === "failed") n.append(el("p", "fn-notice failed", "This source could not be read right now.")); else if (data.state === "partial") n.append(el("p", "fn-notice", "Some records could not be refreshed."));
  if (data.data == null) return n;
  if (data.kind === "metrics") {
   const grid = el("div", "fn-values fn-top-space");
   for (const m of data.data) {
    const cell = el("div", "fn-measure");
    if (s.source === "health.readiness" && m.label === "Training readiness") cell.style.setProperty("--readiness", Math.max(0, Math.min(100, Number(m.value) || 0)) + "%");
    cell.append(el("div", "fn-label", m.label));
    const value = el("div", "fn-value", m.unit === "money" && typeof m.value === "number" ? m.value.toLocaleString("en-GB", {
     minimumFractionDigits: 2,
     maximumFractionDigits: 2
    }) : fmt(m.value));
    if (m.value != null) value.append(el("span", "fn-unit", m.unit));
    cell.append(value);
    if (m.note) cell.append(el("div", "fn-note", friendly(m.note)));
    grid.append(cell);
   }
   n.append(grid);
  } else if (data.kind === "series") n.append(chart(data, s.component)); else if (data.kind === "text") {
   if (s.source === "running.assessment") {
    n.classList.add("hero", "fn-assessment");
    n.replaceChildren();
    const lead = String(data.data).split("\n\n")[0].replace(/^\p{Lu}\p{Ll}+,\s+(?=\p{Ll})/u, "").replace(/^\p{Ll}/u, c => c.toUpperCase()), sentences = lead.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [ lead ];
    n.append(el("div", "fn-kicker", "Latest run assessed"), el("h2", "", sentences[0].split(/ and,|,|\. /)[0].replace(/[.]$/, "")), el("p", "fn-assessment-summary", lead.startsWith(sentences[0].split(/ and,|,|\. /)[0]) ? lead.slice(sentences[0].split(/ and,|,|\. /)[0].length).replace(/^ and, (?:in )?/, "In ").replace(/^[,. ]+/, "").replace(/^in /, "In ") : lead));
    const latest = model.sources["running.runs"]?.data?.find(r => r.id === String(data.activityId))?.detailData;
    if (latest) {
     const facts = el("div", "fn-run-facts");
     for (const [value, label] of [ [ latest.distance_km, "km" ], [ latest.avg_pace, "/km" ], [ latest.avg_hr, "bpm" ] ]) {
      const fact = el("div");
      fact.append(el("strong", "", fmt(value)), el("span", "", label));
      facts.append(fact);
     }
     n.append(facts);
    }
    const actions = el("div", "fn-actions");
    actions.append(btn("Open assessment", () => {
     const {body: body} = dialog("Run assessment");
     const acts = el("div", "fn-sheet-actions");
     acts.append(btn("Discuss this run", () => {
      body.closest("dialog").close();
      handoff("Discuss my run " + data.activityId + " and its latest coach assessment.");
     }, "primary"));
     body.append(el("div", "fn-sync", data.label + " · " + syncText(data.at)), el("p", "fn-document", friendly(data.data)), acts);
    }, "primary"), btn("Discuss this run", () => handoff("Discuss my run " + data.activityId + " and its latest coach assessment.")));
    n.append(actions);
    const provenance = el("details", "fn-provenance");
    provenance.append(el("summary", "", "Why am I seeing this?"), el("p", "fn-note", "Your latest recorded run has a coach assessment. " + stamp(data.at) + ". Based on Garmin and your dated training context."));
    n.append(provenance);
   } else n.append(el("p", "fn-document", friendly(data.data)));
  } else if (data.kind === "records") {
   if (!data.data.length) n.append(el("p", "fn-empty", data.empty || "Nothing here right now."));
   const list = el("div", "fn-list");
   let count = s.source === "running.runs" ? 3 : 6;
   const grouped = GROUPED.has(s.source);
   const draw = () => {
    list.replaceChildren();
    let lastDay = null;
    for (const r of data.data.slice(0, count)) {
     const row = el("button", "fn-row" + (s.component === "timeline" ? " timeline" : ""));
     row.type = "button";
     if (grouped) {
      const key = dayName(parseWhen(r.at) || parseWhen(r.detailData?.ts) || new Date);
      if (key !== lastDay) {
       list.append(el("div", "fn-day", key));
       lastDay = key;
      }
     }
     if (s.source === "running.races") row.classList.add("fn-race");
     const col = el("div", "fn-row-body"), p = rowParts(r, s, grouped);
     if (p.cls) row.classList.add(p.cls);
     if (r.url) row.classList.add("fn-link");
     col.append(el("div", "fn-row-title", p.title), el("div", "fn-row-detail", p.detail));
     row.append(col, p.badge || el("span", "fn-row-value", p.value));
     if (s.source === "running.races") {
      row.replaceChildren(el("div", "fn-race-date", friendly(r.at)), el("div", "fn-race-title", r.title.replace(/(\d+) km event/, "$1K event")), el("div", "fn-race-summary", r.value + " away · " + (r.detailData?.goal || "")));
     }
     row.onclick = () => openRecord(r, s);
     list.append(row);
    }
    if (count < data.data.length) list.append(btn("Show " + (data.data.length - count) + " more", () => {
     count += 20;
     draw();
    }, "quiet fn-more"));
   };
   draw();
   n.append(list);
  }
  if (data.note) n.append(el("p", "fn-note", data.note));
  if (s.source === "stocks.coverage") n.append(btn("Full portfolio & export", () => B.switchTab("stocks"), "quiet"));
  if (s.source === "tasks.reminders") n.append(btn("Add reminder", () => handoff("Create a reminder for me: "), "quiet"));
  if (s.source === "tasks.todos") n.append(btn("Add a to-do", () => handoff("Add a to-do: "), "quiet"));
  if (s.source.startsWith("running.") && s.source === "running.plan") n.append(btn("Plan with the coach", () => handoff("Review my current running data and help plan my next sessions."), "quiet"));
  return n;
 }
 function chart(data, type) {
  const box = el("div", "fn-chart-box");
  const values = data.data;
  if (!values.length) {
   box.append(el("p", "fn-empty", data.empty || "No history yet."));
   return box;
  }
  const finite = values.flatMap(p => [ p.value, p.secondary ]).filter(v => typeof v === "number" && Number.isFinite(v));
  if (!finite.length) {
   box.append(el("p", "fn-empty", "No measured values yet."));
   return box;
  }
  const unit = data.unit || "";
  const num = v => v == null ? "" : unit === "s/km" ? Math.floor(v / 60) + ":" + String(Math.round(v % 60)).padStart(2, "0") : Number(v).toLocaleString("en-GB", {
   maximumFractionDigits: unit === "money" || Math.abs(v) >= 100 ? 0 : 1
  });
  const isMonth = l => /^\d{4}-\d{2}$/.test(String(l)), isDay = l => /^\d{4}-\d{2}-\d{2}/.test(String(l));
  const axis = l => {
   const d = parseWhen(l);
   if (!d) return String(l);
   return isMonth(l) ? d.toLocaleDateString("en-GB", {
    month: "short",
    ...d.getFullYear() !== (new Date).getFullYear() ? {
     year: "numeric"
    } : {}
   }) : d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short"
   });
  };
  const currentMonth = (new Date).toLocaleDateString("en-CA", {
   timeZone: window.KK_CONFIG.timeZone,
   year: "numeric",
   month: "2-digit"
  }), last = values.at(-1), head = el("div", "fn-chart-head");
  head.append(el("span", "fn-chart-current", num(last.value) + (unit && unit !== "s/km" ? " " + unit : unit === "s/km" ? " /km" : "")), el("span", "fn-chart-caption", isMonth(last.label) ? axis(last.label) + (last.label === currentMonth ? " so far" : "") : type === "bars" && data.period !== "daily" && isDay(last.label) ? "Week of " + axis(last.label) : isDay(last.label) ? axis(last.label) : String(last.label)));
  box.append(head);
  const hi = Math.max(...finite), lo = Math.min(...finite), pad = (hi - lo) * .08 || Math.abs(hi) * .08 || 1, max = type === "bars" ? Math.max(hi, 0) * 1.14 || 1 : hi + pad, min = type === "bars" ? Math.min(lo, 0) : lo - pad;
  const points = values.length > 120 ? values.filter((_, i) => i % Math.ceil(values.length / 120) === 0 || i === values.length - 1) : values;
  const W = 340, H = 150, top = 20, bottom = 134, NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("class", "fn-chart");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", data.label + " history; values available below");
  const add = (tag, attrs, parent) => {
   const n = document.createElementNS(NS, tag);
   for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
   (parent || svg).append(n);
   return n;
  };
  const x = i => 6 + i / Math.max(1, points.length - 1) * (W - 12), y = v => bottom - (v - min) / (max - min || 1) * (bottom - top);
  for (let i = 0; i < 3; i++) add("line", {
   x1: 0,
   y1: top + i * (bottom - top) / 2,
   x2: W,
   y2: top + i * (bottom - top) / 2,
   class: "fn-grid"
  });
  if (type === "bars") {
   const slot = W / points.length, w = Math.max(3, Math.min(30, slot * .62));
   points.forEach((p, i) => {
    if (p.value == null) return;
    const cx = slot * i + slot / 2, topY = Math.min(y(p.value), y(0)), h = Math.max(2, Math.abs(y(0) - y(p.value)));
    const r = add("rect", {
     x: (cx - w / 2).toFixed(1),
     y: topY.toFixed(1),
     width: w.toFixed(1),
     height: h.toFixed(1),
     rx: Math.min(5, w / 2),
     class: "fn-bar" + (i === points.length - 1 ? " fn-bar-last" : "")
    });
    add("title", {}, r).textContent = axis(p.label) + ": " + num(p.value) + " " + unit;
    if (points.length <= 14) {
     const t = add("text", {
      x: cx.toFixed(1),
      y: (topY - 6).toFixed(1),
      class: "fn-bar-value",
      "text-anchor": "middle"
     });
     t.textContent = num(p.value);
    }
   });
  } else {
   const lastIdx = f => {
    for (let i = points.length - 1; i >= 0; i--) if (points[i][f] != null) return i;
    return -1;
   };
   for (const field of [ "secondary", "value" ]) {
    let d = "", pen = false;
    points.forEach((p, i) => {
     if (p[field] == null) {
      pen = false;
      return;
     }
     d += (pen ? " L" : " M") + x(i).toFixed(1) + " " + y(p[field]).toFixed(1);
     pen = true;
    });
    if (!d) continue;
    if (field === "value") {
     const first = points.findIndex(p => p.value != null), li = lastIdx("value");
     add("path", {
      d: d + " L" + x(li).toFixed(1) + " " + bottom + " L" + x(first).toFixed(1) + " " + bottom + " Z",
      class: "fn-area"
     });
    }
    add("path", {
     d: d,
     class: field === "value" ? "fn-line" : "fn-line-secondary"
    });
   }
   const li = lastIdx("value");
   if (li >= 0) add("circle", {
    cx: x(li).toFixed(1),
    cy: y(points[li].value).toFixed(1),
    r: 4,
    class: "fn-dot"
   });
  }
  box.append(svg);
  const labels = el("div", "fn-chart-labels"), mid = points[Math.floor((points.length - 1) / 2)];
  labels.append(el("span", "", axis(values[0].label)), el("span", "", points.length > 6 ? axis(mid.label) : ""), el("span", "", axis(last.label)));
  box.append(labels);
  if (data.secondaryLabel) {
   const legend = el("div", "fn-legend");
   legend.append(el("span", "fn-legend-solid", "Value"), el("span", "fn-legend-dashed", data.secondaryLabel));
   box.append(legend);
  }
  const details = el("details", "fn-chart-data"), sum = el("summary", "", "All values");
  details.append(sum);
  const table = el("table", "fn-chart-table");
  for (const p of values.slice(-100).reverse()) {
   const tr = el("tr");
   tr.append(el("th", "", axis(p.label)), el("td", "", num(p.value) + (unit ? " " + unit : "")));
   table.append(tr);
  }
  details.append(table);
  box.append(details);
  return box;
 }
 function openRecord(r, s) {
  if (r.url && /^https?:\/\//i.test(r.url)) {
   window.open(r.url, "_blank", "noopener");
   return;
  }
  if (r.action === "spend") {
   B.openSpend();
   return;
  }
  if (r.action === "run" && running?.openRun(r)) return;
  const {body: body} = dialog(r.title);
  body.append(el("p", "fn-muted", friendly(r.detail)));
  const d = r.detailData || {};
  if (r.action === "run") {
   const grid = el("dl", "fn-detail-grid");
   for (const [k, label, u] of [ [ "distance_km", "Distance", "km" ], [ "avg_pace", "Average pace", "/km" ], [ "avg_hr", "Heart rate", "bpm" ], [ "duration_s", "Duration", "seconds" ], [ "elev_gain_m", "Elevation gain", "m" ], [ "avg_power_w", "Power", "W" ] ]) if (d[k] != null) grid.append(el("dt", "", label), el("dd", "", k === "duration_s" ? hms(d[k]) : fmt(d[k]) + " " + u));
   body.append(grid);
   if (d.laps?.length) body.append(chart({
    label: "Pace by split",
    unit: "s/km",
    data: d.laps.map(x => ({
     label: "km " + x.lap_index,
     value: x.pace_s
    }))
   }, "line"));
  } else {
   const grid = el("dl", "fn-detail-grid"), HIDE = new Set([ "id", "key", "label", "name", "title", "text", "url", "labeled", "command", "result", "origCcy" ]);
   for (const [k, v] of Object.entries(d)) {
    if (v == null || typeof v === "object" || HIDE.has(k)) continue;
    const shown = humanVal(k, v);
    if (shown == null || shown === "") continue;
    grid.append(el("dt", "", humanKey(k)), el("dd", "", shown));
   }
   if (grid.children.length) body.append(grid);
   if (typeof d.result === "string" && d.result.trim()) body.append(el("pre", "fn-pre", d.result.trim()));
  }
  if (r.action === "reminder" || r.action === "todo") body.append(btn("Mark done", async () => {
   await api("/api/" + (r.action === "todo" ? "todos" : "reminders") + "/" + encodeURIComponent(r.id), {
    method: "DELETE"
   });
   body.replaceChildren(el("p", "", "Done."));
   you(true);
  }, "primary"));
  body.append(btn("Discuss with Khalfan", () => {
   body.closest("dialog").close();
   handoff("Discuss this " + s.title + ": " + JSON.stringify({
    title: r.title,
    detail: r.detail,
    id: r.id
   }));
  }, "quiet"));
 }
 async function archive() {
  if (document.body.dataset.screen !== "archive") return;
  const seq = ++youSeq, box = $("scr-archive");
  box.replaceChildren(el("p", "fn-muted fn-archive-intro", "Archived topics keep syncing quietly. Restore one any time, or open it once without restoring."));
  try {
   const force = forceYouNext;
   forceYouNext = false;
   const value = await reads.read("/api/you", {
    ttl: 6e4,
    force: force
   });
   if (seq !== youSeq || !active("archive")) return;
   model = value;
   const archived = model.topics.filter(t => model.meta[t.id]?.archived);
   const sec = el("section", "fn-section");
   sec.append(el("h2", "", "Topics"));
   if (!archived.length) sec.append(el("p", "fn-empty", "Nothing archived. Topics you stop opening move here on their own."));
   for (const t of archived) {
    const row = el("div", "fn-row fn-archived"), col = el("div", "fn-row-body");
    col.append(el("div", "fn-row-title", t.name), el("div", "fn-row-detail", model.meta[t.id].reason || "Archived"));
    row.append(col, btn("Open", () => {
     topicId = t.id;
     B.switchTab("you");
    }, "quiet"), btn("Restore", async () => {
     await post("/api/you/" + t.id + "/archive", {
      archived: false
     });
     archive();
    }, "quiet"));
    sec.append(row);
   }
   box.append(sec);
   const chats = el("section", "fn-section");
   chats.append(el("h2", "", "Conversations"));
   const r1 = el("button", "fn-row fn-link");
   r1.type = "button";
   const c1 = el("div", "fn-row-body");
   c1.append(el("div", "fn-row-title", "Earlier Khalfan chats"), el("div", "fn-row-detail", "Older assistant conversations, read-only"));
   r1.append(c1);
   r1.onclick = () => B.openArchive();
   chats.append(r1);
   box.append(chats);
  } catch (e) {
   err(box, e);
  }
 }
 async function builder() {
  const box = $("scr-builder");
  box.replaceChildren();
  const top = el("div", "fn-chat-top");
  top.append(btn("Back", () => B.switchTab("you"), "quiet"), el("h2", "", "Add a topic"));
  const intro = el("div", "fn-intro");
  intro.append(el("h3", "", "What should Khalfan keep an eye on?"), el("p", "fn-muted", "Say it in your own words. The topic builder makes the topic from the sources that are already connected."));
  box.append(top, intro);
  const messages = el("div", "fn-builder"), form = el("form", "fn-builder-input"), input = el("textarea", "fn-input");
  input.placeholder = "For example, show my running and recovery together";
  input.setAttribute("aria-label", "Message the topic builder");
  input.value = localStorage.getItem("fn-builder-draft") || "";
  input.oninput = () => localStorage.setItem("fn-builder-draft", input.value);
  const status = el("p", "fn-status");
  const send = btn("Build it", () => form.requestSubmit(), "primary");
  const mic = dictation(input, status);
  form.append(input, el("div", "fn-actions"));
  form.lastChild.append(mic, send);
  form.append(status);
  const examples = el("div", "fn-examples");
  for (const ex of [ "Show my running and recovery together", "Mornings: weather, first meeting and unread work email", "Watch my shares and their dividends" ]) {
   const b = el("button", "fn-example", ex);
   b.type = "button";
   b.onclick = () => {
    input.value = ex;
    input.dispatchEvent(new Event("input"));
    input.focus();
   };
   examples.append(b);
  }
  messages.append(examples);
  box.append(messages, form);
  try {
   const history = await api("/api/you/builder/history");
   if (history.length) examples.remove();
   for (const m of history) messages.append(el("div", "fn-help-message " + m.role, m.text));
  } catch {}
  form.onsubmit = async e => {
   e.preventDefault();
   const text = input.value.trim();
   if (!text) return;
   send.disabled = true;
   status.textContent = "Building the topic…";
   examples.remove();
   messages.append(el("div", "fn-help-message user", text));
   input.value = "";
   localStorage.removeItem("fn-builder-draft");
   try {
    const result = await post("/api/you/builder/chat", {
     text: text
    });
    messages.append(el("div", "fn-help-message", result.message));
    if (result.topics.length) {
     const t = result.topics[0];
     messages.append(btn("Open " + t.name, () => {
      topicId = t.id;
      model = null;
      localStorage.removeItem("fn-you-cache");
      localStorage.removeItem("fn-you-cache-at");
      reads.invalidate(key => key === "/api/you");
      B.switchTab("you");
     }, "primary"));
    }
    status.textContent = "";
   } catch (e) {
    status.textContent = e.message;
    input.value = text;
   } finally {
    send.disabled = false;
   }
  };
 }
 function dictation(input, status) {
  let recorder = null, stream = null;
  const n = btn("Speak", async () => {
   if (recorder?.state === "recording") {
    recorder.stop();
    return;
   }
   try {
    stream = await navigator.mediaDevices.getUserMedia({
     audio: true
    });
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => {
     if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = async () => {
     stream.getTracks().forEach(t => t.stop());
     n.disabled = true;
     n.textContent = "Transcribing…";
     try {
      const fd = new FormData;
      fd.append("file", new Blob(chunks, {
       type: recorder.mimeType
      }), "topic.webm");
      fd.append("kind", "audio");
      const result = await api("/api/upload", {
       method: "POST",
       body: fd
      });
      input.value += (input.value ? " " : "") + (result.transcript || "");
      input.dispatchEvent(new Event("input"));
      status.textContent = result.transcript ? "Review your words, then tap Build it." : "No speech detected.";
     } catch (e) {
      status.textContent = e.message;
     } finally {
      n.disabled = false;
      n.textContent = "Speak";
     }
    };
    recorder.start();
    n.textContent = "Stop recording";
    status.textContent = "Listening. Tap Stop when finished.";
    setTimeout(() => {
     if (recorder?.state === "recording") recorder.stop();
    }, 12e4);
   } catch {
    status.textContent = "Microphone unavailable. You can use your keyboard microphone.";
    input.focus();
   }
  });
  document.addEventListener("visibilitychange", () => {
   if (document.hidden && recorder?.state === "recording") recorder.stop();
  });
  const observer = new MutationObserver(() => {
   if (!n.isConnected) {
    if (recorder?.state === "recording") recorder.stop();
    observer.disconnect();
   }
  });
  observer.observe(document.body, {
   childList: true,
   subtree: true
  });
  return n;
 }
 const VIEWS = [ [ "needs", "Needs you" ], [ "all", "All" ], [ "unread", "Unread" ], [ "follow", "Follow up" ] ];
 const GLYPH = {
  whatsapp: '<path d="M4 20l1.5-4A8 8 0 1 1 9 19.5Z"/>',
  work: SYMBOLS.mail,
  gmail: SYMBOLS.mail,
  teams: SYMBOLS.people
 };
 const MEDIA = {
  "[ptt]": [ "mic", "Voice note" ],
  "[audio]": [ "mic", "Audio" ],
  "[sticker]": [ "image", "Sticker" ],
  "[image]": [ "image", "Photo" ],
  "[video]": [ "video", "Video" ],
  "[gif]": [ "video", "GIF" ],
  "[document]": [ "file", "Document" ],
  "[vcard]": [ "people", "Contact" ],
  "[multi_vcard]": [ "people", "Contacts" ],
  "[location]": [ "pin", "Location" ],
  "[call_log]": [ "phone", "Call" ],
  "[poll_creation]": [ "check", "Poll" ],
  "[album]": [ "image", "Album" ],
  "[ptv]": [ "video", "Video note" ],
  "[revoked]": [ "close", "This message was deleted" ]
 };
 let needs = null, needsLater = 0, needsRefresh = null;
 function tasksChanged(updated = []) {
  reads.invalidate(k => k.startsWith("/api/action-items"));
  const fresh = new Map(updated.filter(t => t?.id).map(({undoToken: undoToken, ...t}) => [ t.id, t ]));
  if (needs && fresh.size) needs = needs.map(g => ({
   ...g,
   reasons: g.reasons.filter(r => !fresh.has(r.id) || fresh.get(r.id).displayStatus === "open")
  })).filter(g => g.reasons.length);
  const source = model?.sources?.["tasks.actions"];
  if (fresh.size && Array.isArray(source?.data)) source.data = source.data.map(t => fresh.get(t.id) || t);
  if (active("inbox")) needsRefresh?.();
 }
 const tomorrowMorning = () => Date.parse(new Intl.DateTimeFormat("en-CA", {
  timeZone: window.KK_CONFIG.timeZone
 }).format(new Date) + "T09:00:00" + window.KK_CONFIG.offsetStr()) + DAY;
 function openTasks(view) {
  widgets.showView(view);
  sectionScroll.tasks = 0;
  openTopic("tasks");
 }
 const cleanName = t => {
  const n = String(t.name || "").replace(/<.*>/, "").replaceAll('"', "").trim();
  return n || t.name || "Unknown";
 };
 const initialsFor = name => {
  const w = String(name).replace(/^[^\p{L}\p{N}]+/u, "").split(/\s+/).filter(Boolean), a = Array.from(w[0] || "?")[0] || "?", b = w.length > 1 && /^[A-Za-z]/.test(w[0]) ? Array.from(w[w.length - 1])[0] || "" : "";
  return (a + b).toUpperCase();
 };
 const groupish = t => !!t.isGroup || t.account === "teams" && !!t.chatType && !/^one/i.test(t.chatType);
 const isUnread = t => !!t.unread && !(flags[t.id]?.readAt >= t.timestamp);
 const timeLabel = ts => {
  if (!ts) return "";
  const d = new Date(+ts);
  if (isNaN(d)) return "";
  const n = Math.round((dayStart(d) - dayStart(Date.now())) / DAY);
  if (n === 0) return clock(d);
  if (n === -1) return "Yesterday";
  if (n > -7) return d.toLocaleDateString("en-GB", {
   weekday: "short"
  });
  return d.toLocaleDateString("en-GB", {
   day: "numeric",
   month: "short"
  });
 };
 const plain = s => String(s || "").replace(/```[\s\S]*?```/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`#>|]+/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
 const previewOf = s => {
  const lines = String(s || "").split("\n").map(plain).filter(Boolean);
  if (!lines.length) return "";
  return lines.length > 1 && lines[0].length < 60 && !/[.!?:]$/.test(lines[0]) ? lines[0] + ": " + lines[1] : lines[0];
 };
 const WA_PHOTO_ID = /^[0-9-]{3,40}@(?:c\.us|lid|g\.us)$/, photoState = new Map;
 const photoUrl = (id, v) => "/api/comms/avatar?account=whatsapp&id=" + encodeURIComponent(id) + (v ? "&v=" + encodeURIComponent(v) : "");
 function addPhoto(box, url, eager) {
  const seen = photoState.get(url);
  if (typeof seen === "number" && Date.now() - seen < 6e5) return;
  const img = el("img", "m3-photo");
  img.alt = "";
  img.decoding = "async";
  img.draggable = false;
  if (seen === "ok") box.classList.add("has-photo"); else img.loading = eager ? "eager" : "lazy";
  img.onload = () => {
   photoState.set(url, "ok");
   box.classList.add("has-photo");
  };
  img.onerror = () => {
   photoState.set(url, Date.now());
   box.classList.remove("has-photo");
   img.remove();
  };
  img.src = url;
  box.insertBefore(img, box.querySelector(":scope>.m3-src"));
 }
 function avatarFor(t, name, eager = false) {
  const a = el("span", "m3-avatar" + (groupish(t) ? " is-group" : ""));
  a.setAttribute("aria-hidden", "true");
  if (groupish(t)) a.append(symbol("people")); else a.append(el("span", "m3-initials", initialsFor(name)));
  const src = el("span", "m3-src src-" + t.account);
  src.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + (GLYPH[t.account] || "") + "</svg>";
  a.append(src);
  if (t.account === "whatsapp" && t.avatar !== "" && WA_PHOTO_ID.test(String(t.id || ""))) addPhoto(a, photoUrl(t.id, t.avatar), eager);
  return a;
 }
 function askKhalfan(text) {
  B.switchTab("chat");
  setTimeout(() => {
   if (typeof window.sendMessage === "function") window.sendMessage(text); else handoff(text);
  }, 80);
 }
 const QUICK = [ [ "whatsapp", "WhatsApp" ], [ "teams", "Teams" ], [ "gmail", "Gmail" ], [ "work", "Outlook" ] ];
 let quickCounts = {};
 function quickRow() {
  const row = el("div", "m3-quick");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Khalfan and accounts");
  const item = (cls, label, fn) => {
   const b = el("button", "m3-quick-item " + cls), ic = el("span", "m3-quick-icon");
   b.type = "button";
   b.onclick = fn;
   b.append(ic, el("span", "m3-quick-label", label));
   row.append(b);
   return [ b, ic ];
  };
  const [, kic] = item("khalfan", "Khalfan", () => B.switchTab("chat"));
  kic.classList.add("m3-cookie");
  kic.append(Object.assign(el("img"), {
   src: "/icons/icon.svg",
   alt: ""
  }));
  const [, tic] = item("talk", "Talk", () => {
   B.switchTab("chat");
   setTimeout(() => $("liveLaunch")?.click(), 80);
  });
  tic.append(symbol("wave"));
  for (const [a, label] of QUICK) {
   const on = account === a, [b, ic] = item("acct" + (on ? " on" : ""), label, () => {
    inboxScroll[account] = listScroller().scrollTop;
    account = on ? "all" : a;
    inbox();
   });
   b.dataset.account = a;
   b.setAttribute("aria-pressed", String(on));
   b.setAttribute("aria-label", on ? "Showing " + label + " only. Show all accounts" : "Show " + label + " only");
   ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (GLYPH[a] || "") + "</svg>";
   const n = el("span", "m3-quick-count");
   n.hidden = true;
   b.append(n);
  }
  paintQuick(row);
  return row;
 }
 function paintQuick(root = $("scr-inbox")?.querySelector(".m3-quick")) {
  if (!root) return;
  for (const b of root.querySelectorAll(".m3-quick-item[data-account]")) {
   const n = quickCounts[b.dataset.account] || 0, c = b.querySelector(".m3-quick-count");
   c.hidden = !n || b.classList.contains("on");
   c.textContent = n > 99 ? "99+" : String(n);
  }
 }
 function paintArchive(list) {
  const b = $("scr-inbox")?.querySelector(".m3-archive-btn");
  if (!b) return;
  b.classList.toggle("on", filter === "archived");
  b.setAttribute("aria-pressed", String(filter === "archived"));
  const n = list.filter(isUnread).length;
  let c = b.querySelector(".m3-archive-count");
  if (!n) {
   c?.remove();
   return;
  }
  if (!c) {
   c = el("span", "m3-archive-count");
   b.append(c);
  }
  c.textContent = n > 99 ? "99+" : String(n);
 }
 const prefetchQueue = [], prefetchFailed = new Set;
 let prefetching = 0;
 const threadUrl = t => "/api/comms/message?account=" + t.account + "&id=" + encodeURIComponent(t.id);
 function prefetchThread(t) {
  if (!t?.id || !t.account) return;
  const u = threadUrl(t);
  if (reads.peek(u) || prefetchFailed.has(u) || prefetchQueue.includes(u)) return;
  prefetchQueue.push(u);
  pumpPrefetch();
 }
 function pumpPrefetch() {
  while (prefetching < 2 && prefetchQueue.length) {
   const u = prefetchQueue.shift();
   if (reads.peek(u)) continue;
   prefetching++;
   reads.read(u, {
    ttl: 6e4
   }).catch(() => prefetchFailed.add(u)).finally(() => {
    prefetching--;
    setTimeout(pumpPrefetch, 150);
   });
  }
 }
 function prefetchVisible(rows) {
  const idle = window.requestIdleCallback || (f => setTimeout(f, 400));
  idle(() => {
   if (document.hidden || !active("inbox")) return;
   for (const t of rows.slice(0, 10)) prefetchThread(t);
  }, {
   timeout: 1500
  });
 }
 function khalfanCard() {
  const card = el("section", "m3-khalfan");
  card.setAttribute("aria-label", "Khalfan");
  const open = el("button", "m3-khalfan-open");
  open.type = "button";
  open.onclick = () => B.switchTab("chat");
  const pic = el("span", "m3-cookie m3-khalfan-avatar");
  pic.append(Object.assign(el("img"), {
   src: "/icons/icon.svg",
   alt: ""
  }));
  const copy = el("span", "m3-khalfan-copy"), head = el("span", "m3-khalfan-head"), time = el("time", "m3-khalfan-time", ""), preview = el("span", "m3-khalfan-preview", "Your private assistant");
  head.append(el("span", "m3-khalfan-name", "Khalfan"), time);
  copy.append(head, preview);
  open.append(pic, copy);
  const actions = el("div", "m3-khalfan-actions");
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", "Khalfan shortcuts");
  const talk = btn("Talk", () => {
   B.switchTab("chat");
   setTimeout(() => $("liveLaunch")?.click(), 80);
  }, "m3-btn m3-on-container");
  talk.prepend(symbol("wave"));
  actions.append(btn("Catch me up", () => askKhalfan("Catch me up on what needs me today"), "m3-btn m3-filled"), talk);
  card.append(open, actions);
  reads.read("/api/conversations/main?limit=4", {
   ttl: 6e4
  }).then(c => {
   const m = [ ...c?.messages || [] ].reverse().find(x => x.role === "assistant");
   if (!m || !card.isConnected) return;
   const text = previewOf(m.text);
   if (text) preview.textContent = text;
   time.textContent = timeLabel(m.ts);
  }).catch(() => {});
  return card;
 }
 function accountMenu() {
  const {d: d, body: body} = dialog("Show conversations from"), menu = el("div", "fn-menu m3-menu");
  for (const [k, l] of [ [ "all", "All accounts" ], [ "whatsapp", "WhatsApp" ], [ "work", "Work email" ], [ "gmail", "Gmail" ], [ "teams", "Teams" ] ]) {
   const n = el("button", "fn-menu-item" + (account === k ? " current" : ""));
   n.type = "button";
   n.append(el("span", "", l));
   if (account === k) {
    n.setAttribute("aria-current", "true");
    n.append(symbol("check"));
   }
   n.onclick = () => {
    d.close();
    if (account === k) return;
    inboxScroll[account] = listScroller().scrollTop;
    account = k;
    inbox();
    listScroller().scrollTop = inboxScroll[k] || 0;
   };
   menu.append(n);
  }
  body.append(menu);
 }
 function fab() {
  const f = el("button", "m3-fab");
  f.type = "button";
  f.setAttribute("aria-label", "New chat");
  f.setAttribute("aria-haspopup", "menu");
  f.append(symbol("compose"), el("span", "m3-fab-label", "New chat"));
  f.onclick = () => fabMenu(f);
  return f;
 }
 function fabMenu(anchor) {
  const wrap = el("div", "m3-fab-menu"), scrim = el("button", "m3-scrim"), list = el("div", "m3-fab-items"), x = el("button", "m3-fab m3-fab-close");
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-label", "Start something new");
  scrim.type = "button";
  scrim.setAttribute("aria-label", "Close");
  scrim.tabIndex = -1;
  list.setAttribute("role", "menu");
  x.type = "button";
  x.setAttribute("aria-label", "Close");
  x.append(symbol("close"));
  const onKey = e => {
   if (e.key === "Escape") {
    e.preventDefault();
    close();
   }
  };
  function close() {
   if (!wrap.isConnected) return;
   document.removeEventListener("keydown", onKey, true);
   wrap.classList.add("closing");
   setTimeout(() => wrap.remove(), 150);
   anchor?.focus({
    preventScroll: true
   });
  }
  for (const [label, icon, cls, fn] of [ [ "Ask Khalfan", "spark", "m3-tertiary", () => {
   B.switchTab("chat");
   setTimeout(() => $("text")?.focus(), 80);
  } ], [ "Email", "mail", "", newEmail ], [ "Teams chat", "people", "", newTeamsChat ] ]) {
   const b = el("button", "m3-fab-item " + cls);
   b.type = "button";
   b.setAttribute("role", "menuitem");
   b.append(symbol(icon), el("span", "", label));
   b.onclick = () => {
    close();
    fn();
   };
   list.append(b);
  }
  x.onclick = close;
  scrim.onclick = close;
  wrap.append(scrim, list, x);
  document.body.append(wrap);
  document.addEventListener("keydown", onKey, true);
  list.querySelector("button")?.focus({
   preventScroll: true
  });
 }
 async function inbox() {
  if (document.body.dataset.screen === "inbox") {
   document.body.classList.remove("fn-dock-hidden");
   clearTimeout(externalPoll);
  }
  clearTimeout(inboxPoll);
  listOn = true;
  const seq = ++listSeq, box = $("scr-inbox");
  box.replaceChildren();
  rowLimit = 80;
  const bar = el("div", "m3-searchbar"), q = el("input", "m3-search-input");
  bar.setAttribute("role", "search");
  q.placeholder = "Search chats and mail";
  q.setAttribute("aria-label", "Search conversations");
  q.type = "search";
  q.enterKeyHint = "search";
  q.value = search;
  const top = el("div", "m3-search-top"), searchMode = () => {
   const on = !!search.trim();
   box.classList.toggle("m3-search-mode", on);
   document.body.classList.toggle("fn-dock-hidden", on);
  };
  const closeSearch = iconBtn("Close search", "back", () => {
   q.value = "";
   search = "";
   searchSource = "all";
   searchMode();
   renderThreads(list);
   q.blur();
  }, "quiet m3-search-back"), clearSearch = iconBtn("Clear search", "close", () => {
   q.value = "";
   search = "";
   searchMode();
   renderThreads(list);
   q.focus();
  }, "quiet m3-search-clear");
  const archiveBtn = iconBtn("Archived chats", "archive", () => {
   filter = filter === "archived" ? "all" : "archived";
   rowLimit = 80;
   syncSegs();
   renderThreads(list);
   listScroller().scrollTop = 0;
  }, "quiet m3-archive-btn");
  bar.append(symbol("search"), q, clearSearch, archiveBtn, iconBtn(account === "all" ? "Filter by account" : "Showing " + accountName(account) + ". Change account", "sliders", accountMenu, "quiet m3-filter-btn" + (account === "all" ? "" : " on")));
  top.append(closeSearch, bar);
  box.append(top);
  box.append(quickRow());
  const views = el("div", "m3-group");
  views.setAttribute("role", "group");
  views.setAttribute("aria-label", "Conversation views");
  const list = el("div", "fn-conversations m3-tiles"), notice = el("div", "fn-inbox-notices"), sync = el("div", "m3-sync");
  for (const [k, label] of VIEWS) {
   const b = el("button", "m3-seg" + (filter === k ? " active" : ""));
   b.type = "button";
   b.dataset.filter = k;
   b.append(el("span", "", label));
   b.setAttribute("aria-pressed", String(filter === k));
   b.onclick = () => {
    if (filter === k) return;
    filter = k;
    rowLimit = 80;
    views.querySelectorAll(".m3-seg").forEach(x => {
     x.classList.toggle("active", x === b);
     x.setAttribute("aria-pressed", String(x === b));
    });
    renderThreads(list);
   };
   views.append(b);
  }
  box.append(views, sync, list, notice, fab());
  let searchTimer;
  q.oninput = () => {
   search = q.value;
   rowLimit = 80;
   searchMode();
   clearTimeout(searchTimer);
   searchTimer = setTimeout(() => {
    if (seq === listSeq) renderThreads(list);
   }, 80);
  };
  searchMode();
  const accounts = account === "all" ? [ "whatsapp", "work", "gmail", "teams" ] : [ account ], pending = new Set, errors = new Map;
  let loading = null, queuedRefresh = null, checkedCapabilities = false, firstReload = true;
  const valid = () => seq === listSeq && active("inbox");
  const listUrl = a => "/api/comms/threads?account=" + a;
  const needsUrl = "/api/action-items/needs";
  function status() {
   if (!valid()) return;
   sync.replaceChildren();
   if (!errors.size) return;
   const card = el("div", "m3-alert");
   card.setAttribute("role", "status");
   const icon = symbol("info");
   icon.classList.add("m3-alert-icon");
   card.append(icon, el("span", "m3-alert-text", [ ...errors ].map(([a, e]) => accountName(a) + ": " + e).join(" · ")), btn("Retry", () => reload(true), "m3-btn m3-tonal"));
   sync.append(card);
  }
  function display() {
   if (!valid()) return;
   const byId = new Map;
   for (const a of accounts) {
    const p = inboxPages.get(a);
    for (const r of p ? [ p.first, ...p.older ] : []) for (const t of r.threads) byId.set(t.account + ":" + t.id, t);
   }
   threads = [ ...byId.values() ];
   renderThreads(list);
   notice.replaceChildren();
   for (const a of accounts) {
    const p = inboxPages.get(a);
    if (!p) continue;
    const last = p.older[p.older.length - 1] || p.first;
    if (!last.hasMore) continue;
    const older = btn("Load older " + accountName(a) + (isChat(a) ? " chats" : " mail"), async () => {
     older.disabled = true;
     if (pending.has(a) || p.first._cache?.stale) {
      B.showSnack("Refresh this inbox before loading older messages.");
      older.disabled = false;
      return;
     }
     const version = p.version, offset = p.first.threads.length + p.older.reduce((n, r) => n + r.threads.length, 0);
     try {
      const r = await reads.read(listUrl(a) + "&offset=" + offset + (last.nextCursor ? "&cursor=" + encodeURIComponent(last.nextCursor) : ""), {
       force: true
      });
      const current = inboxPages.get(a);
      if (!valid() || current?.version !== version) return;
      current.older.push(r);
      display();
     } catch (e) {
      if (valid()) B.showSnack(e.message);
     } finally {
      older.disabled = false;
     }
    }, "quiet");
    notice.append(older);
   }
  }
  function accept(a, r) {
   if (!valid()) return;
   const previous = inboxPages.get(a), signature = JSON.stringify(r.threads.map(t => t.id));
   const same = previous?.signature === signature;
   inboxPages.set(a, {
    first: r,
    older: same ? previous.older : [],
    signature: signature,
    version: same ? previous.version : (previous?.version || 0) + 1
   });
   display();
  }
  const acceptNeeds = v => {
   if (!valid()) return;
   needs = Array.isArray(v?.conversations) ? v.conversations : [];
   needsLater = Number(v?.later) || 0;
   renderThreads(list);
  };
  const savedNeeds = reads.peek(needsUrl);
  if (savedNeeds) {
   needs = Array.isArray(savedNeeds.conversations) ? savedNeeds.conversations : needs;
   needsLater = Number(savedNeeds.later) || 0;
  }
  let needsTimer = 0;
  needsRefresh = () => {
   if (!valid()) return;
   renderThreads(list);
   clearTimeout(needsTimer);
   needsTimer = setTimeout(() => {
    if (valid()) reads.read(needsUrl, {
     force: true,
     onValue: acceptNeeds
    }).catch(() => {});
   }, 1200);
  };
  for (const a of accounts) {
   const saved = reads.peek(listUrl(a));
   if (saved) accept(a, saved); else inboxPages.delete(a);
  }
  display();
  if (!threads.length && filter !== "needs") {
   list.replaceChildren(el("p", "fn-loading", "Loading conversations"));
   list._signature = null;
  }
  async function reload(force = false) {
   if (!valid()) return;
   if (loading) {
    if (!force) return loading;
    return queuedRefresh || (queuedRefresh = loading.then(() => {
     queuedRefresh = null;
     return reload(true);
    }));
   }
   clearTimeout(inboxPoll);
   firstReload = false;
   const fv = flagsVersion;
   api("/api/comms/flags").then(v => {
    if (valid() && fv === flagsVersion) {
     for (const [id, local] of Object.entries(flags)) {
      v[id] = {
       ...local,
       ...v[id],
       readAt: Math.max(local.readAt || 0, v[id]?.readAt || 0)
      };
     }
     flags = v;
     display();
    }
   }).catch(() => {});
   reads.read(needsUrl, {
    ttl: 15e3,
    force: force,
    onValue: acceptNeeds
   }).catch(() => {
    if (valid() && needs === null) {
     needs = [];
     renderThreads(list);
    }
   });
   if (force || !checkedCapabilities) {
    checkedCapabilities = true;
    reads.read("/api/comms/accounts", {
     ttl: 3e5,
     force: force
    }).catch(() => {});
   }
   loading = Promise.allSettled(accounts.map(async a => {
    pending.add(a);
    errors.delete(a);
    status();
    try {
     await reads.read(listUrl(a), {
      force: force,
      onValue: r => accept(a, r)
     });
    } catch (e) {
     if (valid()) errors.set(a, (inboxPages.has(a) ? "Showing saved conversations. " : "") + e.message);
    } finally {
     pending.delete(a);
     status();
    }
   })).finally(() => {
    loading = null;
    if (valid() && !B.metricsPaused?.()) inboxPoll = setTimeout(() => reload(), 3e4);
   });
   return loading;
  }
  inboxRefresh = reload;
  inboxLive = accounts.includes("whatsapp") ? () => valid() ? reads.read(listUrl("whatsapp"), {
   force: true,
   onValue: r => accept("whatsapp", r)
  }).catch(() => {}) : null : null;
  syncLive();
  await reload();
 }
 const SUBVIEWS = {
  archived: "Archived chats",
  quiet: "Quiet chats"
 };
 let khalfanChats = null;
 const threadKey = t => t.account + ":" + t.id;
 const byRecent = (a, b) => !!b.pinned - !!a.pinned || b.timestamp - a.timestamp;
 function syncSegs() {
  $("scr-inbox").querySelectorAll(".m3-seg").forEach(x => {
   const on = x.dataset.filter === filter;
   x.classList.toggle("active", on);
   x.setAttribute("aria-pressed", String(on));
  });
 }
 function markTiles(box) {
  const tiles = [ ...box.children ].filter(x => x.matches(".fn-conversation,.m3-swipe,.m3-bundle"));
  tiles.forEach(x => x.classList.remove("first", "last"));
  tiles[0]?.classList.add("first");
  tiles[tiles.length - 1]?.classList.add("last");
 }
 function convRow(t) {
  const name = cleanName(t), unread = isUnread(t), row = el("button", "fn-row fn-conversation" + (unread ? " is-unread" : "") + (t.muted ? " is-muted" : ""));
  row.type = "button";
  row.dataset.account = t.account;
  row.dataset.key = threadKey(t);
  row.append(avatarFor(t, name));
  const col = el("div", "fn-row-body"), heading = el("div", "fn-conversation-heading"), title = el("div", "fn-row-title", name);
  title.dir = "auto";
  heading.append(title);
  if (t.muted) {
   const s = symbol("mute");
   s.classList.add("m3-flag", "m3-muted-icon");
   s.removeAttribute("aria-hidden");
   s.setAttribute("role", "img");
   s.setAttribute("aria-label", "Muted");
   heading.append(s);
  }
  if (flags[t.id]?.follow) {
   const f = symbol("flag");
   f.classList.add("m3-flag");
   f.removeAttribute("aria-hidden");
   f.setAttribute("role", "img");
   f.setAttribute("aria-label", "Follow up");
   heading.append(f);
  }
  if (t.pinned) {
   const p = symbol("pin");
   p.classList.add("m3-flag", "m3-pin");
   p.removeAttribute("aria-hidden");
   p.setAttribute("role", "img");
   p.setAttribute("aria-label", "Pinned");
   heading.append(p);
  }
  heading.append(el("time", "fn-thread-time", timeLabel(t.timestamp)));
  col.append(heading);
  const line = el("div", "m3-line");
  if (t.reasons?.length) {
   const i = symbol("spark");
   i.classList.add("m3-ai");
   const r = t.reasons.map(x => typeof x === "string" ? x : x.title).filter(Boolean);
   line.append(i, el("span", "fn-row-detail m3-reason", r[0] + (r.length > 1 ? " · +" + (r.length - 1) + " more" : "")));
  } else {
   const media = MEDIA[t.preview];
   if (media) {
    const i = symbol(media[0]);
    i.classList.add("m3-media");
    line.append(i);
   }
   const text = el("span", "fn-row-detail");
   text.dir = "auto";
   if (t.subject) {
    text.append(el("b", "", t.subject));
    if (t.preview && !media) text.append(" · " + t.preview);
   } else text.textContent = media ? media[1] : t.preview && t.preview !== "[message]" ? t.preview : isChat(t.account) ? "Open conversation" : "Open email";
   line.append(text);
  }
  if (unread && t.mention) {
   const at = el("span", "m3-at", "@");
   at.setAttribute("role", "img");
   at.setAttribute("aria-label", "You were mentioned");
   line.append(at);
  }
  if (unread) line.append(el("span", "fn-unread" + (t.muted ? " muted" : ""), typeof t.unread === "number" ? t.unread > 99 ? "99+" : String(t.unread) : "1"));
  col.append(line);
  row.append(col);
  row.onclick = () => openThread(t);
  row.addEventListener("pointerdown", () => prefetchThread(t), {
   passive: true
  });
  return row;
 }
 function armRow(row, items, label) {
  let timer = 0, sx = 0, sy = 0;
  const cancel = () => {
   clearTimeout(timer);
   timer = 0;
  };
  const open = () => M3Kit.actions({
   anchor: row,
   label: label,
   groups: [ items.map(it => ({
    label: it.menu || it.label,
    icon: it.icon,
    tone: it.menuTone,
    run: it.run
   })) ]
  });
  row.addEventListener("pointerdown", e => {
   if (e.button !== 0) return;
   sx = e.clientX;
   sy = e.clientY;
   cancel();
   timer = setTimeout(() => {
    timer = 0;
    row.dataset.held = "1";
    navigator.vibrate?.(8);
    open();
   }, 480);
  });
  row.addEventListener("pointermove", e => {
   if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel();
  });
  for (const ev of [ "pointerup", "pointercancel", "pointerleave" ]) row.addEventListener(ev, cancel);
  row.addEventListener("click", e => {
   if (row.dataset.held) {
    delete row.dataset.held;
    e.preventDefault();
    e.stopImmediatePropagation();
   }
  }, true);
  row.addEventListener("contextmenu", e => {
   e.preventDefault();
   cancel();
   open();
  });
 }
 async function actOnNeeds(t, kind, list) {
  const ids = (t.reasons || []).map(r => r?.id).filter(Boolean);
  if (!ids.length) return;
  const before = needs;
  needs = (needs || []).filter(g => threadKey(g) !== threadKey(t));
  list._signature = null;
  renderThreads(list);
  const patch = body => id => api("/api/action-items/" + encodeURIComponent(id), {
   method: "PATCH",
   headers: {
    "Content-Type": "application/json"
   },
   body: JSON.stringify(body)
  });
  try {
   const done = await Promise.all(ids.map(patch(kind === "later" ? {
    snoozedUntil: tomorrowMorning()
   } : {
    status: kind
   })));
   tasksChanged(done);
   const tokens = done.map((r, i) => [ ids[i], r?.undoToken ]).filter(x => x[1]);
   B.showSnack(kind === "done" ? "Marked done" : kind === "later" ? "Snoozed until 9:00 tomorrow" : "Dismissed", tokens.length ? "Undo" : undefined, async () => {
    try {
     const back = await Promise.all(tokens.map(([id, undoToken]) => patch({
      undoToken: undoToken
     })(id)));
     needs = before;
     list._signature = null;
     tasksChanged(back);
    } catch (e) {
     B.showSnack(e.message);
    }
   }, 6e3);
  } catch (e) {
   needs = before;
   list._signature = null;
   renderThreads(list);
   B.showSnack(e.message);
  }
 }
 async function setFlag(t, patch, list) {
  flagsVersion++;
  flags[t.id] = {
   ...flags[t.id] || {},
   ...patch
  };
  list._signature = null;
  renderThreads(list);
  try {
   await post("/api/comms/flags", {
    id: t.id,
    flags: patch
   });
  } catch (e) {
   B.showSnack(e.message);
  }
 }
 function needsRow(t, list) {
  const items = [ {
   label: "Snooze",
   menu: "Snooze until tomorrow morning",
   icon: "clock",
   tone: "later",
   run: () => actOnNeeds(t, "later", list)
  }, {
   label: "Dismiss",
   menu: "Not needed",
   icon: "close",
   tone: "dismiss",
   run: () => actOnNeeds(t, "dismissed", list)
  }, {
   label: "Done",
   menu: "Mark done",
   icon: "check",
   tone: "done",
   menuTone: "primary",
   run: () => actOnNeeds(t, "done", list)
  } ];
  const row = convRow(t);
  armRow(row, items, "Task actions");
  return M3Kit.swipe(row, items);
 }
 function chatRow(t, list) {
  const following = !!flags[t.id]?.follow, items = [ {
   label: following ? "Unfollow" : "Follow up",
   icon: "flag",
   tone: "later",
   run: () => setFlag(t, {
    follow: !following
   }, list)
  } ];
  if (isUnread(t)) items.push({
   label: "Read",
   menu: "Mark as read",
   icon: "read",
   tone: "done",
   run: () => setFlag(t, {
    readAt: t.timestamp
   }, list)
  });
  const row = convRow(t);
  armRow(row, items, "Chat actions");
  return M3Kit.swipe(row, items);
 }
 function bundleRow(kind, items, list) {
  const row = el("button", "fn-row fn-conversation m3-bundle");
  row.type = "button";
  const stack = el("span", "m3-stack");
  stack.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i++) stack.append(el("span", "m3-stack-dot d" + i));
  const col = el("div", "fn-row-body"), head = el("div", "fn-conversation-heading");
  head.append(el("div", "fn-row-title", kind === "archived" ? "Archived" : "Quiet"));
  const unread = items.filter(isUnread).length;
  if (items.some(x => isUnread(x) && x.mention)) {
   const at = el("span", "m3-at", "@");
   at.setAttribute("role", "img");
   at.setAttribute("aria-label", "You were mentioned in a chat here");
   head.append(at);
  }
  if (unread && kind === "quiet") head.append(el("span", "fn-unread muted", String(unread)));
  col.append(head, el("div", "m3-line m3-bundle-line", kind === "archived" ? items.length + " chats you archived in WhatsApp" : items.length + " muted chats and groups"));
  row.append(stack, col, symbol("chevron"));
  row.onclick = () => {
   filter = kind;
   rowLimit = 80;
   syncSegs();
   renderThreads(list);
   listScroller().scrollTop = 0;
  };
  return row;
 }
 function highlight(node, q) {
  if (!node) return;
  const text = node.textContent, lc = text.toLowerCase(), needle = q.toLowerCase();
  let i = lc.indexOf(needle);
  if (i < 0) return;
  node.replaceChildren();
  let at = 0;
  while (i >= 0) {
   node.append(text.slice(at, i), el("mark", "m3-hit", text.slice(i, i + needle.length)));
   at = i + needle.length;
   i = lc.indexOf(needle, at);
  }
  node.append(text.slice(at));
 }
 function snippetAround(text, q) {
  const s = String(text || ""), i = s.toLowerCase().indexOf(q.toLowerCase());
  return i > 48 ? "…" + s.slice(i - 36).replace(/^\S*\s/, "") : s;
 }
 function renderSearch(list, q) {
  const lc = q.toLowerCase(), sig = JSON.stringify([ "search", q, searchSource, threads.length, khalfanChats?.length ]);
  if (list._signature === sig) return;
  list._signature = sig;
  list.replaceChildren();
  list.classList.add("m3-searching");
  const chips = el("div", "m3-search-chips");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Search in");
  for (const [k, label] of [ [ "all", "Everywhere" ], [ "whatsapp", "WhatsApp" ], [ "email", "Email" ], [ "teams", "Teams" ], [ "khalfan", "Khalfan" ] ]) {
   const on = searchSource === k, c = btn(label, () => {
    if (on) return;
    searchSource = k;
    list._signature = null;
    renderThreads(list);
   }, "m3-src-chip" + (on ? " on" : ""));
   c.setAttribute("aria-pressed", String(on));
   if (on) c.prepend(symbol("check"));
   chips.append(c);
  }
  list.append(chips);
  const question = /\?\s*$/.test(q) ? q : "What do my chats and mail say about “" + q + "”?";
  const ask = el("button", "m3-ask-card"), badge = el("span", "m3-sunny"), copy = el("span", "m3-ask-card-text"), qq = el("span", "m3-ask-card-q", question);
  ask.type = "button";
  badge.append(symbol("spark"));
  qq.dir = "auto";
  copy.append(el("span", "m3-ask-card-label", "Ask Khalfan"), qq);
  ask.append(badge, copy, symbol("chevron"));
  ask.onclick = () => askKhalfan(question);
  list.append(ask);
  const section = (title, items, render) => {
   if (!items.length) return;
   list.append(el("h3", "m3-search-h", title));
   const box = el("div", "m3-tiles fn-conversations");
   for (const it of items) box.append(render(it));
   markTiles(box);
   list.append(box);
  };
  const inSource = t => searchSource !== "khalfan" && (searchSource === "all" || (searchSource === "email" ? t.account === "gmail" || t.account === "work" : t.account === searchSource));
  const live = threads.filter(t => (account === "all" || t.account === account) && inSource(t)), people = live.filter(t => cleanName(t).toLowerCase().includes(lc)).sort(byRecent).slice(0, 6);
  const said = live.filter(t => !people.includes(t) && [ t.subject, t.preview ].join(" ").toLowerCase().includes(lc)).sort(byRecent).slice(0, 12);
  section("Chats", people, t => {
   const r = convRow(t);
   highlight(r.querySelector(".fn-row-title"), q);
   return r;
  });
  section("Messages", said, t => {
   const r = convRow(t);
   r.classList.add("m3-msg-hit");
   const d = r.querySelector(".m3-line .fn-row-detail");
   if (d) {
    d.textContent = snippetAround([ t.subject, t.preview ].filter(Boolean).join(" · "), q);
    highlight(d, q);
   }
   return r;
  });
  if (khalfanChats === null) {
   khalfanChats = [];
   api("/api/conversations").then(v => {
    khalfanChats = Array.isArray(v) ? v : [];
    if (search.trim() === q) {
     list._signature = null;
     renderThreads(list);
    }
   }).catch(() => {});
  }
  const kc = searchSource === "all" || searchSource === "khalfan" ? khalfanChats.filter(c => [ c.title, c.preview ].join(" ").toLowerCase().includes(lc)).slice(0, 5) : [];
  section("Khalfan chats", kc, c => {
   const r = el("button", "fn-row fn-conversation m3-msg-hit");
   r.type = "button";
   const pic = el("span", "m3-cookie m3-mini-khalfan");
   pic.append(Object.assign(el("img"), {
    src: "/icons/icon.svg",
    alt: ""
   }));
   const col = el("div", "fn-row-body"), h = el("div", "fn-conversation-heading"), tt = el("div", "fn-row-title", c.title || "Khalfan chat");
   tt.dir = "auto";
   h.append(tt, el("time", "fn-thread-time", timeLabel(c.updatedAt)));
   col.append(h);
   if (c.preview) {
    const line = el("div", "m3-line"), d = el("span", "fn-row-detail", snippetAround(c.preview, q));
    d.dir = "auto";
    line.append(d);
    col.append(line);
    highlight(d, q);
   }
   r.append(pic, col);
   highlight(tt, q);
   r.onclick = () => B.openArchive(true, "push", c.id);
   return r;
  });
  if (!people.length && !said.length && !kc.length) list.append(el("p", "fn-empty m3-empty", "No chats match. Ask Khalfan above to search deeper."));
 }
 function renderThreads(list) {
  const box = $("scr-inbox"), seg = k => box.querySelector(".m3-seg[data-filter=" + k + "]");
  const hidden = new Set(threads.filter(t => t.archived).map(threadKey)), live = threads.filter(t => !t.archived), archivedList = threads.filter(t => t.archived).sort(byRecent), quietList = live.filter(t => t.muted).sort(byRecent);
  if (account === "all") {
   quickCounts = {};
   for (const t of live) if (isUnread(t) && !t.muted) quickCounts[t.account] = (quickCounts[t.account] || 0) + 1;
  }
  paintQuick();
  paintArchive(archivedList);
  const unreadCount = live.filter(t => isUnread(t) && !t.muted).length, needRows = (needs || []).filter(g => (account === "all" || g.account === account) && !hidden.has(threadKey(g)));
  const nb = seg("needs");
  if (nb) {
   nb.replaceChildren(el("span", "", "Needs you"));
   if (needRows.length) nb.append(el("span", "m3-count", String(needRows.length)));
   nb.setAttribute("aria-label", "Needs you" + (needRows.length ? ", " + needRows.length : ""));
  }
  list.classList.remove("m3-searching");
  if (search.trim()) return renderSearch(list, search.trim());
  const rows = filter === "needs" ? needRows.map(g => {
   const t = threads.find(x => threadKey(x) === threadKey(g));
   return {
    ...g,
    ...t || {},
    name: t?.name || g.name,
    subject: t?.subject || g.subject,
    reasons: g.reasons,
    timestamp: Math.max(Number(g.timestamp) || 0, Number(t?.timestamp) || 0)
   };
  }) : filter === "archived" ? archivedList : filter === "quiet" ? quietList : live.filter(t => (filter !== "unread" || isUnread(t)) && (filter !== "follow" || flags[t.id]?.follow)).sort(byRecent);
  const visible = rows.slice(0, rowLimit), signature = JSON.stringify([ visible, visible.map(t => flags[t.id]), filter, rowLimit, needs === null, unreadCount, archivedList.length, quietList.length, filter === "needs" && needsLater ]);
  if (list._signature === signature) return;
  list._signature = signature;
  list.replaceChildren();
  if (SUBVIEWS[filter]) {
   const back = btn(SUBVIEWS[filter], () => {
    filter = "all";
    rowLimit = 80;
    syncSegs();
    renderThreads(list);
   }, "m3-subhead");
   back.prepend(symbol("back"));
   list.append(back);
  }
  if (filter === "needs" && needs === null) {
   list.append(el("p", "fn-loading", "Checking what needs you"));
   return;
  }
  if (!rows.length) list.append(el("p", "fn-empty m3-empty", filter === "needs" ? "Nothing needs you right now." : filter === "archived" ? "No archived chats." : "No conversations match this view."));
  for (const t of visible) list.append(filter === "needs" ? needsRow(t, list) : chatRow(t, list));
  markTiles(list);
  markOpen();
  prefetchVisible(visible);
  if (rows.length > rowLimit) list.append(btn("Show more conversations (" + (rows.length - rowLimit) + ")", () => {
   rowLimit += 80;
   renderThreads(list);
  }, "quiet fn-more-conversations"));
  if (filter === "needs") {
   const p = el("p", "m3-footnote", rows.length ? "This is your To do list from Tasks. Swipe a row to clear it. " : "");
   if (needsLater) p.append(btn(needsLater + " more queued in Tasks", () => openTasks("later"), "m3-link"), " ");
   if (unreadCount) p.append(btn(unreadCount + " more unread", () => seg("unread")?.click(), "m3-link"));
   if (p.childNodes.length) list.append(p);
  }
 }
 async function openThread(t) {
  selected = t;
  if ($("scr-external").classList.contains("on")) await external(); else B.switchTab("external");
  markOpen();
 }
 let pendingShare = null;
 async function shareTo(o) {
  await (document.querySelector(".m3-share")?._close?.());
  const editorClose = document.querySelector('.wa-editor .wa-ed-icon[aria-label="Close"]');
  if (editorClose) {
   editorClose.click();
   await new Promise(r => {
    addEventListener("popstate", () => r(), {
     once: true
    });
    setTimeout(r, 600);
   });
  }
  const items = Array.isArray(o.files) ? o.files : [], text = String(o.text || "");
  const page = el("section", "m3-fwd m3-share"), bar = el("div", "m3-fwd-bar"), head = el("div", "m3-fwd-head"), title = el("h2", "", "Send to"), what = el("span", "m3-fwd-count"), q = el("input", "m3-fwd-q"), strip = el("div", "m3-share-what"), list = el("div", "m3-fwd-list");
  page.setAttribute("role", "dialog");
  page.setAttribute("aria-modal", "true");
  page.setAttribute("aria-labelledby", "m3-share-title");
  title.id = "m3-share-title";
  const count = (n, one, many) => n + " " + (n === 1 ? one : many), kinds = {
   image: 0,
   video: 0,
   other: 0
  };
  for (const f of items) {
   const t = String(f.type || "");
   if (t.startsWith("image/")) kinds.image++; else if (t.startsWith("video/")) kinds.video++; else kinds.other++;
  }
  what.textContent = [ kinds.image && count(kinds.image, "photo", "photos"), kinds.video && count(kinds.video, "video", "videos"), kinds.other && count(kinds.other, "file", "files"), text && !items.length && "Text" ].filter(Boolean).join(", ");
  head.append(title, what);
  bar.append(iconBtn("Back", "back", () => close(), "quiet m3-fwd-back"), head);
  for (const f of items.slice(0, 6)) {
   if (String(f.type || "").startsWith("image/") && f.src) {
    const img = el("img", "m3-share-thumb");
    img.alt = "";
    img.src = f.src;
    strip.append(img);
   } else {
    const c = el("span", "m3-share-chip", f.name || "File");
    c.dir = "auto";
    c.prepend(symbol(String(f.type || "").startsWith("video/") ? "video" : "file"));
    strip.append(c);
   }
  }
  if (items.length > 6) strip.append(el("span", "m3-share-chip", "+" + (items.length - 6)));
  if (text && !items.length) {
   const p = el("span", "m3-share-text", text.slice(0, 200));
   p.dir = "auto";
   strip.append(p);
  }
  q.type = "search";
  q.placeholder = "Search chats";
  q.setAttribute("aria-label", "Search chats");
  q.autocomplete = "off";
  page.append(bar, strip, q, list);
  let chats = null, failed = "", closed = false;
  const onPop = () => close(true);
  function close(fromHistory = false) {
   if (closed) return Promise.resolve();
   closed = true;
   removeEventListener("popstate", onPop);
   page.remove();
   if (fromHistory || !window.history.state?.fnShare) return Promise.resolve();
   return new Promise(r => {
    addEventListener("popstate", () => r(), {
     once: true
    });
    setTimeout(r, 600);
    window.history.back();
   });
  }
  page._close = () => close();
  function row(pic, name, sub, fn) {
   const b = el("button", "m3-fwd-row");
   b.type = "button";
   const p = el("span", "m3-fwd-pic");
   p.append(pic);
   const col = el("span", "m3-fwd-text"), nm = el("span", "m3-fwd-name", name);
   nm.dir = "auto";
   col.append(nm, el("span", "m3-fwd-kind", sub));
   b.append(p, col);
   b.onclick = fn;
   return b;
  }
  function paint() {
   const lc = q.value.trim().toLowerCase();
   list.replaceChildren();
   if (!lc || "khalfan".includes(lc)) {
    const kh = el("span", "m3-avatar m3-share-kh");
    kh.append(symbol("spark"));
    list.append(row(kh, "Khalfan", "Your assistant", async () => {
     await close();
     o.toKhalfan?.();
    }));
   }
   if (failed) {
    list.append(el("p", "m3-fwd-empty", "WhatsApp chats are not available: " + failed));
    return;
   }
   if (!chats) {
    list.append(el("p", "m3-fwd-empty", "Loading WhatsApp chats"));
    return;
   }
   const shown = chats.filter(x => lc ? cleanName(x).toLowerCase().includes(lc) : !x.archived).slice(0, 80);
   if (shown.length) list.append(el("div", "m3-fwd-label", lc ? "WhatsApp" : "Recent WhatsApp chats"));
   for (const x of shown) list.append(row(avatarFor(x, cleanName(x)), cleanName(x), groupish(x) ? "Group" : "Chat", () => toChat(x)));
   if (!shown.length && lc && !"khalfan".includes(lc)) list.append(el("p", "m3-fwd-empty", "No chats match"));
  }
  async function toChat(x) {
   const notes = [], files = [];
   list.classList.add("m3-share-busy");
   for (const f of items) {
    try {
     const r = await o.read(f);
     if (r?.file) files.push(r.file); else if (r?.note) notes.push(r.note);
    } catch {
     notes.push("Could not open " + (f.name || "a file") + ". Share it again");
    }
   }
   if (o.skipped) notes.push(o.skipped + " " + (o.skipped === 1 ? "file" : "files") + " could not be opened");
   try {
    window.KhalfanShare?.used?.(x.id);
   } catch {}
   await close();
   pendingShare = {
    id: x.id,
    files: files,
    text: text,
    notes: notes
   };
   openThread(x);
  }
  if (o.direct) page.classList.add("m3-share-direct");
  q.oninput = paint;
  document.body.append(page);
  window.history.pushState({
   fnShare: true
  }, "");
  addEventListener("popstate", onPop);
  paint();
  reads.read("/api/comms/threads?account=whatsapp", {
   ttl: 6e4
  }).then(r => {
   chats = (r.threads || []).slice().sort((a, b) => b.timestamp - a.timestamp);
   const hit = o.direct && chats.find(x => x.id === o.direct);
   if (closed) return;
   if (hit) return toChat(hit);
   page.classList.remove("m3-share-direct");
   paint();
  }).catch(e => {
   failed = e.message;
   page.classList.remove("m3-share-direct");
   if (!closed) paint();
  });
 }
 let shareTargetsAt = 0;
 async function syncShareTargets() {
  if (typeof window.KhalfanShare?.setTargets !== "function" || Date.now() - shareTargetsAt < 10 * 6e4) return;
  shareTargetsAt = Date.now();
  try {
   const r = await reads.read("/api/comms/threads?account=whatsapp", {
    ttl: 6e4
   });
   const top = (r.threads || []).filter(x => !x.archived && WA_PHOTO_ID.test(String(x.id || ""))).sort((a, b) => b.timestamp - a.timestamp).slice(0, 6);
   const key = JSON.stringify(top.map(x => [ x.id, cleanName(x), x.avatar || "" ]));
   let last = "";
   try {
    last = localStorage.getItem("fn-share-targets") || "";
   } catch {}
   if (!top.length || key === last) return;
   const photo = async x => {
    if (!x.avatar) return "";
    try {
     const b = await (await fetch(photoUrl(x.id, x.avatar))).blob();
     if (!b.size || b.size > 25e4) return "";
     return await new Promise(ok => {
      const f = new FileReader;
      f.onload = () => ok(String(f.result).split(",")[1] || "");
      f.onerror = () => ok("");
      f.readAsDataURL(b);
     });
    } catch {
     return "";
    }
   };
   const list = [];
   for (const x of top) list.push({
    id: x.id,
    name: cleanName(x),
    group: groupish(x),
    photo: await photo(x)
   });
   window.KhalfanShare.setTargets(JSON.stringify(list));
   try {
    localStorage.setItem("fn-share-targets", key);
   } catch {}
  } catch {
   shareTargetsAt = 0;
  }
 }
 setTimeout(syncShareTargets, 8e3);
 document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") setTimeout(syncShareTargets, 3e3);
 });
 function markOpen() {
  const box = $("scr-inbox");
  if (!box) return;
  const screen = document.body.dataset.screen, key = screen === "external" && selected ? threadKey(selected) : "";
  for (const r of box.querySelectorAll(".fn-conversation[data-key]")) {
   const on = r.dataset.key === key;
   r.classList.toggle("is-open", on);
   if (on) r.setAttribute("aria-current", "true"); else r.removeAttribute("aria-current");
  }
  const k = box.querySelector(".m3-quick-item.khalfan");
  if (k) {
   k.classList.toggle("is-open", screen === "chat");
   if (screen === "chat") k.setAttribute("aria-current", "true"); else k.removeAttribute("aria-current");
  }
 }
 function draftKey(t) {
  return "fn-draft:" + t.account + ":" + t.id;
 }
 function loadDraft(t) {
  try {
   return JSON.parse(localStorage.getItem(draftKey(t))) || {
    text: "",
    attachments: [],
    mode: "reply"
   };
  } catch {
   return {
    text: "",
    attachments: [],
    mode: "reply"
   };
  }
 }
 const fmtClock = s => {
  s = Math.max(0, Math.round(Number(s) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
 };
 const timeOf = ts => new Date(ts).toLocaleTimeString([], {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
 });
 const mediaLabel = type => (MEDIA["[" + type + "]"] || [ null, "Attachment" ])[1];
 function ticks(ack) {
  const n = el("span", "m3-ticks" + (ack >= 3 ? " read" : ""));
  n.setAttribute("role", "img");
  n.setAttribute("aria-label", ack >= 3 ? "Read" : ack >= 2 ? "Delivered" : "Sent");
  n.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ack >= 2 ? '<path d="m2 12.5 4.5 4.5L16 7.5"/><path d="m10 15.5 1.5 1.5L21 7.5"/>' : '<path d="m5 12.5 4.5 4.5L19 7.5"/>') + "</svg>";
  return n;
 }
 const transcripts = new Map;
 let transcriptQueue = Promise.resolve();
 function showTranscript(box, text, s) {
  text.textContent = s || "No speech in this note";
  box.classList.toggle("empty", !s);
 }
 function loadTranscript(id, box, text) {
  if (transcripts.has(id)) {
   showTranscript(box, text, transcripts.get(id));
   return;
  }
  transcriptQueue = transcriptQueue.then(async () => {
   if (!text.isConnected) return;
   try {
    const r = await api("/api/comms/wa-transcript?id=" + encodeURIComponent(id));
    transcripts.set(id, r.text || "");
    if (text.isConnected) showTranscript(box, text, r.text || "");
   } catch {
    text.textContent = "Transcript unavailable";
    box.classList.add("failed");
   }
  });
 }
 function voiceNote(m, root) {
  const box = el("div", "m3-voice"), row = el("div", "m3-voice-row"), play = el("button", "m3-voice-play"), col = el("div", "m3-voice-col"), track = el("button", "m3-voice-track"), meta = el("div", "m3-voice-meta"), time = el("span", "m3-voice-time", "Voice note"), speed = el("button", "m3-voice-speed", "1×");
  play.type = "button";
  play.setAttribute("aria-label", "Play voice note");
  play.append(symbol("play"));
  track.type = "button";
  track.setAttribute("aria-label", "Seek in voice note");
  speed.type = "button";
  speed.setAttribute("aria-label", "Playback speed");
  track.append(el("span", "m3-wave"), el("span", "m3-wave-thumb"), el("span", "m3-wave-rest"));
  meta.append(time, speed);
  col.append(track, meta);
  row.append(play, col);
  box.append(row);
  if (typeof m.transcript === "string" && m.id) transcripts.set(m.id, m.transcript);
  const tx = el("div", "m3-transcript"), label = el("div", "m3-transcript-label"), text = el("p", "m3-transcript-text", "Transcribing…");
  text.dir = "auto";
  label.append(symbol("spark"), el("span", "", "Transcript"));
  tx.append(label, text);
  box.append(tx);
  if (transcripts.has(m.id)) showTranscript(tx, text, transcripts.get(m.id)); else {
   tx._load = () => loadTranscript(m.id, tx, text);
   M3Kit.whenNear(tx, root);
  }
  let audio = null, rate = 1;
  const paint = () => {
   if (!audio) return;
   const p = audio.duration && isFinite(audio.duration) ? audio.currentTime / audio.duration : 0;
   box.style.setProperty("--p", String(p));
   time.textContent = fmtClock(audio.currentTime) + (audio.duration && isFinite(audio.duration) ? " / " + fmtClock(audio.duration) : "");
  };
  box._pause = () => audio?.pause();
  play.onclick = async () => {
   if (audio && !audio.paused) {
    audio.pause();
    return;
   }
   document.querySelectorAll(".m3-voice.playing,.m3-vn-card.playing").forEach(x => {
    if (x !== box) x._pause?.();
   });
   if (!audio) {
    play.disabled = true;
    box.classList.add("loading");
    try {
     const r = await fetch("/api/comms/wa-media?id=" + encodeURIComponent(m.id));
     if (!r.ok) throw new Error("This voice note could not be loaded");
     const blob = await r.blob();
     audio = new Audio(URL.createObjectURL(new Blob([ blob ], {
      type: "audio/ogg"
     })));
     audio.playbackRate = rate;
     audio.addEventListener("timeupdate", paint);
     audio.addEventListener("loadedmetadata", paint);
     audio.addEventListener("play", () => {
      box.classList.add("playing");
      play.replaceChildren(symbol("pause"));
      play.setAttribute("aria-label", "Pause voice note");
     });
     audio.addEventListener("pause", () => {
      box.classList.remove("playing");
      play.replaceChildren(symbol("play"));
      play.setAttribute("aria-label", "Play voice note");
     });
     audio.addEventListener("ended", () => {
      box.style.setProperty("--p", "0");
     });
    } catch (e) {
     B.showSnack(e.message);
     return;
    } finally {
     play.disabled = false;
     box.classList.remove("loading");
    }
   }
   audio.play().catch(e => B.showSnack("Could not play this voice note: " + e.message));
  };
  speed.onclick = () => {
   rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
   speed.textContent = rate + "×";
   speed.setAttribute("aria-label", "Playback speed, " + rate + " times");
   if (audio) audio.playbackRate = rate;
  };
  const ready = () => !!audio?.duration && isFinite(audio.duration), seekTo = x => {
   const r = track.getBoundingClientRect();
   audio.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * audio.duration;
   paint();
  };
  let drag = null, dragged = 0;
  track.addEventListener("pointerdown", e => {
   if (e.isPrimary && ready()) drag = {
    x: e.clientX,
    id: e.pointerId,
    on: false
   };
  });
  track.addEventListener("pointermove", e => {
   if (!drag || e.pointerId !== drag.id) return;
   if (!drag.on) {
    if (Math.abs(e.clientX - drag.x) < 6) return;
    drag.on = true;
    try {
     track.setPointerCapture(e.pointerId);
    } catch {}
   }
   seekTo(e.clientX);
  });
  for (const ev of [ "pointerup", "pointercancel" ]) track.addEventListener(ev, e => {
   if (drag?.on) {
    if (ev === "pointerup") seekTo(e.clientX);
    dragged = Date.now();
   }
   drag = null;
  });
  track.onclick = e => {
   if (Date.now() - dragged < 400) return;
   if (!ready()) return play.click();
   seekTo(e.clientX);
  };
  return box;
 }
 function remindAbout(t, m) {
  const {d: d, body: body} = dialog("Remind me"), text = "Follow up with " + cleanName(t) + (m.body ? ": " + m.body.replace(/\s+/g, " ").slice(0, 120) : "");
  const note = el("p", "fn-muted", text);
  note.dir = "auto";
  body.append(note);
  const menu = el("div", "fn-menu m3-menu"), now = Date.now(), at = (h, days = 0) => {
   const x = new Date;
   x.setDate(x.getDate() + days);
   x.setHours(h, 0, 0, 0);
   return x;
  };
  for (const [label, when] of [ [ "In 1 hour", new Date(now + 36e5) ], [ "Tonight at 9", at(21) ], [ "Tomorrow at 9", at(9, 1) ] ]) {
   if (when.getTime() <= now) continue;
   const b = el("button", "fn-menu-item");
   b.type = "button";
   b.append(symbol("bell"), el("span", "", label));
   b.onclick = async () => {
    b.disabled = true;
    try {
     await post("/api/reminders", {
      text: text,
      at: when.toISOString()
     });
     d.close();
     B.showSnack("Reminder set: " + label.toLowerCase());
    } catch (e) {
     B.showSnack(e.message);
     b.disabled = false;
    }
   };
   menu.append(b);
  }
  body.append(menu);
 }
 function stopVideos() {
  const box = $("scr-external");
  for (const v of box?.querySelectorAll("video") || []) v.pause();
  const f = document.fullscreenElement;
  if (f && (f.tagName === "VIDEO" || box?.contains(f))) document.exitFullscreen?.().catch(() => {});
 }
 document.addEventListener("visibilitychange", () => {
  if (document.hidden) for (const v of document.querySelectorAll("video")) v.pause();
 });
 async function external() {
  if (!selected) return B.switchTab("inbox");
  clearTimeout(externalPoll);
  externalRefresh = null;
  liveThread = null;
  document.body.classList.add("fn-dock-hidden");
  const box = $("scr-external"), t = {
   ...selected
  }, seq = ++chatSeq;
  box.replaceChildren();
  liveThread = t.account === "whatsapp" ? t.id : null;
  const head = el("div", "fn-chat-top m3-top"), col = el("div", "fn-row-body"), heading = el("h2", "", t.subject || cleanName(t));
  heading.dir = "auto";
  col.append(heading, el("div", "fn-meta", t.subject ? cleanName(t) + " · " + accountName(t.account) : accountName(t.account) + (groupish(t) ? " group" : "") + (t.muted ? " · muted" : "")));
  head.append(iconBtn("Back", "back", () => B.switchTab("inbox"), "quiet fn-pane-back"), ...t.subject ? [] : [ avatarFor(t, cleanName(t), true) ], col, iconBtn("Ask Khalfan about this conversation", "spark", () => privateHelp(t), "m3-ask-btn"), iconBtn("More", "vmore", conversationMenu, "quiet"));
  box.append(head);
  const body = el("div", "fn-messages" + (t.account === "whatsapp" && groupish(t) ? " m3-group-thread" : "")), history = el("div", "fn-chat-history");
  history.setAttribute("aria-label", "Conversation history");
  body.append(el("p", "fn-loading", "Opening conversation"));
  history.append(body);
  box.append(history);
  threadKeeper?.stop();
  const keeper = threadKeeper = M3Kit.keepScroll(history, body, {
   active: () => seq === chatSeq && active("external")
  });
  threadMedia?.destroy();
  threadMedia = t.account === "whatsapp" && window.KhalfanWaMedia ? KhalfanWaMedia.mount({
   thread: {
    id: t.id,
    account: t.account
   },
   name: cleanName(t),
   history: history,
   body: body,
   keeper: keeper,
   merge: list => mergeMessages(list),
   has: id => messageNodes.has(id),
   refresh: () => refreshMessages(true, true),
   snack: B.showSnack,
   alive: () => seq === chatSeq && active("external")
  }) : null;
  const textBox = t.account === "whatsapp" ? el("div", "fn-messages wa-outbox wa-text-outbox") : null, outKey = "fn-wa-out:" + t.id, outNodes = new Map;
  let outbox = [], outChain = Promise.resolve();
  if (textBox) {
   textBox.setAttribute("aria-label", "Sending");
   history.append(textBox);
   try {
    outbox = (JSON.parse(localStorage.getItem(outKey)) || []).filter(o => o && /^[a-f0-9-]{36}$/.test(o.intent) && o.payload && Date.now() - (o.at || 0) < 864e5 && o.state !== "sent");
   } catch {}
  }
  const draft = loadDraft(t);
  composer = {
   t: t,
   draft: draft
  };
  let data, canSend = ![ "work", "teams" ].includes(t.account), busy = false, intentState = "", voice = null, editing = null;
  const form = el("form", "fn-compose"), input = el("textarea", "fn-input"), att = el("div", "fn-attachments"), status = el("p", "fn-status"), quote = el("div", "fn-quote");
  const lp = el("div", "m3-lp-draft"), lpCache = new Map;
  let lpKey = "", lpTimer = 0;
  input.value = draft.text;
  input.placeholder = t.account === "whatsapp" ? "WhatsApp message" : t.account === "teams" ? "Teams message" : "Reply by email";
  input.rows = 1;
  input.dir = "auto";
  input.setAttribute("aria-label", "Your reply to " + t.name);
  const mode = el("select", "fn-input"), actions = el("div", "fn-actions"), send = iconBtn("Send", "send", () => form.requestSubmit(), "primary m3-send"), sendMore = iconBtn("Send options", "chev", () => sendMenu(), "primary m3-send-more"), sendGroup = el("div", "m3-split"), aiLabel = el("div", "m3-ai-label");
  let remindAfterSend = false;
  sendGroup.append(send, ...t.account === "whatsapp" ? [] : [ sendMore ]);
  function save() {
   draft.text = editing ? editing.stash : input.value;
   try {
    localStorage.setItem(draftKey(t), JSON.stringify(draft));
   } catch {
    status.textContent = "Draft could not be saved on this device.";
   }
  }
  function syncComposer() {
   if (voice) voice.update(!input.value.trim() && !(draft.attachments || []).length);
   threadMedia?.update(!input.value.trim());
   paintLp();
  }
  function paintDraftState() {
   syncComposer();
   const on = !!draft.fromKhalfan && !!input.value.trim();
   form.classList.toggle("m3-ai-draft", on);
   aiLabel.replaceChildren();
   if (!on) return;
   aiLabel.append(symbol("spark"), el("span", "m3-ai-title", "Draft by Khalfan"), el("span", "m3-ai-to", "To " + cleanName(t)), btn("Discard", () => {
    if (draft.intent || busy) return;
    input.value = "";
    draft.text = "";
    draft.fromKhalfan = false;
    save();
    sizeInput();
    paintDraftState();
   }, "m3-link m3-discard"));
  }
  function sendMenu() {
   if (send.disabled) return;
   const {d: d, body: sheet} = dialog("Send");
   const menu = el("div", "fn-menu m3-menu");
   for (const [label, icon, fn] of [ [ "Send now", "send", () => form.requestSubmit() ], [ "Send, and remind me in 2 days", "bell", () => {
    remindAfterSend = true;
    form.requestSubmit();
   } ], ...canSchedule() ? [ [ "Schedule message", "history", scheduleText ] ] : [] ]) {
    const b = el("button", "fn-menu-item");
    b.type = "button";
    b.append(symbol(icon), el("span", "", label));
    b.onclick = () => {
     d.close();
     fn();
    };
    menu.append(b);
   }
   sheet.append(menu);
  }
  function lock(yes) {
   busy = yes;
   input.disabled = yes;
   mode.disabled = yes;
   send.disabled = yes || !canSend;
   sendMore.disabled = send.disabled;
   voice?.refresh();
  }
  function dropQuote() {
   draft.quoteId = null;
   draft.quoteText = null;
   draft.quoteType = null;
   draft.quoteWho = null;
   draft.quoteMe = null;
  }
  function canEdit(m) {
   return t.account === "whatsapp" && !!m.id && !!m.fromMe && m.type === "chat" && !m.system && !m.mentions?.length && typeof m.body === "string" && !!m.body && Date.now() - (Number(m.timestamp) || 0) < 15 * 6e4;
  }
  function paintEdit() {
   form.classList.toggle("m3-edit-mode", !!editing);
   const label = editing ? "Save edit" : "Send";
   send.setAttribute("aria-label", label);
   send.title = label;
   send.replaceChildren(symbol(editing ? "check" : "send"));
   if (!editing) {
    showQuote();
    return;
   }
   const card = el("div", "m3-edit-card"), head = el("div", "m3-edit-head"), text = el("div", "m3-edit-text", editing.m.body);
   text.dir = "auto";
   head.append(symbol("edit"), el("span", "", "Edit message"));
   card.append(head, text, iconBtn("Cancel edit", "close", () => endEdit(), "quiet m3-edit-x"));
   quote.replaceChildren(card);
  }
  function onEditPop() {
   endEdit(true);
  }
  function startEdit(m) {
   if (!canEdit(m) || draft.intent || busy) return;
   if (editing) endEdit(true);
   editing = {
    m: m,
    stash: input.value
   };
   input.value = m.body;
   sizeInput();
   paintDraftState();
   paintEdit();
   window.history.pushState({
    fnEdit: true
   }, "");
   addEventListener("popstate", onEditPop);
   input.focus();
   try {
    input.setSelectionRange(input.value.length, input.value.length);
   } catch {}
  }
  function endEdit(fromHistory = false) {
   if (!editing) return;
   const was = editing;
   editing = null;
   removeEventListener("popstate", onEditPop);
   input.value = was.stash;
   sizeInput();
   save();
   paintDraftState();
   paintEdit();
   if (!fromHistory && window.history.state?.fnEdit) window.history.back();
  }
  async function saveEdit() {
   const was = editing, text = input.value.trim();
   if (!was || !text || busy) return;
   if (text === was.m.body) return endEdit();
   lock(true);
   status.textContent = "Saving the edit…";
   try {
    await post("/api/comms/edit", {
     account: "whatsapp",
     id: was.m.id,
     body: text
    }, {
     "X-Khalfan-Send": "user"
    });
    status.textContent = "";
    lock(false);
    endEdit();
    mergeMessages([ {
     ...was.m,
     body: text,
     edited: true
    } ]);
    refreshMessages(true, true);
   } catch (e) {
    status.textContent = e.message;
    lock(false);
   }
  }
  function lpFind(text) {
   const m = String(text || "").match(/(?:https?:\/\/|www\.)[^\s]+|(?<![@\w.-])[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,24}(?:\/[^\s]*)?(?![@\w])/i);
   return m ? m[0].replace(/[.,!?;:'")\]}]+$/, "") : null;
  }
  const lpGood = h => !!h && !!h.url && !h.none && !h.failed && !!(h.title || h.desc || h.thumb);
  function lpPayload(text) {
   if (t.account !== "whatsapp" || (draft.attachments || []).length) return {};
   const tok = lpFind(text);
   if (!tok) return {};
   if (draft.lpOff === tok) return {
    preview: false
   };
   const h = lpCache.get(tok);
   return lpGood(h) ? {
    preview: h.url
   } : {};
  }
  function lpClose(tok) {
   return iconBtn("Remove link preview", "close", () => {
    if (draft.intent || busy) return;
    draft.lpOff = tok;
    save();
    paintLp();
    input.focus();
   }, "quiet m3-lp-x");
  }
  function paintLp() {
   const tok = t.account === "whatsapp" && !editing && !(draft.attachments || []).length ? lpFind(input.value) : null, hit = tok ? lpCache.get(tok) : null;
   const key = tok ? tok + "|" + (draft.lpOff === tok ? "off" : hit ? "hit" : "wait") : "";
   if (key === lpKey) return;
   lpKey = key;
   clearTimeout(lpTimer);
   if (!tok || draft.lpOff === tok) {
    lp.replaceChildren();
    return;
   }
   if (hit) {
    const card = lpGood(hit) ? linkCard({
     link: {
      url: hit.url,
      title: hit.title,
      desc: hit.desc,
      thumb: hit.thumb,
      video: hit.video
     }
    }) : null;
    if (!card) {
     lp.replaceChildren();
     return;
    }
    card.removeAttribute("href");
    card.removeAttribute("target");
    card.removeAttribute("aria-label");
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", "Link preview");
    lp.replaceChildren(card, lpClose(tok));
    return;
   }
   const wait = el("div", "m3-lp m3-lp-wait"), col = el("span", "m3-lp-col");
   col.append(el("span", "m3-lp-desc", "Loading link preview…"), el("span", "m3-lp-site", tok.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0]));
   wait.append(el("span", "m3-lp-pic m3-lp-spin"), col);
   wait.setAttribute("role", "status");
   lp.replaceChildren(wait, lpClose(tok));
   const text = input.value;
   lpTimer = setTimeout(async () => {
    let r;
    try {
     r = await post("/api/comms/wa-link-preview", {
      text: text
     });
    } catch {
     r = {
      url: null,
      failed: true
     };
    }
    lpCache.set(tok, r);
    if (seq === chatSeq) {
     lpKey = "";
     paintLp();
    }
   }, 450);
  }
  function showQuote() {
   quote.replaceChildren();
   if (!draft.quoteId) return;
   const q = draft.quoteType ? {
    type: draft.quoteType,
    text: draft.quoteText || ""
   } : quoteOf({
    quote: draft.quoteText || ""
   });
   const card = quoteCard({
    ...q,
    id: draft.quoteId,
    me: !!draft.quoteMe,
    who: draft.quoteWho || ""
   }, {
    tap: false
   });
   card.insertBefore(iconBtn("Cancel reply", "close", () => {
    if (draft.intent || busy) return;
    dropQuote();
    save();
    showQuote();
    input.focus();
   }, "quiet m3-q-close"), card.querySelector(".m3-thumb"));
   quote.append(card);
  }
  function memberAvatar(m) {
   const who = authorLabel(m), a = el("span", "m3-member");
   a.setAttribute("aria-hidden", "true");
   if (who && !/^\+/.test(who)) a.append(el("span", "m3-initials", initialsFor(who))); else a.append(symbol("person"));
   const id = String(m.author || "");
   if (WA_PHOTO_ID.test(id)) addPhoto(a, photoUrl(id), false);
   return a;
  }
  function markRuns() {
   const kids = [ ...body.children ], who = n => n && n.classList.contains("fn-message") && !n.classList.contains("system") ? n.classList.contains("mine") ? "me" : "them " + (n.dataset.author || "") : "";
   kids.forEach((n, i) => {
    const k = who(n);
    if (!k) return;
    const up = who(kids[i - 1]) === k;
    n.classList.toggle("m3-join-up", up);
    n.classList.toggle("m3-join-down", who(kids[i + 1]) === k);
    n.classList.toggle("m3-run-start", !up);
   });
  }
  function authorLabel(m) {
   if (m.fromMe || !groupish(t)) return "";
   if (m.authorName) return m.authorName;
   const a = String(m.author || "");
   if (!a || /@lid$/.test(a)) return "";
   if (/@c\.us$/.test(a)) return "+" + a.replace(/@c\.us$/, "");
   return a;
  }
  const messageData = new Map, albumHead = new Map;
  const Q_ICON = {
   image: "camera",
   album: "camera",
   video: "video",
   ptv: "video",
   sticker: "image",
   ptt: "mic",
   audio: "mic",
   document: "file",
   vcard: "people",
   multi_vcard: "people",
   location: "pin",
   poll_creation: "check"
  };
  const Q_LABEL = {
   Photo: "image",
   Video: "video",
   "Video note": "ptv",
   Sticker: "sticker",
   "Voice note": "ptt",
   Audio: "audio",
   Document: "document",
   Contact: "vcard",
   Location: "location",
   Album: "album",
   Poll: "poll_creation",
   Attachment: ""
  };
  function quoteOf(m) {
   let text = String(m.quote || ""), type = m.quoteType || "";
   if (/^[A-Za-z0-9+/=]{160,}$/.test(text.replace(/\s/g, ""))) {
    text = "";
    type = type || "image";
   } else if (type !== "chat") for (const [l, k] of Object.entries(Q_LABEL)) if (text === l || text.startsWith(l + ": ")) {
    text = text.slice(l.length + 2);
    type = type || k;
    break;
   }
   return {
    id: m.quoteId || "",
    type: type,
    text: text,
    me: !!m.quoteMe,
    who: m.quoteAuthor || "",
    thumb: m.quoteThumb || ""
   };
  }
  function quoteVisual(q) {
   const o = q.id ? messageData.get(q.id) : null, x = o?.items?.[0] || o, type = x?.type || q.type, id = x?.id || q.id;
   if (![ "image", "video", "ptv", "sticker", "album", "document" ].includes(type)) return null;
   const small = x && posterOf(x) || (q.thumb ? "data:image/jpeg;base64," + q.thumb : ""), full = (type === "image" || type === "sticker") && id ? waMediaUrl(id) : "";
   return small || full ? {
    small: small,
    full: full,
    fit: type === "sticker" ? "contain" : "cover"
   } : null;
  }
  function quoteCard(q, {tap: tap = true} = {}) {
   const card = el(q.id && tap ? "button" : "div", "m3-q" + (q.me ? " me" : "")), who = q.me ? "You" : q.who || (groupish(t) ? "" : cleanName(t)), col = el("span", "m3-q-col"), line = el("span", "m3-q-line");
   if (who) {
    const w = el("span", "m3-q-who", who);
    w.dir = "auto";
    col.append(w);
   }
   if (Q_ICON[q.type]) line.append(symbol(Q_ICON[q.type]));
   const label = q.text || (q.type && q.type !== "chat" ? mediaLabel(q.type) : "") || "Message", text = el("span", "m3-q-text", label);
   text.dir = "auto";
   line.append(text);
   col.append(line);
   card.append(col);
   const v = quoteVisual(q);
   if (v) {
    card.classList.add("has-thumb");
    card.append(M3Kit.thumb(v.full, {
     poster: v.small,
     root: history,
     fit: v.fit
    }));
   }
   if (q.id && tap) {
    card.type = "button";
    card.setAttribute("aria-label", "Reply to " + (who || "a message") + ": " + label + ". Show the original message.");
    card.onclick = e => {
     e.stopPropagation();
     jumpTo(albumHead.get(q.id) || q.id, card);
    };
   }
   return card;
  }
  const LINK_RE = /(?:https?:\/\/|www\.)[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?![\w-])|(?<![\w@./-])[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|ai|app|co|me|dev|info|gov|edu|uk|de|fr|tv|link|news|store|shop)(?![\w-])(?:\/[^\s<>"]*)?/gi;
  const LINK_END = /[.,!?;:'"»›،؛؟…]+$/u;
  function linkHref(text) {
   const s = String(text || "").trim(), href = /^https?:\/\//i.test(s) ? s : /^[\w.+-]+@/.test(s) ? "mailto:" + s : "https://" + s;
   try {
    const u = new URL(href);
    return [ "http:", "https:", "mailto:" ].includes(u.protocol) ? u.href : "";
   } catch {
    return "";
   }
  }
  function trimLink(raw) {
   let s = raw.replace(LINK_END, "");
   for (const [o, c] of [ [ "(", ")" ], [ "[", "]" ], [ "{", "}" ] ]) while (s.endsWith(c) && s.split(o).length < s.split(c).length) s = s.slice(0, -1).replace(LINK_END, "");
   return s;
  }
  function linkify(node, text) {
   let at = 0;
   for (const hit of text.matchAll(LINK_RE)) {
    const raw = trimLink(hit[0]), href = raw && linkHref(raw);
    if (!href) continue;
    if (hit.index > at) node.append(text.slice(at, hit.index));
    const a = el("a", "m3-link", raw);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.dir = "auto";
    node.append(a);
    at = hit.index + raw.length;
   }
   if (at < text.length) node.append(text.slice(at));
   return node;
  }
  function linkCard(m) {
   const p = m.link, href = linkHref(p.url);
   if (!href || href.startsWith("mailto:")) return null;
   let site = "";
   try {
    site = new URL(href).hostname.replace(/^www\./, "");
   } catch {}
   const big = p.w > 0 && p.h > 0 && !!m.id, poster = p.thumb ? "data:image/jpeg;base64," + p.thumb : "";
   const card = el("a", "m3-lp" + (big ? " big" : ""));
   card.href = href;
   card.target = "_blank";
   card.rel = "noopener noreferrer";
   card.draggable = false;
   card.setAttribute("aria-label", "Open link: " + (p.title || site || href) + (site && p.title ? " (" + site + ")" : ""));
   if (big || poster) {
    const pic = el("span", "m3-lp-pic"), small = () => {
     card.classList.remove("big");
     pic.style.aspectRatio = "";
     if (!poster) pic.remove();
    };
    pic.setAttribute("aria-hidden", "true");
    if (poster) pic.style.setProperty("--lp-poster", 'url("' + poster + '")');
    if (big) {
     pic.style.aspectRatio = String(Math.round(Math.min(1.91, Math.max(.8, p.w / p.h)) * 1e3) / 1e3);
     const img = new Image;
     img.alt = "";
     img.decoding = "async";
     img.loading = "lazy";
     img.draggable = false;
     img.onload = () => pic.classList.add("loaded");
     img.onerror = () => {
      img.remove();
      small();
     };
     img.src = "/api/comms/wa-link-thumb?id=" + encodeURIComponent(m.id);
     pic.append(img);
    }
    if (p.video) {
     const play = el("span", "m3-lp-play");
     play.append(symbol("play"));
     pic.append(play);
    }
    card.append(pic);
   }
   const col = el("span", "m3-lp-col");
   for (const [cls, text] of [ [ "m3-lp-title", p.title ], [ "m3-lp-desc", p.desc ] ]) if (text) {
    const x = el("span", cls, text);
    x.dir = "auto";
    col.append(x);
   }
   if (site) col.append(el("span", "m3-lp-site", site));
   card.append(col);
   return card;
  }
  function mentionLine(node, line, mentions) {
   const names = [ ...new Set((mentions || []).map(x => x.name).filter(Boolean)) ].sort((a, b) => b.length - a.length);
   if (!line) {
    node.textContent = " ";
    return node;
   }
   if (!names.length) return linkify(node, line);
   const re = new RegExp("@(" + names.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "g");
   let at = 0;
   for (const hit of line.matchAll(re)) {
    if (hit.index > at) linkify(node, line.slice(at, hit.index));
    node.append(el("span", "m3-mention" + (mentions.some(x => x.me && x.name === hit[1]) ? " me" : ""), hit[0]));
    at = hit.index + hit[0].length;
   }
   if (at < line.length) linkify(node, line.slice(at));
   return node;
  }
  function paintReacts(n, m) {
   n.querySelector(":scope>.m3-reacts")?.remove();
   const list = (m.reactions || []).filter(x => x.e && x.n > 0);
   n.classList.toggle("has-reacts", list.length > 0);
   if (!list.length) return;
   const total = list.reduce((a, x) => a + x.n, 0), pill = el("button", "m3-reacts");
   pill.type = "button";
   for (const x of [ ...list ].sort((a, b) => b.n - a.n).slice(0, 3)) pill.append(el("span", "m3-react-e", x.e));
   if (total > 1) pill.append(el("span", "m3-react-n", String(total)));
   pill.setAttribute("aria-label", list.map(x => x.e + " " + x.n).join(", ") + ". Show who reacted");
   pill.onclick = e => {
    e.stopPropagation();
    showReacts(m, n);
   };
   n.append(pill);
  }
  function showReacts(m, n) {
   const {d: d, body: sheet} = dialog("Reactions"), list = el("div", "m3-react-list");
   for (const x of m.reactions || []) for (const who of (x.by?.length ? x.by : [ x.me ? "You" : "" ]).slice(0, 30)) {
    const mine = who === "You", row = el(mine ? "button" : "div", "m3-react-row");
    row.append(el("span", "m3-react-who", who || "Someone"), el("span", "m3-react-e", x.e));
    if (mine) {
     row.type = "button";
     row.append(el("span", "m3-react-hint", "Tap to remove"));
     row.onclick = () => {
      d.close();
      react(m, n, "");
     };
    }
    list.append(row);
   }
   sheet.append(list);
  }
  async function react(m, n, e) {
   const before = m.reactions || [];
   if ((before.find(x => x.me)?.e || "") === e) return;
   const next = before.map(x => x.me ? {
    ...x,
    n: x.n - 1,
    me: false,
    by: (x.by || []).filter(w => w !== "You")
   } : {
    ...x
   }).filter(x => x.n > 0);
   if (e) {
    const hit = next.find(x => x.e === e);
    if (hit) {
     hit.n++;
     hit.me = true;
     hit.by = [ "You", ...hit.by || [] ];
    } else next.push({
     e: e,
     n: 1,
     me: true,
     by: [ "You" ]
    });
   }
   m.reactions = next;
   keeper.swap(() => paintReacts(n, m));
   try {
    await post("/api/comms/react", {
     account: "whatsapp",
     id: m.id,
     emoji: e
    }, {
     "X-Khalfan-Send": "user"
    });
   } catch (err) {
    m.reactions = before;
    keeper.swap(() => paintReacts(n, m));
    B.showSnack(err.message);
   }
  }
  function whoWhen(m, x) {
   const at = new Date(x.timestamp || m.timestamp || 0);
   return {
    title: m.fromMe ? "You" : authorLabel(m) || cleanName(t),
    sub: at.toLocaleDateString("en-GB", {
     day: "numeric",
     month: "short"
    }) + ", " + at.toLocaleTimeString("en-GB", {
     hour: "2-digit",
     minute: "2-digit"
    })
   };
  }
  function openGallery(id) {
   const items = [];
   let start = 0;
   for (const node of body.querySelectorAll(":scope>.fn-message[data-message-id]")) {
    const m = node._m;
    if (!m) continue;
    for (const x of m.items || [ m ]) {
     const video = x.type === "video" && !x.gif;
     if (!x.id || !(x.type === "image" || video)) continue;
     if (x.id === id) start = items.length;
     items.push({
      kind: video ? "video" : "image",
      url: waMediaUrl(x.id),
      poster: posterOf(x),
      alt: x.body || (video ? "Video" : "Photo"),
      duration: x.dur || 0,
      ...whoWhen(m, x),
      caption: m.items ? x.body || "" : m.body || ""
     });
    }
   }
   if (items.length) M3Kit.gallery(items, start);
  }
  function armSticker(box, m) {
   box.setAttribute("role", "button");
   box.tabIndex = 0;
   box.setAttribute("aria-label", "Sticker. Show options");
   const go = () => {
    if (!document.querySelector(".m3-actions")) stickerSheet(m, box);
   };
   box.addEventListener("click", e => {
    e.stopPropagation();
    go();
   });
   box.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
     e.preventDefault();
     go();
    }
   });
  }
  async function toggleStickerFav(m) {
   const r = await post("/api/comms/sticker-fav", {
    account: "whatsapp",
    msgId: m.id,
    on: !m.fav
   }, {
    "X-Khalfan-Send": "user"
   });
   m.fav = !!r.fav;
   return m.fav;
  }
  function stickerSheet(m, box) {
   const {d: d, body: sheet} = dialog("Sticker"), pic = el("div", "wa-stk-big"), src = box.querySelector("img")?.src;
   if (src) {
    const i = new Image;
    i.src = src;
    i.alt = "Sticker";
    pic.append(i);
    sheet.append(pic);
   }
   const menu = el("div", "fn-menu m3-menu"), fav = el("button", "fn-menu-item"), send = el("button", "fn-menu-item"), note = el("p", "fn-muted");
   fav.type = send.type = "button";
   note.setAttribute("role", "status");
   const paintFav = () => {
    fav.replaceChildren(symbol(m.fav ? "star-on" : "star"), el("span", "", m.fav ? "Remove from favourites" : "Add to favourites"));
    fav.setAttribute("aria-pressed", String(!!m.fav));
   };
   paintFav();
   send.append(symbol("send"), el("span", "", "Send in this chat"));
   menu.append(fav, send);
   sheet.append(menu, note);
   fav.onclick = async () => {
    fav.disabled = true;
    note.textContent = "";
    try {
     await toggleStickerFav(m);
     paintFav();
    } catch (e) {
     note.textContent = e.message;
    } finally {
     fav.disabled = false;
    }
   };
   send.onclick = async () => {
    send.disabled = true;
    note.textContent = "";
    try {
     const r = await post("/api/comms/sticker", {
      account: "whatsapp",
      id: t.id,
      msgId: m.id,
      intentId: crypto.randomUUID()
     }, {
      "X-Khalfan-Send": "user"
     });
     if (r.status !== "sent") {
      note.textContent = "Not confirmed yet. Check the chat before you send it again.";
      return;
     }
     d.close();
     refreshMessages(true, true);
    } catch (e) {
     note.textContent = e.message;
    } finally {
     send.disabled = false;
    }
   };
  }
  function messageNode(m) {
   const voice = t.account === "whatsapp" && m.hasMedia && (m.type === "ptt" || m.type === "audio"), album = t.account === "whatsapp" && Array.isArray(m.items) && m.items.length > 0, visual = !album && t.account === "whatsapp" && m.hasMedia && [ "image", "sticker", "video" ].includes(m.type);
   const n = el("div", "fn-message" + (m.fromMe ? " mine" : "") + (m.system ? " system" : "") + (voice ? " voice" : "") + (visual || album ? " has-media" : "") + (album ? " wa-album-msg" : "") + (m.type === "sticker" ? " sticker" : ""));
   if (m.id) n.dataset.messageId = m.id;
   n.dataset.timestamp = String(m.timestamp || 0);
   const who = authorLabel(m);
   if (who) n.append(el("div", "fn-meta", who));
   if (t.account === "whatsapp" && m.fwd) {
    const f = el("div", "m3-fwded");
    f.append(symbol(m.fwd === "many" ? "forward-many" : "forward"), el("span", "", m.fwd === "many" ? "Forwarded many times" : "Forwarded"));
    n.append(f);
   }
   if (m.quote) n.append(quoteCard(quoteOf(m)));
   const lp = t.account === "whatsapp" && m.link && !m.hasMedia ? linkCard(m) : null;
   if (lp) {
    n.append(lp);
    n.classList.add("has-link");
   }
   if (voice) n.append(voiceNote(m, history)); else if (album) n.append(albumGrid(m)); else if (visual) {
    const mb = M3Kit.media(waMediaUrl(m.id), {
     kind: m.type === "sticker" ? "sticker" : m.type === "video" ? "video" : "image",
     view: m.id && (m.type === "image" || m.type === "video" && !m.gif) ? () => openGallery(m.id) : null,
     alt: m.body || mediaLabel(m.type),
     root: history,
     ratio: m.w && m.h && m.type !== "sticker" ? m.w / m.h : 0,
     poster: m.type === "sticker" ? "" : posterOf(m),
     duration: m.dur || 0,
     gif: !!m.gif
    });
    if (m.type === "sticker" && m.id) armSticker(mb, m);
    n.append(mb);
   }
   if (!voice && (m.body || !m.hasMedia)) {
    for (const line of (m.body || (MEDIA["[" + m.type + "]"] || [])[1] || "[" + m.type + "]").split("\n")) {
     const text = mentionLine(el("div", "fn-message-line"), line, m.mentions);
     text.dir = "auto";
     n.append(text);
    }
   }
   if (m.id && m.hasMedia && t.account === "whatsapp" && !voice && !visual && !album) {
    const chip = btn(m.type === "document" && m.fn ? m.fn + (m.size ? " · " + fileSize(m.size) : "") : mediaLabel(m.type), () => download("/api/comms/wa-media?id=" + encodeURIComponent(m.id)), "m3-media-chip");
    chip.prepend(symbol((MEDIA["[" + m.type + "]"] || [ "download" ])[0]));
    chip.setAttribute("aria-label", "Download " + mediaLabel(m.type).toLowerCase());
    n.append(chip);
   }
   const link = teamsLink(m.webUrl || data?.thread?.webUrl || t.webUrl);
   for (const a of m.attachments || []) {
    if (link) {
     const item = el("a", "fn-file-chip");
     item.setAttribute("aria-label", "Open " + a.name + " in Teams");
     item.innerHTML = '<svg width=18 height=18 viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>';
     item.append(el("span", "", a.name));
     item.href = link;
     item.target = "_blank";
     item.rel = "noopener noreferrer";
     n.append(item);
    } else n.append(el("p", "fn-note", a.name + " · View in Teams"));
   }
   const meta = el("span", "fn-meta", timeOf(m.lastAt || m.timestamp) + (m.edited ? " · Edited" : ""));
   if (m.fromMe && m.ack != null && t.account === "whatsapp") meta.append(ticks(Number(m.ack)));
   n.append(meta);
   if (m.id && !m.system) {
    n.tabIndex = 0;
    n.setAttribute("aria-haspopup", "menu");
    armActions(n, m);
    if (t.account === "whatsapp" && m.type !== "revoked") armSwipeReply(n, m);
   }
   if (!m.fromMe && !m.system && groupish(t)) n.dataset.author = String(m.author || m.authorName || "");
   paintReacts(n, m);
   if (body.classList.contains("m3-group-thread") && !m.fromMe && !m.system) {
    n.classList.add("m3-from-member");
    n.dataset.author = String(m.author || "");
    n.append(memberAvatar(m));
   }
   return n;
  }
  const waMediaUrl = id => "/api/comms/wa-media?inline=1&id=" + encodeURIComponent(id);
  const posterOf = x => window.KhalfanWaMedia?.poster(x.id) || (x.thumb ? "data:image/jpeg;base64," + x.thumb : "");
  const fileSize = b => b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  const albumOf = (head, items, synthetic) => ({
   ...head,
   type: "album",
   hasMedia: true,
   synthetic: synthetic,
   items: items.map(x => ({
    id: x.id,
    type: x.type,
    w: x.w,
    h: x.h,
    thumb: x.thumb,
    dur: x.dur,
    gif: x.gif,
    body: x.body || "",
    ack: x.ack,
    timestamp: x.timestamp
   })),
   body: items.map(x => x.body).filter(Boolean).join("\n"),
   ack: Math.min(...items.map(x => Number(x.ack ?? 3))),
   lastAt: Math.max(...items.map(x => x.timestamp || 0))
  });
  function albumize(list) {
   if (t.account !== "whatsapp") return list;
   const ids = new Set(list.map(m => m.id)), kids = new Map;
   for (const m of list) if (m.album && ids.has(m.album) && [ "image", "video" ].includes(m.type)) {
    let a = kids.get(m.album);
    if (!a) kids.set(m.album, a = []);
    a.push(m);
   }
   const plain = m => m.hasMedia && [ "image", "video" ].includes(m.type) && !m.body && !m.album && !m.quote && !m.system;
   const out = [];
   let run = [];
   const flush = () => {
    if (run.length >= 4) out.push(albumOf(run[0], run, true)); else out.push(...run);
    run = [];
   };
   for (const m of list) {
    if (m.album && kids.has(m.album)) continue;
    if (m.type === "album") {
     flush();
     const k = kids.get(m.id);
     out.push(k?.length ? albumOf(m, k, false) : m);
     continue;
    }
    if (plain(m)) {
     const prev = run[run.length - 1];
     if (prev && (prev.fromMe !== m.fromMe || prev.author !== m.author || Math.abs((m.timestamp || 0) - (prev.timestamp || 0)) > 12e4)) flush();
     run.push(m);
     continue;
    }
    flush();
    out.push(m);
   }
   flush();
   for (const m of out) if (m.items) for (const x of m.items) {
    if (x.id === m.id) continue;
    const old = messageNodes.get(x.id);
    if (old) {
     old.remove();
     messageNodes.delete(x.id);
    }
   }
   return out;
  }
  function albumGrid(m) {
   const grid = el("div", "wa-album");
   const open = x => () => openGallery(x.id);
   const draw = all => {
    const shown = all ? m.items : m.items.slice(0, 4);
    grid.className = "wa-album " + (all ? "n-all" : "n" + Math.min(4, m.items.length));
    grid.replaceChildren();
    shown.forEach((x, k) => {
     const tile = M3Kit.media(waMediaUrl(x.id), {
      kind: x.type === "video" ? "video" : "image",
      alt: x.body || mediaLabel(x.type),
      root: history,
      poster: posterOf(x),
      duration: x.dur || 0,
      gif: !!x.gif,
      open: x.type === "image" ? open(x) : null,
      view: x.type === "video" && !x.gif ? open(x) : null
     });
     tile.classList.add("wa-tile");
     if (!all && k === 3 && m.items.length > 4) {
      const more = el("button", "wa-album-more", "+" + (m.items.length - 3));
      more.type = "button";
      more.setAttribute("aria-label", "Show all " + m.items.length + " photos and videos");
      more.onclick = e => {
       e.stopPropagation();
       keeper.swap(() => draw(true));
      };
      tile.append(more);
     }
     grid.append(tile);
    });
   };
   draw(false);
   return grid;
  }
  const deletedIds = new Set;
  function deleteMessage(m, n) {
   const ids = m.items ? [ ...m.items.map(x => x.id), ...m.synthetic ? [] : [ m.id ] ] : [ m.id ], many = m.items?.length > 1;
   const {d: d, body: sheet} = dialog(many ? "Delete these " + m.items.length + " items?" : "Delete message?");
   const menu = el("div", "fn-menu m3-menu wa-delete-menu");
   const option = (label, sub, run) => {
    const b = el("button", "fn-menu-item danger");
    b.type = "button";
    b.append(el("span", "", label));
    if (sub) b.append(el("small", "", sub));
    b.onclick = async () => {
     if (b.disabled) return;
     d.close();
     await run();
    };
    menu.append(b);
    return b;
   };
   if (m.fromMe && Date.now() - (m.timestamp || 0) < 60 * 36e5) {
    const every = option("Delete for everyone", "Removed from this chat for " + cleanName(t) + " too", () => go(true));
    every.disabled = true;
    post("/api/comms/can-delete", {
     ids: ids
    }).then(r => {
     if (!every.isConnected) return;
     const ok = ids.every(id => r[id]);
     every.disabled = !ok;
     if (!ok) every.querySelector("small").textContent = "WhatsApp does not allow this for this message";
    }).catch(() => {
     every.disabled = false;
    });
   }
   option("Delete for me", "Removed only from your chats", () => go(false));
   sheet.append(menu);
   async function go(everyone) {
    try {
     for (const id of ids) await post("/api/comms/delete", {
      account: "whatsapp",
      id: id,
      everyone: everyone
     }, {
      "X-Khalfan-Send": "user"
     });
     if (!everyone) keeper.swap(() => {
      for (const id of ids) {
       deletedIds.add(id);
       const node = messageNodes.get(id);
       if (node) {
        node.remove();
        messageNodes.delete(id);
       }
      }
      n.remove();
      syncDates();
      markRuns();
     });
     invalidateChat("whatsapp");
     refreshMessages(true, true);
    } catch (e) {
     B.showSnack(e.message);
    }
   }
  }
  function armSwipeReply(n, m) {
   let on = false, ax = "", x0 = 0, y0 = 0, dx = 0, swiped = false;
   const hint = el("span", "m3-swipe-hint");
   hint.setAttribute("aria-hidden", "true");
   hint.append(symbol("reply"));
   const reset = () => {
    n.style.transform = "";
    n.style.transition = "transform 180ms ease-out";
    hint.remove();
    on = false;
    ax = "";
    dx = 0;
   };
   n.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" || !e.isPrimary || e.target.closest("a:not(.m3-lp),video,input,.m3-reacts,.m3-q,.wa-album-more,.m3-voice-track")) return;
    on = true;
    ax = "";
    dx = 0;
    swiped = false;
    x0 = e.clientX;
    y0 = e.clientY;
    n.style.transition = "none";
   }, {
    passive: true
   });
   n.addEventListener("pointermove", e => {
    if (!on) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!ax) {
     if (Math.abs(my) > 8 && Math.abs(my) > Math.abs(mx)) {
      on = false;
      return;
     }
     if (mx > 8 && mx > Math.abs(my)) {
      ax = "x";
      swiped = true;
      n.append(hint);
     } else return;
    }
    dx = Math.max(0, Math.min(mx, 80));
    n.style.transform = "translateX(" + dx + "px)";
    hint.style.opacity = String(Math.min(1, dx / 56));
    hint.classList.toggle("armed", dx >= 56);
   }, {
    passive: true
   });
   const end = e => {
    if (!on) return;
    const go = ax === "x" && e.type === "pointerup" && dx >= 56;
    reset();
    if (go) {
     navigator.vibrate?.(10);
     replyTo(m);
    }
   };
   n.addEventListener("pointerup", end, {
    passive: true
   });
   n.addEventListener("pointercancel", end, {
    passive: true
   });
   n.addEventListener("click", e => {
    if (swiped) {
     e.preventDefault();
     e.stopPropagation();
     swiped = false;
    }
   }, true);
  }
  function armActions(n, m) {
   let timer = 0, sx = 0, sy = 0;
   const cancel = () => {
    clearTimeout(timer);
    timer = 0;
   };
   n.addEventListener("pointerdown", e => {
    if (e.button !== 0 || e.target.closest("button,a,video")) return;
    sx = e.clientX;
    sy = e.clientY;
    cancel();
    timer = setTimeout(() => {
     timer = 0;
     navigator.vibrate?.(8);
     messageMenu(m, n);
    }, 450);
   });
   n.addEventListener("pointermove", e => {
    if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel();
   });
   for (const ev of [ "pointerup", "pointercancel", "pointerleave" ]) n.addEventListener(ev, cancel);
   n.addEventListener("contextmenu", e => {
    e.preventDefault();
    cancel();
    messageMenu(m, n);
   });
   n.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target === n) {
     e.preventDefault();
     messageMenu(m, n);
    }
   });
  }
  function replyTo(m) {
   if (draft.intent || busy) return;
   const x = m.items ? m.items[0] : m;
   draft.quoteId = x.id;
   draft.quoteType = x.type || "chat";
   draft.quoteText = String((m.items ? x.body : m.body) || "").slice(0, 80);
   draft.quoteMe = !!m.fromMe;
   draft.quoteWho = m.fromMe ? "" : authorLabel(m);
   save();
   showQuote();
   input.focus();
  }
  function messageMenu(m, n) {
   const wa = t.account === "whatsapp", about = (m.body || "").replace(/\s+/g, " ").slice(0, 400), when = M3Kit.detectWhen(m.body || "");
   const g1 = [];
   if (wa) g1.push({
    label: "Reply",
    icon: "reply",
    run: () => replyTo(m)
   });
   if (m.body) g1.push({
    label: "Copy",
    icon: "copy",
    run: () => navigator.clipboard?.writeText(m.body).then(() => B.showSnack("Copied")).catch(() => B.showSnack("Copy is not available here"))
   });
   if (canEdit(m)) g1.push({
    label: "Edit",
    icon: "edit",
    run: () => startEdit(m)
   });
   if (wa) g1.push({
    label: "Forward",
    icon: "forward",
    run: () => forwardMessage(m)
   });
   if (wa && m.type === "sticker" && m.id && m.stickerHash) g1.push({
    label: m.fav ? "Remove from favourites" : "Add to favourites",
    icon: "star",
    run: () => toggleStickerFav(m).catch(e => B.showSnack(e.message))
   });
   if (m.hasMedia && wa) g1.push({
    label: m.items?.length > 1 ? "Download all " + m.items.length : "Download",
    icon: "download",
    run: () => {
     for (const id of m.items ? m.items.map(x => x.id) : [ m.id ]) download("/api/comms/wa-media?id=" + encodeURIComponent(id));
    }
   });
   if (wa && m.id && m.type !== "revoked") g1.push({
    label: "Delete",
    icon: "trash",
    tone: "danger",
    run: () => deleteMessage(m, n)
   });
   const g2 = [];
   if (about) g2.push({
    label: "Add to calendar",
    icon: "calendar",
    tone: "primary",
    sub: when ? when.label : "Khalfan reads the date",
    run: () => askKhalfan("Add this to my calendar" + (when ? " (" + when.label + ")" : "") + ' and tell me what you added: "' + about + '" (from ' + cleanName(t) + ", " + accountName(t.account) + ")")
   });
   g2.push({
    label: "Remind me",
    icon: "bell",
    run: () => remindAbout(t, m)
   });
   g2.push({
    label: "Add to To-do",
    icon: "todo",
    run: () => addTodo(m)
   });
   g2.push({
    label: "Ask Khalfan about this",
    icon: "spark",
    tone: "ai",
    run: () => privateHelp(t, about ? 'About this message: "' + about.slice(0, 300) + '"' : "")
   });
   const following = !!flags[t.id]?.follow;
   const g3 = [ {
    label: following ? "Stop following up" : "Follow up later",
    icon: "flag",
    run: async () => {
     try {
      await post("/api/comms/flags", {
       id: t.id,
       flags: {
        follow: !following
       }
      });
      flagsVersion++;
      flags[t.id] = {
       ...flags[t.id] || {},
       follow: !following
      };
      B.showSnack(following ? "No longer following up" : "Added to Follow up");
     } catch (e) {
      B.showSnack(e.message);
     }
    }
   } ];
   M3Kit.actions({
    anchor: n,
    align: m.fromMe ? "end" : "start",
    reactions: wa && m.id ? {
     items: [ "👍", "❤️", "😂", "😮", "😢", "🙏" ],
     current: (m.reactions || []).find(x => x.me)?.e || "",
     pick: e => react(m, n, e)
    } : null,
    groups: [ g1, g2, g3 ]
   });
  }
  async function addTodo(m) {
   const snippet = (m.body || mediaLabel(m.type)).replace(/\s+/g, " ").slice(0, 120);
   try {
    tasksChanged([ await post("/api/action-items", {
     title: cleanName(t) + ": " + snippet,
     account: t.account,
     thread: {
      id: t.id,
      name: cleanName(t)
     },
     sourceId: m.id || "",
     sourceAt: m.timestamp || Date.now(),
     quote: (m.body || "").slice(0, 500)
    }) ]);
    B.showSnack("Added to To do");
   } catch (e) {
    B.showSnack(e.message);
   }
  }
  function forwardMessage(m) {
   const ids = m.items ? m.items.map(i => i.id) : [ m.id ], picked = new Map, LIMIT = 5;
   const page = el("section", "m3-fwd"), bar = el("div", "m3-fwd-bar"), head = el("div", "m3-fwd-head"), title = el("h2", "", "Forward to"), count = el("span", "m3-fwd-count"), q = el("input", "m3-fwd-q"), note = el("p", "m3-fwd-note"), list = el("div", "m3-fwd-list"), foot = el("div", "m3-fwd-foot"), names = el("div", "m3-fwd-names"), send = iconBtn("Send", "send", () => go(), "m3-fwd-send");
   page.setAttribute("role", "dialog");
   page.setAttribute("aria-modal", "true");
   page.setAttribute("aria-labelledby", "m3-fwd-title");
   title.id = "m3-fwd-title";
   note.setAttribute("role", "status");
   head.append(title, count);
   bar.append(iconBtn("Back", "back", () => close(), "quiet m3-fwd-back"), head);
   q.type = "search";
   q.placeholder = "Search chats";
   q.setAttribute("aria-label", "Search chats");
   q.autocomplete = "off";
   names.dir = "auto";
   foot.append(names, send);
   page.append(bar, q, note, list, foot);
   let chats = [], closed = false;
   const sent = new Set;
   const onPop = () => close(true);
   function close(fromHistory = false) {
    if (closed) return;
    closed = true;
    removeEventListener("popstate", onPop);
    page.remove();
    if (!fromHistory && window.history.state?.fnForward) window.history.back();
   }
   function paint() {
    const lc = q.value.trim().toLowerCase(), shown = chats.filter(x => lc ? cleanName(x).toLowerCase().includes(lc) : !x.archived).slice(0, 60);
    list.replaceChildren();
    if (!lc && shown.length) list.append(el("div", "m3-fwd-label", "Recent chats"));
    for (const x of shown) {
     const on = picked.has(x.id), row = el("button", "m3-fwd-row" + (on ? " on" : ""));
     row.type = "button";
     row.setAttribute("aria-pressed", String(on));
     const pic = el("span", "m3-fwd-pic"), tick = el("span", "m3-fwd-tick");
     tick.append(symbol("check"));
     pic.append(avatarFor(x, cleanName(x)), tick);
     const col = el("span", "m3-fwd-text"), nm = el("span", "m3-fwd-name", cleanName(x));
     nm.dir = "auto";
     col.append(nm, el("span", "m3-fwd-kind", groupish(x) ? "Group" : "Chat"));
     row.append(pic, col);
     row.onclick = () => {
      if (picked.has(x.id)) picked.delete(x.id); else if (picked.size >= LIMIT) {
       note.textContent = "You can forward to up to " + LIMIT + " chats at a time";
       return;
      } else picked.set(x.id, x);
      note.textContent = "";
      paint();
      paintFoot();
     };
     list.append(row);
    }
    if (!shown.length) list.append(el("p", "m3-fwd-empty", chats.length ? "No chats match" : "Loading chats"));
   }
   function paintFoot() {
    const k = picked.size;
    page.classList.toggle("has-picks", k > 0);
    count.textContent = k ? k + " selected" : "";
    names.textContent = [ ...picked.values() ].map(x => cleanName(x)).join(", ");
   }
   async function go() {
    if (!picked.size || send.disabled) return;
    send.disabled = true;
    page.classList.add("sending");
    note.textContent = "";
    let at = null;
    try {
     for (const x of picked.values()) for (const id of ids) {
      const k = x.id + "|" + id;
      if (sent.has(k)) continue;
      at = x;
      await post("/api/comms/forward", {
       account: "whatsapp",
       id: id,
       to: x.id
      }, {
       "X-Khalfan-Send": "user"
      });
      sent.add(k);
     }
    } catch (e) {
     send.disabled = false;
     page.classList.remove("sending");
     note.textContent = (at ? "Not sent to " + cleanName(at) + ". " : "") + e.message;
     return;
    }
    const only = picked.size === 1 ? [ ...picked.values() ][0] : null;
    if (only && only.id !== t.id) {
     const backed = new Promise(r => {
      addEventListener("popstate", () => r(), {
       once: true
      });
      setTimeout(r, 600);
     });
     close();
     await backed;
     openThread(only);
    } else {
     close();
     refreshMessages(true, true);
    }
   }
   q.oninput = paint;
   document.body.append(page);
   window.history.pushState({
    fnForward: true
   }, "");
   addEventListener("popstate", onPop);
   paint();
   paintFoot();
   reads.read("/api/comms/threads?account=whatsapp", {
    ttl: 6e4
   }).then(r => {
    if (closed) return;
    chats = (r.threads || []).slice().sort((a, b) => b.timestamp - a.timestamp);
    paint();
   }).catch(e => {
    if (!closed) list.replaceChildren(el("p", "m3-fwd-empty", e.message));
   });
  }
  async function jumpTo(ref, b) {
   const find = () => [ ...body.querySelectorAll("[data-message-id]") ].find(x => x.dataset.messageId === ref);
   let target = find();
   b.disabled = true;
   try {
    for (let i = 0; !target && i < 4 && seq === chatSeq; i++) {
     const more = [ ...history.querySelectorAll("button") ].find(x => x.textContent === "Load older messages" && !x.disabled);
     if (!more) break;
     const count = body.querySelectorAll("[data-message-id]").length;
     more.click();
     for (let w = 0; w < 60 && body.querySelectorAll("[data-message-id]").length === count; w++) await new Promise(r => setTimeout(r, 150));
     target = find();
    }
   } finally {
    b.disabled = false;
   }
   if (!target) {
    B.showSnack("That message is further back than I can load here");
    return;
   }
   target.scrollIntoView({
    block: "center"
   });
   target.classList.add("flash");
   setTimeout(() => target.classList.remove("flash"), 1600);
  }
  async function catchUp(n, anchor) {
   const card = el("section", "m3-catchup"), head = el("div", "m3-catchup-head"), badge = el("span", "m3-sunny m3-sunny-sm"), inner = el("div", "m3-catchup-body");
   card.setAttribute("aria-label", "Catch up");
   badge.append(symbol("spark"));
   const only = el("span", "m3-only-you");
   only.append(symbol("lock"), "Only you");
   const hide = iconBtn("Collapse summary", "chev", () => {
    const c = card.classList.toggle("collapsed");
    hide.setAttribute("aria-label", c ? "Expand summary" : "Collapse summary");
    hide.setAttribute("aria-expanded", String(!c));
   }, "quiet m3-catchup-hide");
   hide.setAttribute("aria-expanded", "true");
   head.append(badge, el("h3", "", "Catch up"), only, hide);
   inner.append(el("p", "fn-loading", "Reading " + n + " messages"));
   card.append(head, inner);
   anchor.after(card);
   anchor.querySelector(".m3-catchup-btn")?.remove();
   try {
    const r = await api("/api/comms/catchup?id=" + encodeURIComponent(t.id) + "&count=" + Math.min(180, n));
    inner.replaceChildren();
    if (r.forYou?.length) {
     inner.append(el("h4", "", "For you"));
     const list = el("div", "m3-cu-list");
     for (const it of r.forYou) {
      const row = el("div", "m3-cu-item"), tx = el("span", "m3-cu-text");
      row.append(el("span", "m3-cu-who", initialsFor(it.who || "?")));
      if (it.who) tx.append(el("b", "", it.who + " "));
      tx.append(it.text);
      tx.dir = "auto";
      row.append(tx);
      if (it.ref) {
       const j = btn("Jump", () => jumpTo(it.ref, j), "m3-btn m3-tonal m3-jump");
       j.append(symbol("down"));
       row.append(j);
      }
      list.append(row);
     }
     inner.append(list);
    }
    if (r.decided?.length) {
     inner.append(el("h4", "", "Decided"));
     for (const x of r.decided) {
      const p = el("p", "m3-cu-p", x);
      p.dir = "auto";
      inner.append(p);
     }
    }
    if (r.rest) {
     inner.append(el("h4", "", "The rest"));
     const p = el("p", "m3-cu-p m3-cu-rest", r.rest);
     p.dir = "auto";
     inner.append(p);
    }
    if (!r.forYou?.length && !r.decided?.length && !r.rest) inner.append(el("p", "m3-cu-p", "Nothing here needs you."));
    const acts = el("div", "m3-cu-actions");
    if (r.forYou?.[0]?.who) acts.append(btn("Reply to " + String(r.forYou[0].who).split(" ")[0], () => input.focus(), "m3-btn m3-filled"));
    acts.append(btn("Done reading", () => card.remove(), "m3-btn m3-tonal"));
    inner.append(acts);
   } catch (e) {
    inner.replaceChildren(el("p", "fn-error", e.message));
   }
  }
  function placeDivider(div) {
   const ms = r => {
    const v = Number(r.dataset.timestamp) || 0;
    return v < 1e12 ? v * 1e3 : v;
   }, n = Number(div.dataset.n) || 0, rows = [ ...body.querySelectorAll("[data-message-id]") ].filter(r => ms(r) <= openedAt + 5e3), first = rows[Math.max(0, rows.length - n)];
   if (!first) return;
   const ts = Number(first.dataset.timestamp) || 0, at = new Date(ts < 1e12 ? ts * 1e3 : ts), days = Math.round(((new Date).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
   const since = !ts || rows.length < n ? "" : days <= 0 ? " since " + at.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit"
   }) : days === 1 ? " since yesterday" : days < 7 ? " since " + at.toLocaleDateString("en-GB", {
    weekday: "long"
   }) : " since " + at.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short"
   });
   div.firstChild.textContent = n + " unread" + since;
   div.dataset.before = first.dataset.messageId;
   const cu = body.querySelector(".m3-catchup");
   if (div.nextSibling !== (cu || first) || cu && cu.nextSibling !== first) {
    body.insertBefore(div, first);
    if (cu) div.after(cu);
   }
   markRuns();
  }
  function newDivider() {
   const n = typeof t.unread === "number" ? t.unread : 0;
   if (n <= 0 || !isChat(t.account) || !body.querySelector("[data-message-id]")) return null;
   const div = el("div", "m3-new-divider");
   div.setAttribute("role", "separator");
   div.dataset.n = String(n);
   div.append(el("span", ""));
   if (n >= 20 && t.account === "whatsapp") {
    const b = btn("Catch up", () => catchUp(n, div), "m3-catchup-btn");
    b.prepend(symbol("spark"));
    div.append(b);
   }
   placeDivider(div);
   return div;
  }
  async function suggestReplies() {
   if (!(needs || []).some(g => g.account === t.account && g.id === t.id)) return;
   try {
    const r = await api("/api/comms/suggest?account=" + encodeURIComponent(t.account) + "&id=" + encodeURIComponent(t.id));
    if (seq !== chatSeq || !r.replies?.length) return;
    const row = el("div", "m3-suggest");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Suggested replies");
    row.append(symbol("spark"));
    for (const text of r.replies) {
     const b = btn(text, () => {
      if (draft.intent || busy) return;
      input.value = text;
      draft.fromKhalfan = true;
      save();
      sizeInput();
      paintDraftState();
      input.focus();
     }, "m3-chip-reply");
     b.dir = "auto";
     row.append(b);
    }
    form.querySelector(":scope>.m3-suggest")?.remove();
    chipsAfter = newestShown();
    keeper.swap(() => form.prepend(row));
    paintChips();
   } catch {}
  }
  let chipsAfter = 0;
  const newestShown = () => Math.max(0, ...[ ...messageNodes.values() ].map(n => Number(n.dataset.timestamp) || 0));
  function dropChips() {
   chipsAfter = 0;
   const row = form.querySelector(":scope>.m3-suggest");
   if (row) keeper.swap(() => row.remove());
  }
  function paintChips() {
   const row = form.querySelector(":scope>.m3-suggest");
   if (!row) return;
   const v = input.value.trim(), own = !!v && ![ ...row.querySelectorAll(".m3-chip-reply") ].some(b => b.textContent === v);
   if (row.hidden !== own) keeper.swap(() => {
    row.hidden = own;
   });
  }
  function showReadOnly() {
   if (form.querySelector(".m3-readonly")) return;
   actions.hidden = true;
   const where = t.account === "work" ? "Outlook" : t.account === "teams" ? "Teams" : "Gmail", bar = el("div", "m3-readonly"), row = el("div", "m3-readonly-actions"), open = el("a", "fn-btn m3-btn m3-on-surface", "Open in " + where);
   bar.append(el("p", "", accountName(t.account) + " is read-only here. Reply from " + where + "."));
   open.href = t.account === "work" ? "https://outlook.office.com/mail/" : t.account === "gmail" ? "https://mail.google.com/" : teamsLink(t.webUrl) || "https://teams.microsoft.com/";
   open.target = "_blank";
   open.rel = "noopener noreferrer";
   open.prepend(symbol("external"));
   const ask = btn("Draft with Khalfan", () => privateHelp(t, "Draft a reply for me in my usual style."), "m3-btn m3-ai-btn");
   ask.prepend(symbol("spark"));
   row.append(open, ask);
   bar.append(row);
   form.append(bar);
  }
  const messageUrl = () => "/api/comms/message?account=" + t.account + "&id=" + encodeURIComponent(t.id);
  function markRead(messages) {
   if (seq !== chatSeq || !active("external")) return;
   const readAt = isChat(t.account) ? Math.max(0, ...messages.map(m => m.timestamp || 0)) : t.timestamp;
   if (!readAt || readAt <= (flags[t.id]?.readAt || 0)) return;
   flagsVersion++;
   flags[t.id] = {
    ...flags[t.id] || {},
    readAt: readAt
   };
   post("/api/comms/flags", {
    id: t.id,
    flags: {
     readAt: readAt
    }
   }).catch(() => {});
  }
  const messageNodes = new Map;
  function messageKey(m) {
   if (m.id) return m.id;
   let hash = 0;
   for (const ch of [ m.timestamp, m.author, m.type, m.body ].join("|")) hash = Math.imul(31, hash) + ch.charCodeAt(0) | 0;
   return "local:" + m.timestamp + ":" + hash;
  }
  function syncDates() {
   const rows = [ ...body.querySelectorAll("[data-message-id]") ].sort((a, b) => Number(a.dataset.timestamp) - Number(b.dataset.timestamp) || a.dataset.messageId.localeCompare(b.dataset.messageId));
   const marks = new Map([ ...body.querySelectorAll(".fn-day") ].map(n => [ n.dataset.day, n ])), want = [];
   let day = "";
   for (const n of rows) {
    const d = new Date(Number(n.dataset.timestamp)), key = d.toDateString();
    if (day !== key) {
     const ago = Math.round(((new Date).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5), label = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...d.getFullYear() !== (new Date).getFullYear() ? {
       year: "numeric"
      } : {}
     });
     let mark = marks.get(key);
     if (mark) {
      marks.delete(key);
      if (mark.textContent !== label) mark.textContent = label;
     } else {
      mark = el("div", "fn-day", label);
      mark.dataset.day = key;
     }
     want.push(mark);
     day = key;
    }
    want.push(n);
   }
   for (const n of marks.values()) n.remove();
   const managed = n => !!n && (n.dataset?.messageId != null || n.classList?.contains("fn-day")), next = n => {
    while (n && !managed(n)) n = n.nextSibling;
    return n;
   };
   let prev = null;
   for (const n of want) {
    if (next(prev ? prev.nextSibling : body.firstChild) !== n) body.insertBefore(n, prev ? prev.nextSibling : body.firstChild);
    prev = n;
   }
   const nd = body.querySelector(".m3-new-divider");
   if (nd) placeDivider(nd);
  }
  const softKey = m => {
   const {ack: ack, transcript: transcript, reactions: reactions, ...rest} = m;
   return JSON.stringify(rest);
  };
  function patchMessage(n, m) {
   if (m.fromMe && m.ack != null && t.account === "whatsapp") {
    const meta = n.querySelector(":scope>span.fn-meta"), tk = meta?.querySelector(".m3-ticks");
    if (tk) tk.replaceWith(ticks(Number(m.ack))); else meta?.append(ticks(Number(m.ack)));
   }
   if (typeof m.transcript === "string" && m.id) {
    transcripts.set(m.id, m.transcript);
    const tx = n.querySelector(".m3-transcript"), text = tx?.querySelector(".m3-transcript-text");
    if (text && !tx.classList.contains("empty") && text.textContent === "Transcribing…") showTranscript(tx, text, m.transcript);
   }
   const held = n._m;
   if (held && JSON.stringify(held.reactions || []) !== JSON.stringify(m.reactions || [])) {
    held.reactions = m.reactions;
    keeper.swap(() => paintReacts(n, held));
   }
  }
  function mergeMessages(messages) {
   if (threadMedia && t.account === "whatsapp") messages = threadMedia.filter(messages);
   if (deletedIds.size) messages = messages.filter(m => !deletedIds.has(m.id));
   messages = albumize(messages);
   for (const m of messages) for (const x of [ m, ...m.items || [] ]) if (Array.isArray(x.reactions)) x.reactions = x.reactions.map(r => ({
    ...r,
    e: emojiShow(r.e)
   }));
   for (const m of messages) {
    if (m.id) messageData.set(m.id, m);
    for (const x of m.items || []) {
     messageData.set(x.id, x);
     albumHead.set(x.id, messageKey(m));
    }
   }
   let reordered = false;
   for (const m of messages) {
    const id = messageKey(m), old = messageNodes.get(id), signature = JSON.stringify(m);
    if (old?._signature === signature) continue;
    if (old && old._soft === softKey(m)) {
     patchMessage(old, m);
     old._signature = signature;
     continue;
    }
    const n = messageNode(m);
    n.dataset.messageId = id;
    n._m = m;
    n._signature = signature;
    n._soft = softKey(m);
    messageNodes.set(id, n);
    if (old) {
     if (old.dataset.timestamp !== n.dataset.timestamp) reordered = true;
     old.replaceWith(n);
    } else {
     body.append(n);
     reordered = true;
     if (chipsAfter && !m.fromMe && (Number(m.timestamp) || 0) > chipsAfter) dropChips();
    }
   }
   if (reordered) syncDates();
   markRuns();
   settleOut();
  }
  function renderMail(value) {
   const signature = JSON.stringify(value);
   if (body._signature === signature) return;
   body._signature = signature;
   body.replaceChildren(el("p", "fn-meta", "From: " + value.name + "\nTo: " + value.to + (value.cc ? "\nCc: " + value.cc : "")), linkify(el("article", "fn-mail"), value.body || "No readable text."));
   for (const a of value.attachments || []) {
    const link = el("a", "fn-btn", a.name);
    link.href = "/api/comms/attachment?account=" + t.account + "&id=" + encodeURIComponent(t.id) + "&part=" + a.part;
    link.target = "_blank";
    link.rel = "noopener";
    link.onclick = e => {
     e.preventDefault();
     download(link.getAttribute("href"));
    };
    body.append(link);
   }
  }
  function appendSourceLink(container) {
   const link = teamsLink(data?.thread?.webUrl || t.webUrl);
   if (!link) return;
   const a = el("a", "fn-btn quiet", "Open in Teams");
   a.href = link;
   a.target = "_blank";
   a.rel = "noopener noreferrer";
   container.append(a);
  }
  function conversationMenu() {
   const {d: d, body: menu} = dialog(t.name);
   if (t.account === "teams") appendSourceLink(menu);
   const follow = btn(flags[t.id]?.follow ? "Stop following up" : "Follow up", async () => {
    try {
     const follow = !flags[t.id]?.follow;
     await post("/api/comms/flags", {
      id: t.id,
      flags: {
       follow: follow
      }
     });
     flagsVersion++;
     flags[t.id] = {
      ...flags[t.id],
      follow: follow
     };
     d.close();
    } catch (e) {
     B.showSnack(e.message);
    }
   }, "quiet");
   menu.append(follow);
   menu.append(btn("Refresh conversation", () => {
    d.close();
    refreshMessages();
   }, "quiet"));
  }
  const refreshState = el("div", "fn-history-status");
  refreshState.setAttribute("role", "status");
  head.append(refreshState);
  let refreshing = null, queuedMessageRefresh = null, didRefresh = false;
  function scrollLatest() {
   if (seq === chatSeq) keeper.toEnd();
  }
  const openedAt = Date.now(), latest = btn("", () => keeper.toEnd(true), "m3-latest");
  let mentionQueue = [];
  const atJump = btn("@", () => {
   const id = mentionQueue.shift();
   if (id) jumpTo(id, atJump);
   paintAt();
  }, "m3-at-jump");
  atJump.setAttribute("aria-label", "Go to the message that mentions you");
  const placeAt = () => {
   const base = Math.max(12, innerHeight - form.getBoundingClientRect().top + 12);
   atJump.style.bottom = base + (latest.classList.contains("show") ? 68 : 0) + "px";
  };
  function paintAt() {
   if (mentionQueue.length) {
    const end = history.getBoundingClientRect().bottom - 40;
    mentionQueue = mentionQueue.filter(id => {
     const node = messageNodes.get(id);
     return !!node && node.getBoundingClientRect().top > end;
    });
   }
   atJump.classList.toggle("show", mentionQueue.length > 0);
   if (mentionQueue.length) placeAt();
  }
  function findMentions(list) {
   const n = Math.min(Number(t.unread) || 0, list.length);
   mentionQueue = n && t.account === "whatsapp" ? list.slice(-n).filter(m => !m.fromMe && m.mentions?.some(x => x.me)).map(messageKey) : [];
   requestAnimationFrame(paintAt);
  }
  latest.setAttribute("aria-label", "Jump to latest");
  latest.append(symbol("chev"));
  if (isChat(t.account) && t.unread > 0) {
   const badge = el("span", "m3-latest-badge", t.unread > 999 ? "999+" : String(t.unread));
   latest.append(badge);
  }
  const placeLatest = () => {
   latest.style.bottom = Math.max(12, innerHeight - form.getBoundingClientRect().top + 12) + "px";
  };
  new ResizeObserver(() => {
   if (latest.classList.contains("show")) placeLatest();
  }).observe(form);
  history.addEventListener("scroll", () => {
   const away = history.scrollHeight - history.scrollTop - history.clientHeight;
   if (away > 400) placeLatest();
   latest.classList.toggle("show", away > 400);
   if (mentionQueue.length || atJump.classList.contains("show")) paintAt();
   if (away < 40 && Date.now() - openedAt > 1500) latest.querySelector(".m3-latest-badge")?.remove();
  }, {
   passive: true
  });
  async function refreshMessages(force = true, quiet = false) {
   if (seq !== chatSeq || !active("external")) return;
   if (refreshing) {
    if (!force) return refreshing;
    return queuedMessageRefresh || (queuedMessageRefresh = refreshing.then(() => {
     queuedMessageRefresh = null;
     return refreshMessages(true, quiet);
    }));
   }
   refreshState.textContent = force && !quiet || !didRefresh ? "Updating…" : "";
   didRefresh = true;
   refreshing = reads.read(messageUrl(), {
    force: force,
    ttl: isChat(t.account) ? 2e4 : 6e4,
    onValue: fresh => {
     if (seq !== chatSeq || !active("external")) return;
     const top = history.scrollTop;
     data = fresh;
     if (isChat(t.account)) {
      keeper.swap(() => mergeMessages(fresh.messages));
      markRead(fresh.messages);
     } else {
      renderMail(fresh);
      history.scrollTop = top;
      markRead([]);
     }
    }
   }).then(() => {
    if (seq === chatSeq && active("external")) refreshState.textContent = "";
   }).catch(e => {
    if (seq === chatSeq && active("external")) refreshState.textContent = "Showing saved conversation. Could not update: " + e.message;
   }).finally(() => refreshing = null);
   return refreshing;
  }
  function scheduleRefresh() {
   clearTimeout(externalPoll);
   if (seq !== chatSeq || !active("external") || !isChat(t.account) || B.metricsPaused?.()) return;
   externalPoll = setTimeout(async () => {
    await refreshMessages(false);
    scheduleRefresh();
   }, 3e4);
  }
  const saved = reads.peek(messageUrl());
  let initialRead;
  try {
   data = saved || await new Promise((resolve, reject) => {
    initialRead = reads.read(messageUrl(), {
     onValue: resolve
    });
    initialRead.catch(reject);
   });
   if (seq !== chatSeq || !active("external")) return;
   body.replaceChildren();
   if (isChat(t.account)) {
    mergeMessages(data.messages);
    var m3Divider = newDivider();
    if (data.hasMore) {
     let cursor = data.nextCursor, before = data.messages[0]?.timestamp;
     const older = btn("Load older messages", async () => {
      older.disabled = true;
      try {
       const olderData = await reads.read(messageUrl() + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "&before=" + before), {
        force: true
       });
       if (seq !== chatSeq) return;
       keeper.swap(() => {
        mergeMessages(olderData.messages);
        cursor = olderData.nextCursor;
        before = olderData.messages[0]?.timestamp || before;
        older.hidden = !olderData.hasMore;
       });
      } catch (e) {
       B.showSnack(e.message);
      } finally {
       older.disabled = false;
      }
     }, "quiet");
     history.insertBefore(older, body);
    }
    markRead(data.messages);
   } else {
    renderMail(data);
    markRead([]);
   }
  } catch (e) {
   err(body, e);
   body.append(btn("Try again", external, "quiet"));
   return;
  }
  if (!isChat(t.account)) {
   for (const [v, l] of [ [ "reply", "Reply to sender" ], [ "reply-all", "Reply all" ] ]) {
    const o = el("option", "", l);
    o.value = v;
    mode.append(o);
   }
   mode.value = draft.mode || "reply";
   form.append(mode);
   mode.onchange = () => {
    draft.mode = mode.value;
    save();
   };
  }
  function attachments() {
   att.replaceChildren();
   for (const a of draft.attachments || []) att.append(btn(a.name + " ×", () => {
    if (draft.intent || busy) return;
    draft.attachments = draft.attachments.filter(x => x.stored !== a.stored);
    save();
    attachments();
   }, "quiet"));
   syncComposer();
  }
  function sizeInput() {
   input.style.height = "auto";
   input.style.height = Math.min(132, Math.max(46, input.scrollHeight)) + "px";
  }
  input.oninput = () => {
   voice?.inputChanged();
   sizeInput();
   save();
   paintDraftState();
   paintChips();
  };
  input.addEventListener("keydown", e => {
   if (e.key === "Escape" && editing) {
    e.preventDefault();
    endEdit();
   }
  });
  const file = el("input");
  file.type = "file";
  file.hidden = true;
  file.onchange = async () => {
   if (!file.files[0] || draft.intent || busy) return;
   lock(true);
   status.textContent = "Uploading attachment…";
   try {
    const fd = new FormData;
    fd.append("file", file.files[0]);
    const a = await api("/api/comms/upload", {
     method: "POST",
     body: fd
    });
    draft.attachments.push(a);
    save();
    attachments();
    status.textContent = "";
   } catch (e) {
    status.textContent = e.message;
   } finally {
    lock(!!draft.intent);
    file.value = "";
   }
  };
  const mediaOn = t.account === "whatsapp" && !!window.KhalfanWaMedia, voiceOn = t.account === "whatsapp" && !!(window.KhalfanWaVoice && window.MediaRecorder && navigator.mediaDevices?.getUserMedia);
  if (t.account !== "teams" && !mediaOn) actions.append(iconBtn("Attach a file", "plus", () => {
   if (!draft.intent && !busy) file.click();
  }, "quiet m3-attach"));
  const field = mediaOn || voiceOn ? el("div", "m3-field") : null;
  if (field) {
   field.append(input);
   actions.append(field, sendGroup);
  } else actions.append(input, sendGroup);
  if (field) field.prepend(quote);
  form.append(aiLabel, ...field ? [] : [ quote ], att, file, actions, status);
  box.append(form);
  if (isChat(t.account)) box.append(latest, atJump);
  quote.after(lp);
  threadSched?.destroy();
  threadSched = t.account === "whatsapp" && window.KhalfanWaSchedule ? KhalfanWaSchedule.mount({
   threadId: t.id,
   host: form,
   snack: B.showSnack
  }) : null;
  if (threadSched) KhalfanWaSchedule.holdToSchedule(send, () => scheduleText(), {
   can: () => canSchedule() && !!input.value.trim()
  });
  function canSchedule() {
   return t.account === "whatsapp" && !!window.KhalfanWaSchedule && !editing && !draft.intent && !busy && canSend;
  }
  async function scheduleText() {
   if (!canSchedule()) return;
   const text = input.value.trim();
   if (!text) {
    B.showSnack("Write a message first, then hold Send to schedule it");
    return;
   }
   const at = await KhalfanWaSchedule.pick({
    name: cleanName(t)
   });
   if (!at || seq !== chatSeq || !canSchedule()) return;
   save();
   const payload = {
    threadId: t.id,
    chatName: cleanName(t),
    at: at,
    quoteId: draft.quoteId || null,
    ...lpPayload(draft.text),
    ...mxOut(draft.text)
   };
   mxClose();
   lock(true);
   try {
    const r = await KhalfanWaSchedule.add(payload);
    draft.text = "";
    draft.mentions = {};
    draft.fromKhalfan = false;
    dropQuote();
    input.value = "";
    save();
    showQuote();
    sizeInput();
    paintDraftState();
    status.textContent = "";
    B.showSnack("Scheduled for " + KhalfanWaSchedule.whenText(r.at));
   } catch (e) {
    status.textContent = e.message;
   } finally {
    lock(false);
   }
  }
  const mxOn = t.account === "whatsapp" && groupish(t) && /@g\.us$/.test(String(t.id || "")), mx = el("div", "m3-mx");
  mx.hidden = true;
  mx.setAttribute("role", "listbox");
  mx.setAttribute("aria-label", "Group members");
  mx.id = "m3-mx-" + seq;
  let mxMembers = null, mxLoading = null, mxFailed = false, mxShown = [], mxSel = 0, mxShut = -1;
  if (!draft.mentions || typeof draft.mentions !== "object") draft.mentions = {};
  if (mxOn) {
   form.insertBefore(mx, actions);
   input.setAttribute("aria-controls", mx.id);
  }
  const mxFold = s => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function mxQuery() {
   if (!mxOn || editing || draft.intent || busy) return null;
   const pos = input.selectionStart;
   if (pos == null || pos !== input.selectionEnd) return null;
   const m = input.value.slice(0, pos).match(/(?:^|[\s(])@([^@\n]{0,40})$/u);
   return m ? {
    at: pos - m[1].length - 1,
    end: pos,
    q: m[1]
   } : null;
  }
  function mxLoad() {
   if (mxMembers || mxLoading) return;
   mxLoading = api("/api/comms/wa-members?id=" + encodeURIComponent(t.id)).then(d => {
    mxMembers = Array.isArray(d?.members) ? d.members : [];
   }).catch(() => {
    mxFailed = true;
   }).finally(() => {
    mxLoading = null;
    if (seq === chatSeq) mxPaint();
   });
  }
  function mxClose() {
   if (mx.hidden) return;
   mx.hidden = true;
   mx.replaceChildren();
   mxShown = [];
   input.removeAttribute("aria-activedescendant");
   input.setAttribute("aria-expanded", "false");
  }
  function mxMatch(q) {
   const words = mxFold(q).trim().split(/\s+/).filter(Boolean), digits = q.replace(/\D/g, "");
   if (!words.length) return mxMembers.slice(0, 60);
   return mxMembers.filter(m => {
    const parts = mxFold(m.name).split(/[\s.,'’()-]+/).filter(Boolean);
    return words.every((w, i) => parts.some(p => i === words.length - 1 ? p.startsWith(w) : p === w || p.startsWith(w))) || digits.length >= 3 && words.length === 1 && m.number.replace(/\D/g, "").includes(digits);
   }).slice(0, 60);
  }
  function mxRow(m, i) {
   const b = el("button", "m3-mx-row" + (i === mxSel ? " on" : ""));
   b.type = "button";
   b.id = mx.id + "-" + i;
   b.setAttribute("role", "option");
   b.setAttribute("aria-selected", String(i === mxSel));
   const a = avatarFor({
    account: "whatsapp",
    id: m.id,
    avatar: m.avatar
   }, m.name), col = el("span", "m3-mx-col"), name = el("span", "m3-mx-name", m.name);
   name.dir = "auto";
   col.append(name);
   if (m.number && m.number !== m.name) col.append(el("span", "m3-mx-sub", m.saved ? m.number : "~ " + m.number));
   b.append(a, col);
   if (m.admin) b.append(el("span", "m3-mx-admin", "Group admin"));
   b.addEventListener("pointerdown", e => e.preventDefault());
   b.onclick = () => mxPick(m);
   return b;
  }
  function mxPaint() {
   const q = mxQuery();
   if (!q || q.at === mxShut) {
    mxClose();
    return;
   }
   if (!mxMembers) {
    const failed = mxFailed;
    if (failed) {
     mxFailed = false;
     mxShut = q.at;
    } else mxLoad();
    mx.hidden = false;
    input.setAttribute("aria-expanded", "true");
    mx.replaceChildren(el("div", "m3-mx-note", failed ? "Could not load the group members. Type @ again to try again." : "Loading group members…"));
    return;
   }
   const list = mxMatch(q.q);
   if (!list.length && /\s/.test(q.q)) {
    mxClose();
    return;
   }
   mxShown = list;
   mxSel = Math.min(mxSel, Math.max(0, list.length - 1));
   mx.hidden = false;
   input.setAttribute("aria-expanded", "true");
   mx.replaceChildren(...list.length ? list.map(mxRow) : [ el("div", "m3-mx-note", 'No member matches "' + q.q + '"') ]);
   if (list.length) {
    input.setAttribute("aria-activedescendant", mx.id + "-" + mxSel);
    mx.querySelector(".on")?.scrollIntoView({
     block: "nearest"
    });
   }
  }
  function mxPick(m) {
   const q = mxQuery();
   if (!q) return mxClose();
   const ins = "@" + m.name + " ", v = input.value;
   input.value = v.slice(0, q.at) + ins + v.slice(q.end);
   const caret = q.at + ins.length;
   try {
    input.setSelectionRange(caret, caret);
   } catch {}
   draft.mentions[m.name] = m.id;
   mxSel = 0;
   mxClose();
   save();
   sizeInput();
   paintDraftState();
   input.focus();
  }
  function mxOut(text) {
   const out = {
    body: text
   };
   if (!mxOn) return out;
   const ids = [];
   let body = text;
   for (const [name, id] of Object.entries(draft.mentions || {}).sort((a, b) => b[0].length - a[0].length)) {
    if (typeof id !== "string" || !/^\d{5,20}@(c\.us|lid)$/.test(id)) continue;
    const re = new RegExp("@" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{N}_])", "gu");
    if (!re.test(body)) continue;
    body = body.replace(re, "@" + id.split("@")[0]);
    ids.push(id);
   }
   return ids.length ? {
    body: body,
    mentions: ids
   } : out;
  }
  if (mxOn) {
   input.addEventListener("input", () => {
    mxSel = 0;
    const q = mxQuery();
    if (!q || q.at !== mxShut) mxShut = -1;
    mxPaint();
   });
   input.addEventListener("click", mxPaint);
   input.addEventListener("blur", () => setTimeout(() => {
    if (document.activeElement !== input) mxClose();
   }, 150));
   input.addEventListener("keyup", e => {
    if ([ "ArrowLeft", "ArrowRight", "Home", "End" ].includes(e.key)) mxPaint();
   });
   input.addEventListener("keydown", e => {
    if (mx.hidden || e.isComposing) return;
    const n = mxShown.length;
    if (e.key === "Escape") {
     e.preventDefault();
     e.stopImmediatePropagation();
     mxShut = mxQuery()?.at ?? -1;
     mxClose();
    } else if (n && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
     e.preventDefault();
     mxSel = (mxSel + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
     mxPaint();
    } else if (n && (e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
     e.preventDefault();
     e.stopImmediatePropagation();
     mxPick(mxShown[mxSel]);
    }
   }, {
    capture: true
   });
  }
  if (mediaOn) threadMedia?.attach({
   avatar: () => avatarFor(t, cleanName(t)),
   field: field,
   form: form,
   input: input,
   takeText: () => {
    const v = input.value.trim();
    if (!v || draft.intent || busy) return "";
    input.value = "";
    draft.text = "";
    draft.fromKhalfan = false;
    save();
    sizeInput();
    paintDraftState();
    return v;
   },
   restoreText: v => {
    if (input.value.trim()) return;
    input.value = v;
    save();
    sizeInput();
    paintDraftState();
   },
   quote: () => draft.quoteId || null,
   clearQuote: () => {
    dropQuote();
    save();
    showQuote();
   },
   locked: () => !canSend
  });
  threadVoice?.destroy();
  threadVoice = voice = field && voiceOn ? KhalfanWaVoice.create({
   form: form,
   actions: actions,
   field: field,
   input: input,
   sendGroup: sendGroup,
   draft: draft,
   save: save,
   api: api,
   post: post,
   name: cleanName(t),
   send: sendVoiceNote,
   snack: B.showSnack,
   del: stored => api("/api/comms/voice/" + stored, {
    method: "DELETE"
   }).catch(() => {}),
   locked: () => busy || !!draft.intent || !canSend,
   alive: () => seq === chatSeq,
   setText: v => {
    input.value = v;
    sizeInput();
    save();
    paintDraftState();
   },
   pauseOthers: me => document.querySelectorAll(".m3-voice.playing,.m3-vn-card.playing").forEach(x => {
    if (x !== me) x._pause?.();
   })
  }) : null;
  attachments();
  sizeInput();
  paintDraftState();
  if (pendingShare && pendingShare.id === t.id) {
   const s = pendingShare;
   pendingShare = null;
   if (s.text) {
    input.value = input.value.trim() ? input.value.replace(/\s+$/, "") + "\n" + s.text : s.text;
    save();
    sizeInput();
    paintDraftState();
   }
   if (s.files.length) {
    if (threadMedia?.open) threadMedia.open(s.files, "media"); else s.notes.unshift("Photos and files cannot be sent from here");
   }
   if (s.notes.length) B.showSnack(s.notes.join(". "));
   if (!s.files.length && s.text) input.focus();
  }
  send.disabled = !canSend;
  if ([ "work", "teams" ].includes(t.account)) {
   if (!draft.intent) status.textContent = "Checking connection…";
   reads.read("/api/comms/accounts", {
    ttl: 3e4
   }).then(c => {
    if (seq !== chatSeq) return;
    canSend = !!c[t.account]?.send;
    send.disabled = !!draft.intent || busy || !canSend;
    if (!draft.intent && !busy) {
     status.textContent = "";
     if (!canSend) showReadOnly();
    }
   }).catch(() => {
    if (seq === chatSeq && !draft.intent) status.textContent = "Could not check sending. Reopen this conversation to try again.";
   });
  }
  async function sendVoiceNote(a) {
   if (draft.intent || busy || !canSend) return null;
   save();
   lock(true);
   status.textContent = "Sending voice note…";
   const payload = {
    account: t.account,
    threadId: t.id,
    body: "",
    mode: draft.mode,
    quoteId: draft.quoteId,
    attachments: [ a ]
   };
   try {
    await post("/api/comms/prepare", payload);
    draft.intent = crypto.randomUUID();
    draft.pendingPayload = payload;
    save();
    const r = await post("/api/comms/send", {
     ...payload,
     intentId: draft.intent
    }, {
     "X-Khalfan-Send": "user"
    });
    finish(r);
    if (r.status === "failed") status.textContent = "";
    return r;
   } catch (e) {
    if (draft.intent) {
     status.textContent = e.message;
     status.append(btn("Check send status", checkIntent, "quiet"));
    } else {
     status.textContent = "";
     lock(false);
    }
    return {
     status: "failed",
     error: e.message
    };
   }
  }
  async function checkIntent() {
   if (!draft.intent) return;
   lock(true);
   status.textContent = "Checking send status…";
   try {
    finish(await api("/api/comms/send/" + draft.intent + "?reconcile=1", {
     signal: AbortSignal.timeout(8e4)
    }));
   } catch (e) {
    status.textContent = e.message;
    status.append(btn("Check again", checkIntent, "quiet"));
   }
  }
  function clearConfirmedDraft() {
   if (intentState !== "unknown") return;
   draft.intent = null;
   draft.pendingPayload = null;
   dropQuote();
   draft.text = "";
   draft.attachments = [];
   input.value = "";
   voice?.sent();
   save();
   attachments();
   showQuote();
   sizeInput();
   lock(false);
   status.replaceChildren(el("span", "", "Draft cleared after your confirmation."));
  }
  function releaseUnknown() {
   if (intentState !== "unknown") return;
   if (!confirm("Check the source app first. Sending again may create a duplicate. Have you checked that this message was not sent?")) return;
   draft.intent = null;
   draft.pendingPayload = null;
   save();
   lock(false);
   status.textContent = "Draft ready. Press Send only if you want to send again.";
  }
  function finish(r) {
   status.replaceChildren();
   status.classList.remove("fn-sent");
   intentState = r.status;
   if (r.status === "sent") {
    invalidateChat(t.account, t.id);
    voice?.sent();
    status.textContent = "Sent · " + stamp(Date.now()) + (r.refused?.length ? " · Not delivered to: " + r.refused.join(", ") : "");
    status.classList.add("fn-sent");
    draft.intent = null;
    draft.pendingPayload = null;
    dropQuote();
    draft.text = "";
    draft.attachments = [];
    draft.mentions = {};
    draft.fromKhalfan = false;
    if (remindAfterSend) {
     remindAfterSend = false;
     post("/api/reminders", {
      text: "Check whether " + cleanName(t) + " replied",
      at: new Date(Date.now() + 2 * 864e5).toISOString()
     }).then(() => B.showSnack("Sent. I will remind you in 2 days.")).catch(() => {});
     post("/api/comms/flags", {
      id: t.id,
      flags: {
       follow: true
      }
     }).then(() => {
      flagsVersion++;
      flags[t.id] = {
       ...flags[t.id] || {},
       follow: true
      };
     }).catch(() => {});
    }
    input.value = "";
    save();
    attachments();
    showQuote();
    sizeInput();
    lock(false);
    dropChips();
    if (seq === chatSeq && isChat(t.account)) {
     if (r.message) mergeMessages([ r.message ]);
     scrollLatest();
     refreshMessages();
    }
   } else if (r.status === "failed") {
    remindAfterSend = false;
    status.textContent = r.error || "Could not send";
    draft.intent = null;
    draft.pendingPayload = null;
    save();
    lock(false);
   } else if (r.status === "not_found") {
    status.textContent = "This send is not recorded yet. Retry uses the same send ID.";
    lock(true);
    status.append(btn("Retry this send", async () => {
     try {
      finish(await post("/api/comms/send", {
       ...draft.pendingPayload,
       intentId: draft.intent
      }, {
       "X-Khalfan-Send": "user"
      }));
     } catch (e) {
      status.textContent = e.message;
      status.append(btn("Check again", checkIntent, "quiet"));
     }
    }, "quiet"));
   } else if (r.status === "sending") {
    status.textContent = "Still sending. Your draft is protected.";
    status.append(btn("Check status", checkIntent, "quiet"));
    lock(true);
    setTimeout(() => {
     if (seq === chatSeq && draft.intent && intentState === "sending") checkIntent();
    }, 2500);
   } else {
    status.textContent = r.error || "Send not confirmed. Check before sending again.";
    if (t.account === "teams") {
     appendSourceLink(status);
     status.append(btn("Refresh conversation", refreshMessages, "quiet"));
    } else status.append(btn("Check again", checkIntent, "quiet"));
    if (r.status === "unknown") status.append(btn("It was sent · Clear draft", clearConfirmedDraft, "quiet"), btn("I checked: not sent", releaseUnknown, "quiet"));
    lock(true);
   }
  }
  function keepOut() {
   try {
    const live = outbox.filter(o => o.state !== "sent").map(({intent: intent, payload: payload, text: text, at: at, state: state, error: error}) => ({
     intent: intent,
     payload: payload,
     text: text,
     at: at,
     state: state,
     error: error
    }));
    if (live.length) localStorage.setItem(outKey, JSON.stringify(live)); else localStorage.removeItem(outKey);
   } catch {}
  }
  function paintOut(o) {
   if (!textBox || seq !== chatSeq) return;
   const n = messageNode({
    fromMe: true,
    type: "chat",
    body: o.text || o.payload.body || "",
    timestamp: o.at
   });
   n.classList.add("wa-pending");
   n.dataset.intent = o.intent;
   const meta = n.querySelector(":scope>span.fn-meta");
   if (o.state === "sending") {
    const c = el("span", "m3-ticks wa-clock");
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", "Sending");
    c.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2"/></svg>';
    meta?.append(c);
   } else if (o.state === "sent") meta?.append(ticks(1)); else {
    n.classList.add("wa-not-sent");
    const row = el("div", "wa-pending-row");
    row.append(el("span", "wa-pending-why", o.error || (o.state === "failed" ? "Not sent" : "Send not confirmed")));
    if (o.state === "failed") row.append(btn("Retry", () => retryOut(o), "m3-link"), btn("Delete", () => dropOut(o), "m3-link")); else row.append(btn("Check", () => checkOut(o), "m3-link"), btn("It was sent", () => dropOut(o), "m3-link"), btn("Send again", () => {
     if (confirm("Check WhatsApp first. Sending again may create a duplicate. Send it again?")) retryOut(o);
    }, "m3-link"));
    n.append(row);
   }
   const old = outNodes.get(o.intent);
   outNodes.set(o.intent, n);
   keeper.swap(() => {
    if (old?.isConnected) old.replaceWith(n); else textBox.append(n);
   });
  }
  function dropOut(o) {
   outbox = outbox.filter(x => x !== o);
   const n = outNodes.get(o.intent);
   outNodes.delete(o.intent);
   if (n) keeper.swap(() => n.remove());
   keepOut();
  }
  function settleOut() {
   if (!textBox || !outbox.length) return;
   const gone = outbox.filter(o => o.state === "sent" && (o.messageId && messageNodes.has(o.messageId) || Date.now() - (o.doneAt || 0) > 2e4));
   if (gone.length) {
    outbox = outbox.filter(o => !gone.includes(o));
    keeper.swap(() => {
     for (const o of gone) {
      outNodes.get(o.intent)?.remove();
      outNodes.delete(o.intent);
     }
    });
    keepOut();
   }
   if (outbox.some(o => o.state === "sent")) setTimeout(() => {
    if (seq === chatSeq) settleOut();
   }, 21e3);
  }
  function applyOut(o, r) {
   if (seq !== chatSeq) return;
   if (r.status === "sent") {
    o.state = "sent";
    o.error = null;
    o.messageId = r.messageId || null;
    o.doneAt = Date.now();
    keepOut();
    paintOut(o);
    settleOut();
    if (o.messageId && messageNodes.has(o.messageId)) return;
    refreshMessages();
    return;
   }
   if (r.status === "sending") {
    o.state = "sending";
    keepOut();
    o.checks = (o.checks || 0) + 1;
    if (o.checks < 6) setTimeout(() => {
     if (seq === chatSeq && o.state === "sending") checkOut(o);
    }, 2500); else {
     o.state = "unknown";
     o.error = "Still sending. Check again in a moment.";
     keepOut();
     paintOut(o);
    }
    return;
   }
   o.state = r.status === "failed" || r.status === "not_found" ? "failed" : "unknown";
   o.error = r.error || (o.state === "failed" ? "Not sent" : "Send not confirmed. Check WhatsApp before you send again.");
   keepOut();
   paintOut(o);
  }
  async function deliver(o) {
   try {
    applyOut(o, await post("/api/comms/send", {
     ...o.payload,
     intentId: o.intent
    }, {
     "X-Khalfan-Send": "user"
    }));
   } catch (e) {
    applyOut(o, {
     status: "unknown",
     error: e.message
    });
   }
  }
  async function checkOut(o) {
   try {
    applyOut(o, await api("/api/comms/send/" + o.intent + "?reconcile=1", {
     signal: AbortSignal.timeout(8e4)
    }));
   } catch (e) {
    applyOut(o, {
     status: "unknown",
     error: e.message
    });
   }
  }
  function retryOut(o) {
   const old = o.intent, n = outNodes.get(old);
   outNodes.delete(old);
   o.intent = crypto.randomUUID();
   o.state = "sending";
   o.error = null;
   o.checks = 0;
   if (n) outNodes.set(o.intent, n);
   keepOut();
   paintOut(o);
   outChain = outChain.then(() => deliver(o));
  }
  form.onsubmit = async e => {
   e.preventDefault();
   if (editing) return saveEdit();
   if (draft.intent) return checkIntent();
   if (busy || !canSend || !input.value.trim()) return;
   if (textBox && !(draft.attachments || []).length && !remindAfterSend) {
    save();
    const text = draft.text, o = {
     intent: crypto.randomUUID(),
     text: text,
     at: Date.now(),
     state: "sending",
     payload: {
      account: t.account,
      threadId: t.id,
      body: text,
      mode: draft.mode,
      quoteId: draft.quoteId,
      attachments: [],
      ...lpPayload(text),
      ...mxOut(text)
     }
    };
    mxClose();
    outbox.push(o);
    keepOut();
    dropQuote();
    draft.text = "";
    draft.mentions = {};
    draft.fromKhalfan = false;
    input.value = "";
    save();
    showQuote();
    sizeInput();
    paintDraftState();
    dropChips();
    status.replaceChildren();
    status.classList.remove("fn-sent");
    paintOut(o);
    keeper.toEnd();
    input.focus({
     preventScroll: true
    });
    outChain = outChain.then(() => deliver(o));
    return;
   }
   save();
   lock(true);
   status.textContent = "Checking recipients…";
   const payload = {
    account: t.account,
    threadId: t.id,
    body: draft.text,
    mode: draft.mode,
    quoteId: draft.quoteId,
    attachments: draft.attachments,
    ...lpPayload(draft.text),
    ...(draft.attachments || []).length ? {} : mxOut(draft.text)
   };
   mxClose();
   try {
    const prepared = await post("/api/comms/prepare", payload);
    if (!isChat(t.account) && !confirm("Send from " + (t.from || (t.account === "gmail" ? "your Gmail account" : "your work account")) + " to " + [ ...prepared.to, ...prepared.cc ].join(", ") + "?")) {
     lock(false);
     status.textContent = "Draft saved";
     return;
    }
    draft.intent = crypto.randomUUID();
    draft.pendingPayload = payload;
    save();
    status.textContent = "Sending…";
    finish(await post("/api/comms/send", {
     ...payload,
     intentId: draft.intent
    }, {
     "X-Khalfan-Send": "user"
    }));
   } catch (e) {
    status.textContent = e.message;
    if (draft.intent) {
     status.append(btn("Check send status", checkIntent, "quiet"));
    } else lock(false);
   }
  };
  showQuote();
  if (draft.intent) checkIntent();
  for (const o of outbox) {
   paintOut(o);
   if (o.state !== "failed") checkOut(o);
  }
  externalRefresh = async (live = false) => {
   await refreshMessages(live, live);
   scheduleRefresh();
  };
  syncLive();
  if (saved || initialRead) void refreshMessages(false);
  scheduleRefresh();
  if (isChat(t.account)) {
   keeper.open(typeof m3Divider !== "undefined" ? m3Divider : null);
   findMentions(data?.messages || []);
  }
  void suggestReplies();
 }
 async function privateHelp(t, preset = "") {
  const {d: d, body: body} = dialog("Ask Khalfan");
  d.classList.add("m3-ask-sheet");
  const h = d.querySelector(".fn-dialog-head h2"), badge = el("span", "m3-sunny");
  badge.append(symbol("spark"));
  h?.prepend(badge);
  const sub = el("p", "m3-ask-sub");
  sub.append(symbol("lock"), el("span", "", "Only you see this. Nothing is sent to " + cleanName(t) + "."));
  const quick = el("div", "m3-ask-quick"), past = el("div", "m3-ask-past"), hist = el("div", "m3-ask-hist"), status = el("p", "fn-status"), row = el("div", "m3-ask-row"), input = el("textarea", "m3-ask-input");
  quick.setAttribute("role", "group");
  quick.setAttribute("aria-label", "Quick actions");
  input.rows = 1;
  input.placeholder = "Ask anything about this chat";
  input.setAttribute("aria-label", "Ask Khalfan privately");
  input.dir = "auto";
  const sendBtn = iconBtn("Ask", "send", () => ask(input.value), "primary m3-send");
  row.append(input, sendBtn);
  const lockAll = on => {
   sendBtn.disabled = on;
   quick.querySelectorAll("button").forEach(b => b.disabled = on);
  };
  async function ask(text) {
   text = String(text || "").trim();
   if (!text) return;
   lockAll(true);
   hist.append(el("div", "fn-help-message user", text));
   input.value = "";
   input.style.height = "";
   status.textContent = "Khalfan is reading the conversation…";
   const token = helpSeq;
   try {
    const r = await post("/api/comms/help", {
     account: t.account,
     id: t.id,
     text: text
    });
    if (!d.open || token !== helpSeq) return;
    answer(hist, r);
    status.textContent = "";
   } catch (e) {
    status.textContent = e.message;
   } finally {
    lockAll(false);
   }
  }
  function answer(box, r) {
   const msg = el("div", "fn-help-message", r.message || "");
   msg.dir = "auto";
   if (r.message) box.append(msg);
   if (r.draft) {
    const card = el("div", "m3-draft-card"), head = el("div", "m3-draft-head"), src = el("span", "m3-src src-" + t.account);
    src.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + (GLYPH[t.account] || "") + "</svg>";
    head.append(src, el("span", "", "Draft to " + cleanName(t) + " · " + accountName(t.account)));
    const text = el("p", "m3-draft-text", r.draft);
    text.dir = "auto";
    const variants = el("div", "m3-group m3-variants");
    variants.setAttribute("role", "group");
    variants.setAttribute("aria-label", "Change the draft");
    for (const [l, p] of [ [ "Shorter", "Make that draft shorter." ], [ "Warmer", "Make that draft warmer." ], [ "In Arabic", "Write that draft in Arabic." ] ]) {
     const v = el("button", "m3-seg");
     v.type = "button";
     v.append(el("span", "", l));
     v.onclick = () => ask(p);
     variants.append(v);
    }
    const actions = el("div", "m3-draft-actions");
    actions.append(btn("Use as draft", () => useDraft(r.draft), "m3-btn m3-filled m3-big"), btn("Copy", () => navigator.clipboard?.writeText(r.draft).then(() => B.showSnack("Copied")).catch(() => B.showSnack("Copy is not available here")), "m3-btn m3-tonal m3-big"));
    card.append(head, text, variants, actions);
    box.append(card);
   }
   (box.lastElementChild || box).scrollIntoView({
    block: "nearest"
   });
  }
  function useDraft(text) {
   const current = loadDraft(t);
   if (current.intent) {
    status.textContent = "Resolve your pending send first.";
    return;
   }
   if (current.text && current.text !== text && !confirm("Replace your saved reply to " + cleanName(t) + " with this draft?")) return;
   current.text = text;
   current.fromKhalfan = true;
   localStorage.setItem(draftKey(t), JSON.stringify(current));
   d.close();
   if (selected?.id === t.id) external();
  }
  for (const [label, text] of [ [ "Summarize", "Summarize this conversation in a few lines." ], [ "Draft a reply", "Draft a reply for me in my usual style." ], [ "What do they need from me?", "What does " + cleanName(t) + " need from me, if anything?" ], [ "Translate", "Translate the latest messages into English." ] ]) quick.append(btn(label, () => ask(text), "m3-chip-ai"));
  input.addEventListener("input", () => {
   input.style.height = "auto";
   input.style.height = Math.min(120, input.scrollHeight) + "px";
  });
  input.addEventListener("keydown", e => {
   if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    ask(input.value);
   }
  });
  body.append(sub, quick, past, hist, status, row);
  if (preset) {
   input.value = preset + "\n";
   input.dispatchEvent(new Event("input"));
   setTimeout(() => {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
   }, 60);
  }
  try {
   const prior = await api("/api/comms/help?id=" + encodeURIComponent(t.account + ":" + t.id));
   if (d.open) for (const m of prior.slice(-4)) {
    if (m.role === "user") {
     const u = el("div", "fn-help-message user", m.text);
     u.dir = "auto";
     past.append(u);
    } else answer(past, {
     message: m.text,
     draft: m.draft
    });
   }
  } catch {}
 }
 function newEmail() {
  const {d: d, body: body} = dialog("New email");
  const key = "fn-new-email-draft";
  let draft;
  try {
   draft = JSON.parse(localStorage.getItem(key)) || {};
  } catch {
   draft = {};
  }
  const account = el("select", "fn-input");
  account.setAttribute("aria-label", "Sending account");
  for (const [k, l] of [ [ "gmail", "Gmail" ], [ "work", "Work email" ] ]) {
   const o = el("option", "", l);
   o.value = k;
   account.append(o);
  }
  const to = el("input", "fn-input"), cc = el("input", "fn-input"), subject = el("input", "fn-input"), text = el("textarea", "fn-input"), status = el("p", "fn-status");
  to.placeholder = "To";
  to.setAttribute("aria-label", "Recipient email");
  cc.placeholder = "Cc (optional)";
  cc.setAttribute("aria-label", "Cc recipients");
  subject.placeholder = "Subject";
  subject.setAttribute("aria-label", "Email subject");
  text.placeholder = "Message";
  text.setAttribute("aria-label", "Email message");
  account.value = draft.account || "gmail";
  to.value = draft.to || "";
  cc.value = draft.cc || "";
  subject.value = draft.subject || "";
  text.value = draft.body || "";
  const fields = [ account, to, cc, subject, text ];
  function save() {
   draft = {
    ...draft,
    account: account.value,
    to: to.value,
    cc: cc.value,
    subject: subject.value,
    body: text.value,
    mode: "new"
   };
   localStorage.setItem(key, JSON.stringify(draft));
  }
  fields.forEach(n => n.oninput = save);
  const send = btn("Send email", sendNow, "primary");
  function lock(yes) {
   fields.forEach(n => n.disabled = yes);
   send.disabled = yes;
  }
  function result(r) {
   status.replaceChildren();
   if (r.status === "sent") {
    draft = {};
    localStorage.removeItem(key);
    text.value = "";
    status.textContent = "Sent" + (r.refused?.length ? " · Not delivered to: " + r.refused.join(", ") : "");
    lock(false);
   } else if (r.status === "failed") {
    draft.intentId = null;
    save();
    status.textContent = r.error || "Could not send";
    lock(false);
   } else if (r.status === "sending") {
    status.textContent = "Still sending. Your draft is protected.";
    lock(true);
    status.append(btn("Check status", check, "quiet"));
    setTimeout(() => {
     if (d.open && draft.intentId) check();
    }, 2500);
   } else {
    status.textContent = r.error || "Send not confirmed. Check before sending again.";
    status.append(btn("Check status", check, "quiet"));
    if (r.status === "unknown") status.append(btn("I checked: not sent", () => {
     if (!confirm("Check your Sent folder first. Sending again may create a duplicate. Continue only if it was not sent.")) return;
     draft.intentId = null;
     save();
     lock(false);
     status.textContent = "Draft ready to send again.";
    }, "quiet"));
    if (r.status === "not_found") status.append(btn("Retry same send", async () => {
     try {
      result(await post("/api/comms/send", draft, {
       "X-Khalfan-Send": "user"
      }));
     } catch (e) {
      status.textContent = e.message;
     }
    }, "quiet"));
   }
  }
  async function check() {
   lock(true);
   status.textContent = "Checking send status…";
   try {
    result(await api("/api/comms/send/" + draft.intentId + "?reconcile=1", {
     signal: AbortSignal.timeout(8e4)
    }));
   } catch (e) {
    status.textContent = e.message;
    status.append(btn("Check again", check, "quiet"));
   }
  }
  async function sendNow() {
   save();
   lock(true);
   status.textContent = "Checking recipients…";
   try {
    const prepared = await post("/api/comms/prepare", draft);
    if (!confirm("Send from " + account.options[account.selectedIndex].text + " to " + [ ...prepared.to, ...prepared.cc ].join(", ") + "?")) {
     lock(false);
     status.textContent = "Draft saved";
     return;
    }
    draft.intentId = crypto.randomUUID();
    save();
    status.textContent = "Sending…";
    result(await post("/api/comms/send", draft, {
     "X-Khalfan-Send": "user"
    }));
   } catch (e) {
    status.textContent = e.message;
    if (draft.intentId) status.append(btn("Check status", check, "quiet")); else lock(false);
   }
  }
  body.append(account, to, cc, subject, text, send, status);
  reads.read("/api/comms/accounts", {
   ttl: 3e4
  }).then(c => {
   if (!c.work?.send) {
    account.querySelector("option[value=work]").disabled = true;
    if (account.value === "work" && !draft.intentId) {
     lock(true);
     status.textContent = "Work email sending needs Microsoft permission. Your draft is saved.";
    }
   }
  }).catch(() => {});
  if (draft.intentId) check();
 }
 function newTeamsChat() {
  const {d: d, body: body} = dialog("New Teams chat"), recipient = el("input", "fn-input"), status = el("p", "fn-status"), suggestions = el("datalist");
  suggestions.id = "fn-teams-contacts";
  recipient.setAttribute("list", suggestions.id);
  recipient.type = "email";
  recipient.placeholder = "Work email address";
  recipient.setAttribute("aria-label", "Teams recipient");
  recipient.value = localStorage.getItem("fn-teams-recipient") || "";
  recipient.oninput = () => localStorage.setItem("fn-teams-recipient", recipient.value);
  const start = btn("Open chat", async () => {
   if (!recipient.value.trim() || !recipient.reportValidity()) return;
   start.disabled = true;
   recipient.disabled = true;
   status.textContent = "Opening Teams chat…";
   try {
    const r = await post("/api/comms/teams/chat", {
     recipient: recipient.value.trim()
    }, {
     "X-Khalfan-Send": "user"
    });
    localStorage.removeItem("fn-teams-recipient");
    if (d.open) {
     d.close();
     openThread(r.thread);
    }
   } catch (e) {
    status.textContent = e.message;
   } finally {
    start.disabled = false;
    recipient.disabled = false;
   }
  }, "primary");
  body.append(el("p", "fn-muted", "Start a conversation using their Microsoft work email."), recipient, suggestions, start, status);
  reads.read("/api/comms/teams/contacts", {
   ttl: 3e5
  }).then(r => {
   if (!d.open) return;
   for (const c of r.contacts) {
    if (!c.email) continue;
    const o = el("option", "", c.name);
    o.value = c.email;
    suggestions.append(o);
   }
  }).catch(() => {});
 }
 async function connectionSettings() {
  const box = $("scr-set"), section = el("section", "fn-section");
  section.append(el("h2", "", "Connections"), el("p", "fn-note", "Topics adapt nightly at 04:30. Unused topics archive automatically; restore them any time."));
  box.append(section);
  try {
   const accounts = await reads.read("/api/comms/accounts", {
    ttl: 3e4
   });
   for (const [name, c] of Object.entries(accounts)) {
    const row = el("div", "fn-row");
    row.append(el("div", "fn-row-title", accountName(name)), el("div", "fn-row-detail", c.send ? "Reading and sending available" : c.read ? "Reading available · sending needs permission" : "Disconnected"));
    section.append(row);
   }
  } catch (e) {
   section.append(el("p", "fn-notice", e.message));
  }
 }
 function resumeReads() {
  syncLive();
  if (active("inbox")) {
   void inboxRefresh?.();
   void inboxLive?.();
  }
  if (active("external")) {
   if (externalRefresh) void externalRefresh(!!liveThread); else void external();
  } else if (active("you")) {
   sectionScroll[topicId] = $("content").scrollTop;
   void you();
  } else if (active("archive")) void archive();
 }
 document.addEventListener("visibilitychange", () => {
  clearTimeout(inboxPoll);
  clearTimeout(externalPoll);
  if (!document.hidden) resumeReads(); else syncLive();
 });
 window.addEventListener("online", resumeReads);
 window.Capacitor?.Plugins?.App?.addListener("appStateChange", ({isActive: isActive}) => {
  nativePaused = !isActive;
  if (!isActive) topicSwipe.cancel();
  clearTimeout(inboxPoll);
  clearTimeout(externalPoll);
  if (isActive) resumeReads(); else syncLive();
 })?.catch?.(() => {});
 for (const s of [ $("content"), $("scr-inbox") ]) s.addEventListener("scroll", () => {
  if (!active("inbox")) return;
  const f = $("scr-inbox").querySelector(".m3-fab");
  if (f) f.classList.toggle("mini", listScroller().scrollTop > 48);
 }, {
  passive: true
 });
 return {
  you: you,
  leaveInbox: () => {
   inboxScroll[account] = listScroller().scrollTop;
   clearTimeout(inboxPoll);
   inboxRefresh = null;
   inboxLive = null;
   needsRefresh = null;
   listSeq++;
   listOn = false;
  },
  listOn: () => listOn,
  markOpen: markOpen,
  leaveYou: () => {
   topicSwipe.cancel();
   youSeq++;
   sectionScroll[topicId] = $("content").scrollTop;
   widgets.leave();
  },
  archive: archive,
  builder: builder,
  inbox: inbox,
  external: external,
  settings: connectionSettings,
  leave: keepList => {
   stopVideos();
   document.querySelector(".m3-gal")?._close?.(true);
   document.querySelector(".m3-actions")?._close?.({
    keep: true
   });
   clearTimeout(externalPoll);
   externalRefresh = null;
   liveThread = null;
   threadKeeper?.stop();
   threadKeeper = null;
   threadVoice?.interrupt("thread");
   threadVoice?.destroy();
   threadVoice = null;
   threadMedia?.destroy();
   threadMedia = null;
   document.body.classList.remove("fn-dock-hidden");
   chatSeq++;
   if (!keepList) {
    listSeq++;
    listOn = false;
   }
  },
  openThread: openThread,
  task: id => {
   widgets.openTask(String(id));
  },
  topic: openTopic,
  shareTo: shareTo
 };
 function openTopic(id) {
  topicId = id;
  if (!model?.topics.some(t => t.id === id)) {
   model = null;
   localStorage.removeItem("fn-you-cache");
   reads.invalidate(key => key === "/api/you");
  }
  if (document.body.dataset.screen === "you") you(true); else B.switchTab("you");
 }
};
