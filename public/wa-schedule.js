(() => {
 const MIN = 10 * 6e4, MAX = 14 * 864e5, DAY = 864e5;
 const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
 const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>';
 const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
 const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 };
 const btn = (cls, label, html, text) => {
  const b = el("button", cls);
  b.type = "button";
  b.setAttribute("aria-label", label);
  if (html) b.insertAdjacentHTML("beforeend", html);
  if (text) b.append(el("span", "", text));
  return b;
 };
 const pad = n => String(n).padStart(2, "0");
 const startOf = ms => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
 };
 const dayLabel = (ms, now = Date.now()) => {
  const k = Math.round((startOf(ms) - startOf(now)) / DAY);
  return k === 0 ? "Today" : k === 1 ? "Tomorrow" : new Date(ms).toLocaleDateString("en-GB", {
   weekday: "short",
   day: "numeric",
   month: "short"
  });
 };
 const timeText = ms => {
  const d = new Date(ms);
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
 };
 const whenText = ms => dayLabel(ms).replace(/^T(oday|omorrow)$/, "t$1") + ", " + timeText(ms);
 const CSS = `\n.wa-sch-sheet{border:0;padding:0;margin:auto auto 0;width:min(560px,100%);max-width:100%;max-height:92dvh;border-radius:28px 28px 0 0;background:var(--m3-sc,var(--surf));color:var(--tx);box-sizing:border-box;overflow:auto;padding-bottom:env(safe-area-inset-bottom)}\n.wa-sch-sheet::backdrop{background:rgb(0 0 0/.42)}\n@media (min-width:600px){.wa-sch-sheet{margin:auto;border-radius:28px}}\n.wa-sch-in{display:flex;flex-direction:column;gap:14px;padding:10px 20px 18px}\n.wa-sch-grip{width:32px;height:4px;border-radius:2px;background:var(--m3-tx2,var(--tx2));opacity:.45;margin:0 auto 4px}\n.wa-sch-head{display:flex;align-items:center;gap:10px}\n.wa-sch-head h2{margin:0;font-size:1.2rem;font-weight:600;flex:1}\n.wa-sch-head .wa-sch-x{width:40px;height:40px;border:0;border-radius:20px;background:transparent;color:var(--tx);display:grid;place-items:center}\n.wa-sch-head .wa-sch-x svg{width:22px;height:22px}\n.wa-sch-to{margin:-8px 0 0;color:var(--m3-tx2,var(--tx2));font-size:.9rem}\n.wa-sch-label{margin:0;font-size:.82rem;font-weight:600;color:var(--m3-tx2,var(--tx2));letter-spacing:.02em}\n.wa-sch-days{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -20px;padding:2px 20px;scroll-snap-type:x proximity}\n.wa-sch-days::-webkit-scrollbar{display:none}\n.wa-sch-day{flex:none;min-height:40px;padding:0 16px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--tx);font:inherit;font-size:.92rem;scroll-snap-align:start}\n.wa-sch-day[aria-pressed=true]{background:var(--teal);border-color:var(--teal);color:var(--on-teal);font-weight:600}\n.wa-sch-times{display:flex;flex-wrap:wrap;gap:8px}\n.wa-sch-time{font:inherit;font-size:1.6rem;font-variant-numeric:tabular-nums;color:var(--tx);background:color-mix(in srgb,var(--tx) 6%,transparent);border:0;border-radius:14px;padding:10px 14px;min-height:56px;width:100%;box-sizing:border-box}\n.wa-sch-sum{display:flex;align-items:center;gap:8px;margin:0;font-size:.95rem}\n.wa-sch-sum svg{width:20px;height:20px;flex:none}\n.wa-sch-sum.bad{color:var(--rose)}\n.wa-sch-note{margin:-6px 0 0;color:var(--m3-tx2,var(--tx2));font-size:.8rem}\n.wa-sch-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}\n.wa-sch-foot button{min-height:44px;padding:0 20px;border-radius:22px;border:0;font:inherit;font-weight:600}\n.wa-sch-cancel{background:transparent;color:var(--teal)}\n.wa-sch-go{background:var(--teal);color:var(--on-teal)}\n.wa-sch-go:disabled{opacity:.38}\n.wa-sch-bar{display:flex;align-items:center;gap:8px;align-self:flex-start;flex:none;margin:0 0 6px;min-height:36px;padding:0 14px 0 10px;border:0;border-radius:18px;background:color-mix(in srgb,var(--teal) 14%,transparent);color:var(--tx);font:inherit;font-size:.88rem;cursor:pointer}\n.wa-sch-bar svg{width:18px;height:18px;color:var(--teal)}\n.wa-sch-bar .bad{color:var(--rose);font-weight:600}\n.wa-sch-bar[hidden]{display:none}\n.wa-sch-list{display:flex;flex-direction:column;gap:10px;margin:0;padding:0;list-style:none}\n.wa-sch-item{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:18px 18px 6px 18px;background:var(--m3-pc,color-mix(in srgb,var(--teal) 16%,transparent));color:var(--m3-onpc,var(--tx))}\n.wa-sch-item.failed{box-shadow:inset 3px 0 0 var(--rose)}\n.wa-sch-body{white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}\n.wa-sch-kind{font-weight:600}\n.wa-sch-meta{display:flex;align-items:center;gap:6px;font-size:.8rem;opacity:.85}\n.wa-sch-meta svg{width:15px;height:15px;flex:none}\n.wa-sch-meta.bad{color:var(--rose);opacity:1;font-weight:600}\n.wa-sch-acts{display:flex;justify-content:flex-end;gap:6px}\n.wa-sch-acts button{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:18px;border:0;background:transparent;color:inherit;font:inherit;font-size:.85rem}\n.wa-sch-acts button svg{width:18px;height:18px}\n.wa-sch-acts .wa-sch-del-yes{background:var(--rose);color:#fff;font-weight:600}\n.wa-sch-empty{margin:8px 0;color:var(--m3-tx2,var(--tx2))}\n`;
 function style() {
  if (document.getElementById("wa-sch-css")) return;
  const s = el("style");
  s.id = "wa-sch-css";
  s.textContent = CSS;
  document.head.append(s);
 }
 function sheet(title, sub) {
  style();
  const d = el("dialog", "wa-sch-sheet"), box = el("div", "wa-sch-in"), head = el("div", "wa-sch-head"), h = el("h2", "", title), x = btn("wa-sch-x", "Close", CLOSE);
  head.append(h, x);
  box.append(el("div", "wa-sch-grip"), head);
  if (sub) box.append(el("p", "wa-sch-to", sub));
  d.append(box);
  document.body.append(d);
  let closed = false;
  const onPop = () => close(true);
  function close(fromHistory = false) {
   if (closed) return;
   closed = true;
   removeEventListener("popstate", onPop);
   if (d.open) d.close();
   d.remove();
   if (!fromHistory && history.state?.waSchedule) history.back();
   d.dispatchEvent(new Event("done"));
  }
  x.onclick = () => close();
  let fresh = true;
  d.addEventListener("pointerdown", () => {
   fresh = false;
  }, true);
  d.addEventListener("click", e => {
   if (fresh && e.detail !== 0) {
    e.preventDefault();
    e.stopImmediatePropagation();
   }
  }, true);
  d.addEventListener("cancel", e => {
   e.preventDefault();
   close();
  });
  d.addEventListener("click", e => {
   if (e.target !== d) return;
   const r = d.getBoundingClientRect();
   if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close();
  });
  history.pushState({
   waSchedule: true
  }, "");
  addEventListener("popstate", onPop);
  d.showModal();
  return {
   d: d,
   box: box,
   close: close
  };
 }
 function pick({name: name = ""} = {}) {
  return new Promise(resolve => {
   const now = Date.now();
   let first = now + 60 * 6e4;
   first = Math.ceil(first / (5 * 6e4)) * 5 * 6e4;
   let day = startOf(first), done = false;
   const s = sheet("Schedule message", name ? "To " + name : "");
   const days = el("div", "wa-sch-days"), time = el("input", "wa-sch-time"), sum = el("p", "wa-sch-sum"), note = el("p", "wa-sch-note", "Khalfan sends it at this time, even when your phone is off.");
   days.setAttribute("role", "group");
   days.setAttribute("aria-label", "Day");
   time.type = "time";
   time.value = timeText(first);
   time.setAttribute("aria-label", "Time");
   time.step = 60;
   for (let k = 0; k <= 14; k++) {
    const ms = startOf(now) + k * DAY + 12 * 36e5, b = btn("wa-sch-day", "", "", dayLabel(ms, now));
    b.dataset.day = String(startOf(ms));
    b.setAttribute("aria-label", new Date(ms).toLocaleDateString("en-GB", {
     weekday: "long",
     day: "numeric",
     month: "long"
    }));
    b.onclick = () => {
     day = Number(b.dataset.day);
     paint();
    };
    days.append(b);
   }
   const foot = el("div", "wa-sch-foot"), cancel = btn("wa-sch-cancel", "Cancel", "", "Cancel"), go = btn("wa-sch-go", "Schedule", "", "Schedule");
   foot.append(cancel, go);
   s.box.append(el("p", "wa-sch-label", "Day"), days, el("p", "wa-sch-label", "Time"), time, sum, note, foot);
   const chosen = () => {
    const [hh, mm] = String(time.value || "").split(":").map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return NaN;
    const d = new Date(day);
    d.setHours(hh, mm, 0, 0);
    return d.getTime();
   };
   function problem(at) {
    const t = Date.now();
    if (!Number.isFinite(at)) return "Pick a time";
    if (at < t + MIN - 3e4) return "Pick a time at least 10 minutes from now";
    if (at > t + MAX) return "Pick a time within the next 14 days";
    return "";
   }
   function paint() {
    for (const b of days.children) b.setAttribute("aria-pressed", String(Number(b.dataset.day) === day));
    const at = chosen(), bad = problem(at);
    sum.classList.toggle("bad", !!bad);
    sum.innerHTML = CLOCK;
    sum.append(el("span", "", bad || "Sends " + dayLabel(at).replace(/^T(oday|omorrow)$/, "t$1") + " at " + timeText(at)));
    go.disabled = !!bad;
   }
   time.oninput = time.onchange = paint;
   cancel.onclick = () => s.close();
   go.onclick = () => {
    const at = chosen();
    if (problem(at)) return paint();
    done = true;
    s.close();
    resolve(Math.max(at, Date.now() + MIN));
   };
   s.d.addEventListener("done", () => {
    if (!done) resolve(null);
   });
   paint();
   days.querySelector("[aria-pressed=true]")?.scrollIntoView({
    inline: "nearest",
    block: "nearest"
   });
  });
 }
 async function call(url, opts = {}) {
  const r = await fetch(url, {
   credentials: "same-origin",
   ...opts
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Khalfan could not be reached");
  return d;
 }
 async function add(payload) {
  const item = await call("/api/comms/schedule", {
   method: "POST",
   headers: {
    "Content-Type": "application/json",
    "X-Khalfan-Send": "user"
   },
   body: JSON.stringify({
    account: "whatsapp",
    ...payload
   })
  });
  dispatchEvent(new CustomEvent("khalfan-scheduled", {
   detail: {
    threadId: payload.threadId
   }
  }));
  return item;
 }
 function mount({threadId: threadId, host: host, snack: snack = () => {}}) {
  style();
  const bar = btn("wa-sch-bar", "Scheduled messages");
  bar.hidden = true;
  host.prepend(bar);
  let items = [], timer = 0, gone = false, sheetOpen = null;
  async function refresh() {
   try {
    const d = await call("/api/comms/scheduled?threadId=" + encodeURIComponent(threadId));
    if (gone) return;
    items = d.items || [];
   } catch {
    return;
   }
   paint();
   sheetOpen?.paint();
   clearTimeout(timer);
   const next = items.filter(i => i.status === "scheduled").map(i => i.at).sort((a, b) => a - b)[0];
   timer = setTimeout(refresh, next ? Math.min(Math.max(next - Date.now() + 25e3, 5e3), 3e5) : 3e5);
  }
  function paint() {
   bar.hidden = !items.length;
   if (!items.length) return;
   const bad = items.filter(i => i.status !== "scheduled" && i.status !== "sending").length;
   bar.replaceChildren();
   bar.insertAdjacentHTML("beforeend", CLOCK);
   bar.append(el("span", "", items.length + (items.length === 1 ? " scheduled message" : " scheduled messages")));
   if (bad) bar.append(el("span", "bad", "· " + bad + " not sent"));
   bar.setAttribute("aria-label", bar.textContent + ". Open the list");
  }
  bar.onclick = () => openList();
  function openList() {
   const s = sheet("Scheduled messages"), list = el("ul", "wa-sch-list");
   s.box.append(list);
   const view = {
    paint: () => {
     list.replaceChildren();
     if (!items.length) {
      list.append(el("li", "wa-sch-empty", "No scheduled messages in this chat."));
      return;
     }
     for (const i of items) list.append(row(i));
    }
   };
   function row(i) {
    const li = el("li", "wa-sch-item" + (i.status === "failed" || i.status === "unknown" ? " failed" : "")), body = el("div", "wa-sch-body");
    body.dir = "auto";
    if (i.kind === "media") body.append(el("span", "wa-sch-kind", i.mediaKind === "video" ? "Video" : "Photo"), document.createTextNode(i.body ? ": " + i.body : "")); else body.textContent = i.body;
    const meta = el("div", "wa-sch-meta");
    meta.insertAdjacentHTML("beforeend", CLOCK);
    if (i.status === "scheduled") meta.append(el("span", "", "Sends " + whenText(i.at))); else if (i.status === "sending") meta.append(el("span", "", "Sending now")); else {
     meta.classList.add("bad");
     meta.append(el("span", "", (i.status === "unknown" ? "Not confirmed: " : "Not sent: ") + (i.error || "try again") + " (was due " + whenText(i.at) + ")"));
    }
    const acts = el("div", "wa-sch-acts");
    if (i.status !== "sending") {
     const del = btn("wa-sch-del", "Delete this scheduled message", TRASH, "Delete");
     del.onclick = () => {
      acts.replaceChildren(el("span", "wa-sch-meta", "Delete this scheduled message?"));
      const no = btn("", "Keep it", "", "Keep"), yes = btn("wa-sch-del-yes", "Delete it", "", "Delete");
      no.onclick = () => view.paint();
      yes.onclick = async () => {
       yes.disabled = no.disabled = true;
       try {
        await call("/api/comms/scheduled/" + i.id, {
         method: "DELETE"
        });
        items = items.filter(x => x.id !== i.id);
        paint();
        view.paint();
        snack("Scheduled message deleted");
        if (!items.length) s.close();
       } catch (e) {
        snack(e.message);
        view.paint();
       }
      };
      acts.append(no, yes);
     };
     acts.append(del);
    }
    li.append(body, meta, acts);
    return li;
   }
   view.paint();
   sheetOpen = view;
   s.d.addEventListener("done", () => {
    if (sheetOpen === view) sheetOpen = null;
   });
   refresh();
  }
  const onAdded = e => {
   if (e.detail?.threadId === threadId) refresh();
  };
  addEventListener("khalfan-scheduled", onAdded);
  refresh();
  return {
   refresh: refresh,
   destroy() {
    gone = true;
    clearTimeout(timer);
    removeEventListener("khalfan-scheduled", onAdded);
    bar.remove();
   }
  };
 }
 function holdToSchedule(button, onHold, {can: can = () => true, ms: ms = 480} = {}) {
  let t = 0, held = false, x = 0, y = 0;
  const clear = () => {
   clearTimeout(t);
   t = 0;
  };
  button.addEventListener("pointerdown", e => {
   if (e.button > 0 || !can()) return;
   held = false;
   x = e.clientX;
   y = e.clientY;
   clear();
   t = setTimeout(() => {
    t = 0;
    held = true;
    navigator.vibrate?.(12);
    onHold();
   }, ms);
  });
  button.addEventListener("pointermove", e => {
   if (t && Math.hypot(e.clientX - x, e.clientY - y) > 12) clear();
  });
  for (const ev of [ "pointerup", "pointercancel", "pointerleave" ]) button.addEventListener(ev, clear);
  button.addEventListener("contextmenu", e => {
   if (can()) e.preventDefault();
  });
  button.addEventListener("click", e => {
   if (held) {
    held = false;
    e.preventDefault();
    e.stopImmediatePropagation();
   }
  }, true);
 }
 window.KhalfanWaSchedule = {
  pick: pick,
  add: add,
  mount: mount,
  holdToSchedule: holdToSchedule,
  whenText: whenText,
  MIN: MIN,
  MAX: MAX
 };
})();
