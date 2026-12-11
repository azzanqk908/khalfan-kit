(function() {
 "use strict";
 const CHUNK = 4 * 1024 * 1024, MAX_ITEMS = 30, EDGE = 2560, THUMB = 640, DOC_MAX = 60 * 1024 * 1024, ORIGINAL_MAX = 2 * 1024 ** 3;
 const KBPS = {
  standard: 1500 + 96,
  hd: 3e3 + 128
 };
 const SHRINK = {
  standard: {
   edge: 480,
   kbps: 1400,
   audio: 96
  },
  hd: {
   edge: 720,
   kbps: 2800,
   audio: 128
  }
 }, SEND_MAX = 60 * 1024 * 1024;
 const MEDIABUNNY = "/vendor/mediabunny-1.66.5.min.mjs";
 const HD_KEY = "wa-media-hd", SENDS_KEY = "wa-media-sends", ID = /^[a-f0-9-]{36}$/;
 const SVG = {
  clip: '<path d="m21 11-8.6 8.6a5.7 5.7 0 0 1-8-8L13 3a3.8 3.8 0 0 1 5.4 5.4l-8.6 8.6a1.9 1.9 0 0 1-2.7-2.7l7.9-7.9"/>',
  camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.6"/>',
  gallery: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.8"/><path d="m21 15.5-5-5-9 9.5"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  doc: '<path d="M14 2.5H7A2.5 2.5 0 0 0 4.5 5v14A2.5 2.5 0 0 0 7 21.5h10a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  send: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  retry: '<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18A8 8 0 0 1 5 15"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  sticker: '<path d="M20 12.5V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h5.5"/><path d="M20 12.5c-4.4 0-7.5 3.1-7.5 7.5"/><path d="M9 9.5h.01M15 9.5h.01M9 14c.8.7 1.8 1 3 1"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  back: '<path d="m15 6-6 6 6 6"/>'
 };
 const icon = (name, size = 22, sw = 2) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG[name] + "</svg>";
 const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 };
 const button = (cls, html, label) => {
  const b = el("button", cls);
  b.type = "button";
  if (html) b.innerHTML = html;
  if (label) {
   b.setAttribute("aria-label", label);
   b.title = label;
  }
  return b;
 };
 const clock = s => {
  s = Math.max(0, Math.round(Number(s) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
 };
 const size = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(n >= 10 * 1024 * 1024 ? 0 : 1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
 const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
 const read = key => {
  try {
   return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
   return null;
  }
 };
 const write = (key, v) => {
  try {
   localStorage.setItem(key, JSON.stringify(v));
  } catch {}
 };
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 async function json(url, opts = {}) {
  const r = await fetch(url, {
   cache: "no-store",
   ...opts
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Request failed (" + r.status + ")"), {
   status: r.status
  });
  return j;
 }
 const IMAGE_EXT = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i, VIDEO_EXT = /\.(mp4|m4v|mov|3gp|3g2|mkv|webm|avi)$/i;
 function kindOf(file, as) {
  if (as === "document") return "document";
  const t = String(file.type || "").toLowerCase();
  if (t.startsWith("image/") || !t && IMAGE_EXT.test(file.name || "")) return "image";
  if (t.startsWith("video/") || !t && VIDEO_EXT.test(file.name || "")) return "video";
  return "document";
 }
 const docType = item => {
  const ext = (/\.([a-z0-9]{1,8})$/i.exec(item.name || "") || [])[1];
  return ext ? ext.toUpperCase() : "File";
 };
 const outbox = new Map, mounts = new Map, posters = new Map;
 const itemsOf = thread => {
  let a = outbox.get(thread);
  if (!a) {
   a = [];
   outbox.set(thread, a);
  }
  return a;
 };
 async function decodeImage(file) {
  if (window.createImageBitmap) {
   try {
    return await createImageBitmap(file, {
     imageOrientation: "from-image"
    });
   } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
   const img = new Image;
   img.src = url;
   await img.decode();
   return img;
  } finally {
   setTimeout(() => URL.revokeObjectURL(url), 1e3);
  }
 }
 function canvasBlob(source, w, h, edge, quality) {
  const scale = Math.min(1, edge / Math.max(w, h)), cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, cw, ch);
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, cw, ch);
  return new Promise(resolve => c.toBlob(b => resolve(b), "image/jpeg", quality));
 }
 async function prepareItem(item, hd = false, onShown = () => {}) {
  if (item.kind === "image") {
   try {
    const bmp = await decodeImage(item.file), w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    const [full, thumb] = await Promise.all([ canvasBlob(bmp, w, h, EDGE, .9), canvasBlob(bmp, w, h, THUMB, .8) ]);
    bmp.close?.();
    if (!full || !thumb) throw new Error("no blob");
    item.blob = full;
    item.prepared = true;
    item.ratio = w / h;
    item.full = URL.createObjectURL(full);
    item.thumb = URL.createObjectURL(thumb);
   } catch {
    item.blob = item.file;
    item.prepared = false;
    item.full = item.thumb = URL.createObjectURL(item.file);
   }
  } else if (item.kind === "video") {
   item.blob = item.file;
   item.full = URL.createObjectURL(item.file);
   onShown();
   await videoFrame(item).catch(() => {});
   onShown();
   await shrinkVideo(item, hd).catch(() => {});
  } else item.blob = item.file;
  item.bytes = item.blob.size;
 }
 let mediabunny = null;
 const loadMediabunny = () => mediabunny || (mediabunny = import(MEDIABUNNY).catch(e => {
  mediabunny = null;
  throw e;
 }));
 const even = n => Math.max(2, Math.round(n / 2) * 2);
 async function shrinkVideo(item, hd) {
  if (!window.VideoEncoder || !window.VideoDecoder || item.cancelled) return;
  const q = hd ? SHRINK.hd : SHRINK.standard;
  item.shrinkFor = hd ? "hd" : "standard";
  let conv = null, stall = 0;
  try {
   const M = await loadMediabunny();
   const input = new M.Input({
    source: new M.BlobSource(item.file),
    formats: M.ALL_FORMATS
   });
   const track = await input.getPrimaryVideoTrack();
   if (!track || !await track.canDecode()) throw new Error("cannot decode");
   const w = track.displayWidth, h = track.displayHeight, duration = await input.computeDuration();
   if (!(w > 0 && h > 0 && duration > 0)) throw new Error("no size");
   const total = Math.floor(SEND_MAX * .94 * 8 / 1e3 / duration), kbps = Math.min(q.kbps, total - q.audio - 8);
   if (kbps < 150) throw new Error("too long");
   const scale = Math.min(1, q.edge / Math.min(w, h)), ow = even(w * scale), oh = even(h * scale);
   if (!await M.canEncodeVideo("avc", {
    width: ow,
    height: oh,
    bitrate: kbps * 1e3
   })) throw new Error("no encoder");
   const stats = await track.computePacketStats(90).catch(() => null);
   const output = new M.Output({
    format: new M.Mp4OutputFormat({
     fastStart: "in-memory"
    }),
    target: new M.BufferTarget
   });
   conv = await M.Conversion.init({
    input: input,
    output: output,
    tracks: "primary",
    showWarnings: false,
    tags: () => ({}),
    video: {
     width: ow,
     height: oh,
     fit: "fill",
     codec: "avc",
     bitrate: kbps * 1e3,
     allowTransformationMetadata: false,
     forceTranscode: true,
     ...stats?.averagePacketRate > 31 ? {
      frameRate: 30
     } : {}
    },
    audio: {
     codec: "aac"
    }
   });
   if (!conv.isValid || conv.discardedTracks.length) throw new Error("not convertible");
   item.squeezing = true;
   item.squeeze = 0;
   item.conv = conv;
   paint(item);
   conv.onProgress = p => {
    if (item.cancelled) {
     conv.cancel();
     return;
    }
    item.squeeze = p;
    paint(item);
   };
   stall = setTimeout(() => {
    if ((item.squeeze || 0) < .08) conv.cancel();
   }, 2e4);
   await conv.execute();
   const blob = new Blob([ output.target.buffer ], {
    type: "video/mp4"
   });
   if (!blob.size || blob.size > SEND_MAX || blob.size > item.file.size * .9) throw new Error("not smaller");
   item.blob = blob;
   item.prepared = true;
  } catch {
   item.blob = item.file;
   item.prepared = false;
   item.shrinkFor = null;
  } finally {
   clearTimeout(stall);
   item.squeezing = false;
   item.conv = null;
   paint(item);
  }
 }
 function videoFrame(item) {
  return new Promise((resolve, reject) => {
   const v = document.createElement("video");
   v.muted = true;
   v.playsInline = true;
   v.preload = "auto";
   v.src = item.full;
   const done = setTimeout(() => {
    v.removeAttribute("src");
    reject(new Error("slow"));
   }, 6e3);
   v.onloadedmetadata = () => {
    item.duration = isFinite(v.duration) ? v.duration : 0;
    if (v.videoWidth) item.ratio = v.videoWidth / v.videoHeight;
    try {
     v.currentTime = Math.min(.1, (item.duration || 1) / 2);
    } catch {}
   };
   v.onseeked = async () => {
    clearTimeout(done);
    try {
     const b = await canvasBlob(v, v.videoWidth, v.videoHeight, THUMB, .8);
     if (b) item.thumb = URL.createObjectURL(b);
    } catch {}
    v.removeAttribute("src");
    v.load();
    resolve();
   };
   v.onerror = () => {
    clearTimeout(done);
    reject(new Error("unreadable"));
   };
  });
 }
 const uploadQueue = [];
 let uploading = 0;
 function queueUpload(item) {
  if (item.up !== "idle") return;
  item.up = "queued";
  uploadQueue.push(item);
  pumpUploads();
 }
 function pumpUploads() {
  while (uploading < 2 && uploadQueue.length) {
   const item = uploadQueue.shift();
   if (item.cancelled) continue;
   uploading++;
   uploadItem(item).finally(() => {
    uploading--;
    pumpUploads();
   });
  }
 }
 function sendPart(item, offset, part) {
  return new Promise((resolve, reject) => {
   const x = new XMLHttpRequest;
   item.xhr = x;
   x.open("POST", "/api/comms/media/chunk?id=" + item.upload + "&offset=" + offset + "&total=" + item.bytes);
   x.setRequestHeader("Content-Type", "application/octet-stream");
   x.upload.onprogress = e => {
    item.sent = offset + e.loaded;
    paint(item);
   };
   x.onload = () => {
    let j = {};
    try {
     j = JSON.parse(x.responseText);
    } catch {}
    if (x.status >= 200 && x.status < 300) resolve(j); else reject(Object.assign(new Error(j.error || "Upload failed (" + x.status + ")"), {
     status: x.status
    }));
   };
   x.onerror = () => reject(Object.assign(new Error("No connection"), {
    network: true
   }));
   x.onabort = () => reject(Object.assign(new Error("Cancelled"), {
    cancelled: true
   }));
   x.timeout = 12e4;
   x.ontimeout = () => reject(Object.assign(new Error("Upload timed out"), {
    network: true
   }));
   x.send(part);
  });
 }
 async function uploadItem(item) {
  item.up = "busy";
  paint(item);
  let offset = 0, tries = 0;
  while (offset < item.bytes) {
   if (item.cancelled) return;
   try {
    const r = await sendPart(item, offset, item.blob.slice(offset, Math.min(item.bytes, offset + CHUNK)));
    tries = 0;
    offset = Number(r.received) || 0;
    item.sent = offset;
    if (r.done) break;
   } catch (e) {
    if (item.cancelled || e.cancelled) return;
    if (e.network || e.status >= 500 || e.status === 429) {
     if (++tries > 6) {
      item.up = "failed";
      item.error = "The upload stopped. Check your connection and tap to try again.";
      paint(item);
      return;
     }
     await sleep(Math.min(15e3, 1e3 * 2 ** (tries - 1)));
    } else {
     item.up = "failed";
     item.error = e.message;
     paint(item);
     return;
    }
   }
  }
  item.up = "done";
  item.sent = item.bytes;
  paint(item);
 }
 function dropUpload(item) {
  item.cancelled = true;
  try {
   item.xhr?.abort();
  } catch {}
  const i = uploadQueue.indexOf(item);
  if (i >= 0) uploadQueue.splice(i, 1);
  fetch("/api/comms/media/" + item.upload, {
   method: "DELETE"
  }).catch(() => {});
 }
 function remember() {
  const keep = [];
  for (const items of outbox.values()) for (const i of items) if (i.intent && [ "sending", "failed", "unknown" ].includes(i.state)) keep.push({
   t: i.thread,
   id: i.intent,
   u: i.upload,
   k: i.kind,
   a: i.as,
   c: i.caption,
   n: i.name,
   h: !!i.hd,
   p: !!i.prepared,
   q: i.quoteId || null,
   at: i.at,
   s: i.state,
   e: i.error || "",
   tn: i.threadName || ""
  });
  write(SENDS_KEY, keep.slice(-60));
 }
 async function startSend(item) {
  item.state = "sending";
  item.phase = item.up === "done" ? "preparing" : "uploading";
  item.error = "";
  paint(item);
  if (item.prep) {
   await item.prep.catch(() => {});
   if (item.cancelled) return;
  }
  const body = {
   account: "whatsapp",
   threadId: item.thread,
   upload: item.upload,
   intentId: item.intent,
   caption: item.caption || "",
   quoteId: item.quoteId || null,
   hd: !!item.hd,
   as: item.as,
   name: item.as === "document" ? item.name : "",
   prepared: !!item.prepared
  };
  for (let tries = 0; ;tries++) {
   try {
    apply(item, await json("/api/comms/media/send", {
     method: "POST",
     headers: {
      "Content-Type": "application/json",
      "X-Khalfan-Send": "user"
     },
     body: JSON.stringify(body)
    }));
    break;
   } catch (e) {
    if (e.status && e.status < 500) {
     fail(item, e.message);
     break;
    }
    if (tries >= 5) {
     fail(item, "Could not reach Khalfan. Tap to try again.");
     break;
    }
    await sleep(1500 * (tries + 1));
   }
  }
  remember();
  poll();
 }
 function fail(item, error) {
  item.state = "failed";
  item.error = error;
  paint(item);
  remember();
  settle(item.thread);
 }
 function apply(item, s) {
  if (!s || !item.intent) return;
  if (s.status === "sending") {
   item.phase = s.phase || item.phase;
   item.progress = Number(s.progress) || 0;
  } else if (s.status === "sent") {
   item.state = "sent";
   item.messageId = s.messageId || "";
   seed(item);
  } else if (s.status === "failed") {
   item.state = "failed";
   item.error = s.error === "Cancelled" ? "Cancelled" : s.error || "Not sent";
  } else if (s.status === "unknown") {
   item.state = "unknown";
   item.error = s.error || "Delivery could not be confirmed.";
  } else if (s.status === "not_found") {
   item.lost = (item.lost || 0) + 1;
   if (item.lost % 8 === 3) startSend(item);
  }
  paint(item);
  if ([ "sent", "failed", "unknown" ].includes(item.state)) {
   remember();
   settle(item.thread);
   if (item.state !== "sent") warnAway(item);
  }
 }
 function seed(item) {
  if (!item.messageId || !window.M3Kit?.seed) return;
  const url = "/api/comms/wa-media?inline=1&id=" + encodeURIComponent(item.messageId);
  if (item.kind === "image" || item.kind === "video") M3Kit.seed(url, item.full, item.ratio);
  if (item.kind === "video" && item.thumb) posters.set(item.messageId, item.thumb);
 }
 let pollTimer = 0;
 function poll() {
  if (pollTimer) return;
  pollTimer = setTimeout(async () => {
   pollTimer = 0;
   const live = [];
   for (const items of outbox.values()) for (const i of items) if (i.state === "sending" && i.intent) live.push(i);
   if (!live.length) return;
   for (let k = 0; k < live.length; k += 40) {
    const part = live.slice(k, k + 40);
    try {
     const r = await json("/api/comms/media/sends?ids=" + part.map(i => i.intent).join(","));
     for (const i of part) apply(i, r[i.intent]);
    } catch {}
   }
   poll();
  }, document.hidden ? 4e3 : 900);
 }
 function warnAway(item) {
  const m = mounts.get(item.thread);
  if (m?.alive()) return;
  (m?.ctx.snack || window.showSnack || (() => {}))((item.kind === "video" ? "A video" : item.kind === "document" ? "A document" : "A photo") + " to " + (item.threadName || "a chat") + " was not sent. Open the chat to try again.");
 }
 function restore() {
  for (const r of read(SENDS_KEY) || []) {
   if (!r || !ID.test(r.id || "") || !ID.test(r.u || "") || itemsOf(r.t).some(i => i.intent === r.id)) continue;
   itemsOf(r.t).push({
    key: uuid(),
    thread: r.t,
    kind: r.k,
    as: r.a || "media",
    name: r.n || "",
    caption: r.c || "",
    hd: !!r.h,
    prepared: !!r.p,
    quoteId: r.q,
    upload: r.u,
    intent: r.id,
    at: r.at || Date.now(),
    state: r.s === "sending" ? "sending" : r.s,
    error: r.e || "",
    up: "done",
    restored: true,
    batch: "restored-" + r.t,
    threadName: r.tn || ""
   });
  }
  poll();
 }
 function settle(thread) {
  const m = mounts.get(thread);
  if (m) m.check();
 }
 function batchesOf(thread) {
  const out = new Map;
  for (const i of itemsOf(thread)) {
   if (i.state === "editing") continue;
   let b = out.get(i.batch);
   if (!b) {
    b = [];
    out.set(i.batch, b);
   }
   b.push(i);
  }
  return [ ...out.values() ];
 }
 const ringOf = item => {
  if (item.state === "sent") return 1;
  const up = item.bytes ? Math.min(1, (item.sent || 0) / item.bytes) : 0;
  if (item.kind === "video" && item.squeezing) return .3 * (item.squeeze || 0);
  if (item.phase === "uploading" || item.up !== "done") return item.kind === "video" ? item.prepared ? .3 + up * .6 : up * .6 : up * .92;
  if (item.phase === "preparing") return item.kind === "video" ? item.prepared ? .9 + .06 * (item.progress || 0) : .6 + .35 * (item.progress || 0) : .94;
  return .96;
 };
 const sigOf = i => [ i.state, i.phase === "sending" ? "s" : "", i.up === "failed" ? "f" : "", i.error || "", i.thumb ? 1 : 0, i.duration ? 1 : 0 ].join("|");
 function ring(item) {
  const wrap = el("span", "wa-ring"), busy = item.state === "sending" && item.phase === "sending";
  wrap.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="wa-ring-track" cx="24" cy="24" r="21"/><circle class="wa-ring-bar" cx="24" cy="24" r="21" pathLength="100"/></svg>';
  wrap.classList.toggle("spin", busy);
  wrap.style.setProperty("--p", String(Math.round(ringOf(item) * 100)));
  return wrap;
 }
 function statusIcon(item) {
  const s = el("span", "wa-pend-status");
  if (item.state === "sent") {
   s.innerHTML = icon("check", 15, 2.4);
   s.setAttribute("aria-label", "Sent");
  } else if (item.state === "failed" || item.state === "unknown") {
   s.innerHTML = icon("alert", 15);
   s.classList.add("bad");
   s.setAttribute("aria-label", "Not sent");
  } else {
   s.innerHTML = icon("clock", 14);
   s.setAttribute("aria-label", "Sending");
  }
  s.setAttribute("role", "img");
  return s;
 }
 function overlay(item, ctx) {
  if (item.state === "failed" || item.state === "unknown") {
   const b = button("wa-retry", icon(item.state === "unknown" ? "alert" : "retry", 20), item.state === "unknown" ? "Check whether it was sent" : "Try again");
   b.append(el("span", "", item.state === "unknown" ? "Check" : "Retry"));
   b.onclick = e => {
    e.stopPropagation();
    item.state === "unknown" ? check(item) : retry(item);
   };
   return b;
  }
  if (item.state === "sent") return null;
  const b = button("wa-cancel", "", "Stop sending");
  b.append(ring(item));
  const x = el("span", "wa-x");
  x.innerHTML = icon("close", 18, 2.4);
  b.append(x);
  b.onclick = e => {
   e.stopPropagation();
   cancel(item, ctx);
  };
  if (item.phase === "sending") {
   b.disabled = true;
   b.setAttribute("aria-label", "Sending to WhatsApp");
  }
  return b;
 }
 function tile(item, ctx, {album: album = false} = {}) {
  const box = el("div", "wa-pend-media kind-" + item.kind + (album ? " in-album" : ""));
  box.dataset.key = item.key;
  box._sig = sigOf(item);
  if (!album && item.ratio > 0) box.style.aspectRatio = String(Math.round(item.ratio * 1e3) / 1e3);
  if (item.thumb) {
   const img = new Image;
   img.alt = "";
   img.decoding = "async";
   img.src = item.thumb;
   box.append(img);
  } else {
   const ph = el("span", "wa-pend-ph");
   ph.innerHTML = icon(item.kind === "video" ? "video" : "gallery", 28, 1.6);
   box.append(ph);
  }
  if (item.kind === "video" && item.duration) {
   const c = el("span", "m3-video-chip");
   c.innerHTML = icon("video", 14);
   c.append(clock(item.duration));
   box.append(c);
  }
  const o = overlay(item, ctx);
  if (o) box.append(o);
  return box;
 }
 function docCard(item, ctx) {
  const card = el("div", "wa-pend-doc"), ic = el("span", "wa-doc-icon");
  card.dataset.key = item.key;
  card._sig = sigOf(item);
  ic.innerHTML = icon("doc", 26, 1.7);
  ic.append(el("b", "", docType(item).slice(0, 4)));
  const col = el("div", "wa-doc-col"), name = el("span", "wa-doc-name", item.name || "Document");
  name.dir = "auto";
  col.append(name, el("span", "wa-doc-meta", docType(item) + (item.bytes ? " · " + size(item.bytes) : "")));
  card.append(ic, col);
  const o = overlay(item, ctx);
  if (o) card.append(o);
  return card;
 }
 function meta(items) {
  const last = items[items.length - 1], worst = items.find(i => i.state === "failed" || i.state === "unknown") || items.find(i => i.state !== "sent") || last;
  const m = el("span", "fn-meta wa-pend-meta");
  if (worst.state === "failed" || worst.state === "unknown") m.append(el("span", "wa-pend-error", worst.state === "unknown" ? "Not confirmed" : worst.error === "Cancelled" ? "Cancelled" : "Not sent"));
  m.append(new Date(last.at || Date.now()).toLocaleTimeString([], {
   hour: "2-digit",
   minute: "2-digit",
   hourCycle: "h23"
  }));
  m.append(statusIcon(worst));
  return m;
 }
 function bubble(items, ctx) {
  const media = items.every(i => i.kind !== "document"), album = media && items.length >= 4;
  const n = el("div", "fn-message mine has-media wa-pend" + (album ? " wa-album-msg" : "") + (items[0].kind === "document" ? " wa-pend-doc-msg" : ""));
  n.dataset.pendKey = items[0].key;
  if (album) {
   const grid = el("div", "wa-album"), shown = items.slice(0, 4);
   shown.forEach((i, k) => {
    const t = tile(i, ctx, {
     album: true
    });
    if (k === 3 && items.length > 4) {
     const more = el("span", "wa-album-more", "+" + (items.length - 3));
     t.append(more);
    }
    grid.append(t);
   });
   n.append(grid);
  } else {
   const i = items[0];
   n.append(i.kind === "document" ? docCard(i, ctx) : tile(i, ctx));
   if (i.caption) for (const line of i.caption.split("\n")) {
    const tx = el("div", "fn-message-line", line || " ");
    tx.dir = "auto";
    n.append(tx);
   }
   if (i.error && (i.state === "failed" || i.state === "unknown") && i.error !== "Cancelled") {
    const e = el("p", "wa-pend-why", i.error);
    e.dir = "auto";
    n.append(e);
   }
  }
  n.append(meta(items));
  if (items.some(i => i.state === "failed")) {
   n.tabIndex = 0;
   n.addEventListener("contextmenu", e => {
    e.preventDefault();
    removeFailed(items, ctx);
   });
  }
  return n;
 }
 function groups(batch) {
  const out = [];
  let run = [];
  const flush = () => {
   if (run.length >= 4) out.push(run); else for (const i of run) out.push([ i ]);
   run = [];
  };
  for (const i of batch) {
   if (i.kind !== "document" && !i.caption && i.state !== "failed" && i.state !== "unknown") run.push(i); else {
    flush();
    out.push([ i ]);
   }
  }
  flush();
  return out;
 }
 const frames = new Set;
 let framePending = 0;
 function paint(item) {
  frames.add(item);
  if (framePending) return;
  framePending = requestAnimationFrame(() => {
   framePending = 0;
   const redraw = new Set;
   for (const i of frames) {
    const m = mounts.get(i.thread);
    if (!m) continue;
    const node = m.box.querySelector('[data-key="' + i.key + '"]');
    if (!node || node._sig !== sigOf(i)) {
     if (node || i.state !== "editing") redraw.add(m);
     continue;
    }
    const r = node.querySelector(".wa-ring");
    if (r) {
     r.style.setProperty("--p", String(Math.round(ringOf(i) * 100)));
     r.classList.toggle("spin", i.state === "sending" && i.phase === "sending");
    }
   }
   frames.clear();
   for (const m of redraw) m.render();
  });
 }
 function cancel(item, ctx) {
  if (item.phase === "sending") return;
  dropUpload(item);
  item.state = "failed";
  item.error = "Cancelled";
  removeItems([ item ], ctx);
 }
 function removeItems(items, ctx) {
  const list = itemsOf(items[0].thread);
  for (const i of items) {
   const k = list.indexOf(i);
   if (k >= 0) list.splice(k, 1);
   if (i.state === "failed" && i.upload) fetch("/api/comms/media/" + i.upload, {
    method: "DELETE"
   }).catch(() => {});
  }
  remember();
  mounts.get(items[0].thread)?.render(true);
 }
 function removeFailed(items, ctx) {
  const failed = items.filter(i => i.state === "failed");
  if (!failed.length || !confirm("Remove " + (failed.length === 1 ? "this item" : failed.length + " items") + " from the chat? It was not sent.")) return;
  removeItems(failed, ctx);
 }
 function retry(item) {
  if (item.up === "failed" && item.blob) {
   item.up = "idle";
   item.sent = 0;
   item.cancelled = false;
   queueUpload(item);
  } else if (item.up === "failed") {
   item.error = "Choose this file again to send it.";
   paint(item);
   return;
  }
  item.intent = uuid();
  item.lost = 0;
  startSend(item);
 }
 async function check(item) {
  item.error = "Checking…";
  paint(item);
  try {
   apply(item, await json("/api/comms/send/" + item.intent + "?reconcile=1", {
    signal: AbortSignal.timeout(8e4)
   }));
  } catch (e) {
   item.error = e.message;
   paint(item);
  }
 }
 let editor = null;
 function openEditor(ctx, files, as) {
  if (editor) editor.close(false);
  let list = [ ...files ].filter(f => f && f.size > 0);
  const notes = [];
  if (list.length > MAX_ITEMS) {
   notes.push("You can send up to " + MAX_ITEMS + " at a time");
   list = list.slice(0, MAX_ITEMS);
  }
  const items = [];
  for (const f of list) {
   const kind = kindOf(f, as);
   if (kind === "document" && f.size > DOC_MAX) {
    notes.push((f.name || "This file") + " is over 60 MB, too big to send here");
    continue;
   }
   if (f.size > ORIGINAL_MAX) {
    notes.push((f.name || "This file") + " is over 2 GB");
    continue;
   }
   items.push({
    key: uuid(),
    thread: ctx.thread.id,
    threadName: ctx.name,
    file: f,
    kind: kind,
    as: kind === "document" ? "document" : "media",
    name: String(f.name || "").slice(0, 200),
    caption: "",
    upload: uuid(),
    up: "idle",
    sent: 0,
    bytes: f.size,
    state: "editing",
    at: Date.now()
   });
  }
  if (notes.length) ctx.snack(notes.join(". "));
  if (!items.length) return;
  const typed = ctx.takeText();
  items[0].caption = typed;
  editor = buildEditor(ctx, items, typed);
 }
 function buildEditor(ctx, items, typed) {
  let at = 0, hd = read(HD_KEY) === true, closed = false;
  const root = el("div", "wa-editor");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Send to " + ctx.name);
  const top = el("div", "wa-ed-top"), close = button("wa-ed-icon", icon("close", 24), "Close"), spacer = el("span", "wa-ed-space");
  const hdBtn = button("wa-ed-hd", "", "HD quality");
  hdBtn.append(el("span", "", "HD"));
  const trash = button("wa-ed-icon", icon("trash", 22), "Remove this one");
  top.append(close, spacer, hdBtn, trash);
  const stage = el("div", "wa-ed-stage"), info = el("p", "wa-ed-info");
  const bottom = el("div", "wa-ed-bottom"), strip = el("div", "wa-ed-strip"), capRow = el("div", "wa-ed-caption"), cap = el("textarea", "wa-ed-input");
  cap.rows = 1;
  cap.dir = "auto";
  cap.placeholder = "Add a caption…";
  cap.maxLength = 4096;
  cap.setAttribute("aria-label", "Caption");
  capRow.append(cap);
  const foot = el("div", "wa-ed-foot"), to = el("div", "wa-ed-to"), send = button("wa-ed-send", icon("send", 24, 2.2), "Send");
  const avatar = ctx.avatar?.();
  if (avatar) to.append(avatar);
  const toName = el("span", "wa-ed-name", ctx.name);
  toName.dir = "auto";
  to.append(toName);
  const count = el("span", "wa-ed-count");
  send.append(count);
  foot.append(to, send);
  bottom.append(strip, capRow, foot);
  root.append(top, stage, info, bottom);
  document.body.append(root);
  document.body.classList.add("wa-editing");
  history.pushState({
   waMediaEditor: true
  }, "");
  const onPop = () => {
   if (!closed) finish(false, true);
  };
  window.addEventListener("popstate", onPop);
  const onKey = e => {
   if (e.key === "Escape") {
    e.preventDefault();
    finish(false);
   }
  };
  document.addEventListener("keydown", onKey);
  const sizeCap = () => {
   cap.style.height = "auto";
   cap.style.height = Math.min(120, Math.max(44, cap.scrollHeight)) + "px";
  };
  cap.oninput = () => {
   if (items[at]) items[at].caption = cap.value;
   sizeCap();
  };
  function paintHd() {
   const media = items.some(i => i.kind !== "document");
   hdBtn.hidden = !media;
   hdBtn.classList.toggle("on", hd);
   hdBtn.setAttribute("aria-pressed", String(hd));
   hdBtn.title = hd ? "HD quality: on" : "HD quality: off (Standard)";
  }
  function showInfo() {
   const i = items[at];
   info.replaceChildren();
   if (!i) return;
   if (i.kind === "video") {
    const est = i.duration ? i.duration * KBPS[hd ? "hd" : "standard"] * 1e3 / 8 : 0;
    info.textContent = (i.duration ? clock(i.duration) : "Video") + (est ? " · about " + size(Math.min(est, i.bytes || est)) : "") + (hd ? " · HD" : "");
   } else if (i.kind === "document") info.textContent = docType(i) + " · " + size(i.bytes || 0); else info.textContent = hd ? "HD photo" : "";
   info.hidden = !info.textContent;
  }
  function showStage() {
   const i = items[at], old = stage.querySelector("video");
   if (i?.kind === "video" && old && i.full && old.src === i.full) {
    if (i.thumb && !old.poster) old.poster = i.thumb;
    return;
   }
   stage.replaceChildren();
   if (!i) return;
   if (i.kind === "image") {
    const img = new Image;
    img.alt = "Photo " + (at + 1) + " of " + items.length;
    img.decoding = "async";
    img.src = i.full || i.thumb || "";
    stage.append(img);
    if (!i.full) {
     const w = el("span", "wa-ed-wait");
     w.innerHTML = window.M3Kit?.LOADER || "";
     stage.append(w);
    }
   } else if (i.kind === "video") {
    const v = el("video", "wa-ed-video");
    v.playsInline = true;
    v.preload = "metadata";
    v.src = i.full || "";
    if (i.thumb) v.poster = i.thumb;
    const play = button("wa-ed-play", icon("play", 34), "Play");
    play.onclick = () => v.paused ? v.play().catch(() => {}) : v.pause();
    v.onclick = () => play.click();
    v.onplay = () => {
     play.classList.add("playing");
     play.setAttribute("aria-label", "Pause");
    };
    v.onpause = () => {
     play.classList.remove("playing");
     play.setAttribute("aria-label", "Play");
    };
    stage.append(v, play);
   } else {
    const card = el("div", "wa-ed-doc"), ic = el("span", "wa-doc-icon big");
    ic.innerHTML = icon("doc", 56, 1.4);
    ic.append(el("b", "", docType(i).slice(0, 4)));
    const nm = el("p", "wa-ed-docname", i.name || "Document");
    nm.dir = "auto";
    card.append(ic, nm);
    stage.append(card);
   }
  }
  function showStrip() {
   strip.replaceChildren();
   const add = button("wa-ed-add", icon("plus", 22), "Add more");
   add.onclick = () => ctx.pick(items[0].as === "document" ? "document" : "gallery", files => addMore(files));
   strip.append(add);
   items.forEach((i, k) => {
    const b = button("wa-ed-thumb" + (k === at ? " on" : ""), "", (i.kind === "video" ? "Video " : i.kind === "document" ? "Document " : "Photo ") + (k + 1));
    if (i.thumb) {
     const img = new Image;
     img.alt = "";
     img.src = i.thumb;
     b.append(img);
    } else {
     const s = el("span", "wa-pend-ph");
     s.innerHTML = icon(i.kind === "document" ? "doc" : i.kind === "video" ? "video" : "gallery", 18, 1.7);
     b.append(s);
    }
    if (i.kind === "video" && i.duration) b.append(el("span", "wa-ed-thumb-dur", clock(i.duration)));
    b.onclick = () => go(k);
    if (k === at) b.setAttribute("aria-current", "true");
    strip.append(b);
   });
   strip.hidden = items.length < 2 && items[0]?.kind === "document";
   requestAnimationFrame(() => strip.querySelector(".on")?.scrollIntoView({
    block: "nearest",
    inline: "nearest"
   }));
  }
  function paintAll() {
   paintHd();
   showStage();
   showInfo();
   showStrip();
   trash.hidden = items.length < 2;
   count.textContent = items.length > 1 ? String(items.length) : "";
   count.hidden = items.length < 2;
   send.setAttribute("aria-label", items.length > 1 ? "Send " + items.length + " items to " + ctx.name : "Send to " + ctx.name);
   cap.value = items[at]?.caption || "";
   sizeCap();
  }
  function go(k) {
   if (k < 0 || k >= items.length || k === at) return;
   stage.querySelector("video")?.pause();
   at = k;
   paintAll();
  }
  async function addMore(files) {
   const room = MAX_ITEMS - items.length;
   let list = [ ...files ].filter(f => f && f.size > 0);
   if (list.length > room) {
    ctx.snack("You can send up to " + MAX_ITEMS + " at a time");
    list = list.slice(0, Math.max(0, room));
   }
   const as = items[0].as;
   for (const f of list) {
    const kind = kindOf(f, as);
    if (kind === "document" && f.size > DOC_MAX) {
     ctx.snack((f.name || "This file") + " is over 60 MB, too big to send here");
     continue;
    }
    const i = {
     key: uuid(),
     thread: ctx.thread.id,
     threadName: ctx.name,
     file: f,
     kind: kind,
     as: kind === "document" ? "document" : "media",
     name: String(f.name || "").slice(0, 200),
     caption: "",
     upload: uuid(),
     up: "idle",
     sent: 0,
     bytes: f.size,
     state: "editing",
     at: Date.now()
    };
    items.push(i);
    ready(i);
   }
   at = Math.max(0, items.length - list.length);
   paintAll();
  }
  const shown = i => {
   if (closed) return;
   if (items[at] === i) {
    showStage();
    showInfo();
   }
   showStrip();
  };
  async function ready(i) {
   i.prep = prepareItem(i, hd, () => shown(i));
   await i.prep;
   if (closed && i.state === "editing") return;
   queueUpload(i);
   shown(i);
  }
  let swipeX = null;
  stage.addEventListener("pointerdown", e => {
   swipeX = e.clientX;
  });
  stage.addEventListener("pointerup", e => {
   if (swipeX == null) return;
   const dx = e.clientX - swipeX;
   swipeX = null;
   if (Math.abs(dx) > 60) go(at + (dx < 0 ? 1 : -1) * (document.dir === "rtl" ? -1 : 1));
  });
  close.onclick = () => finish(false);
  function redoVideos() {
   const want = hd ? "hd" : "standard";
   items.forEach((i, k) => {
    if (i.kind !== "video" || !i.shrinkFor || i.shrinkFor === want) return;
    dropUpload(i);
    try {
     i.conv?.cancel();
    } catch {}
    const n = {
     key: uuid(),
     thread: i.thread,
     threadName: i.threadName,
     file: i.file,
     kind: "video",
     as: "media",
     name: i.name,
     caption: i.caption,
     upload: uuid(),
     up: "idle",
     sent: 0,
     bytes: i.file.size,
     state: "editing",
     at: Date.now()
    };
    items[k] = n;
    ready(n);
   });
  }
  hdBtn.onclick = () => {
   hd = !hd;
   write(HD_KEY, hd);
   redoVideos();
   paintHd();
   showInfo();
   ctx.snack(hd ? "HD quality: photos and videos go in higher quality, and take longer" : "Standard quality: faster to send");
  };
  trash.onclick = () => {
   const [gone] = items.splice(at, 1);
   if (gone) dropUpload(gone);
   if (!items.length) return finish(false);
   at = Math.min(at, items.length - 1);
   paintAll();
  };
  send.onclick = () => finish(true);
  if (window.KhalfanWaSchedule) KhalfanWaSchedule.holdToSchedule(send, () => scheduleLater(), {
   can: () => !closed
  });
  async function scheduleLater() {
   if (items.some(i => i.as === "document")) {
    ctx.snack("Documents cannot be scheduled. Photos and videos can.");
    return;
   }
   const when = await KhalfanWaSchedule.pick({
    name: ctx.name
   });
   if (!when || closed) return;
   const list = [ ...items ], quote = ctx.quote();
   finish("later");
   if (quote) ctx.clearQuote();
   let ok = 0, last = 0;
   for (const [k, i] of list.entries()) {
    i.state = "scheduled";
    if (i.prep) await i.prep.catch(() => {});
    try {
     const r = await KhalfanWaSchedule.add({
      kind: "media",
      threadId: ctx.thread.id,
      chatName: ctx.name,
      at: when,
      upload: i.upload,
      caption: i.caption || "",
      hd: hd,
      prepared: !!i.prepared,
      mediaKind: i.kind === "video" ? "video" : "image",
      quoteId: k === 0 && quote ? quote : null
     });
     ok++;
     last = r.at;
    } catch (e) {
     dropUpload(i);
     ctx.snack(e.message);
    }
   }
   if (ok) ctx.snack((ok === 1 ? list[0].kind === "video" ? "Video" : "Photo" : ok + " items") + " scheduled for " + KhalfanWaSchedule.whenText(last) + ". Keep Khalfan open until the upload ends.");
  }
  function finish(sending, fromHistory = false) {
   if (closed) return;
   closed = true;
   window.removeEventListener("popstate", onPop);
   document.removeEventListener("keydown", onKey);
   stage.querySelector("video")?.pause();
   root.remove();
   document.body.classList.remove("wa-editing");
   editor = null;
   if (!fromHistory && history.state?.waMediaEditor) history.back();
   if (!sending) {
    for (const i of items) dropUpload(i);
    if (typeof typed === "string" && typed) ctx.restoreText(typed);
    return;
   }
   if (sending === "later") return;
   commit(ctx, items, hd);
  }
  paintAll();
  for (const i of items) ready(i);
  setTimeout(() => {
   if (!closed && items.length === 1 && items[0].kind !== "document") cap.focus({
    preventScroll: true
   });
  }, 250);
  return {
   close: finish
  };
 }
 async function commit(ctx, items, hd) {
  const batch = uuid(), quote = ctx.quote(), now = Date.now();
  items.forEach((i, k) => Object.assign(i, {
   batch: batch,
   hd: hd,
   state: "queued",
   intent: uuid(),
   at: now,
   quoteId: k === 0 && quote ? quote : null
  }));
  if (quote) ctx.clearQuote();
  itemsOf(ctx.thread.id).push(...items);
  mounts.get(ctx.thread.id)?.render(true, true);
  for (const i of items) {
   if (i.state === "queued") await startSend(i);
  }
 }
 let stickerLists = null, stickerListsAt = 0;
 async function loadStickers(force = false) {
  if (!force && stickerLists && Date.now() - stickerListsAt < 6e4) return stickerLists;
  const r = await fetch("/api/comms/stickers" + (force ? "?fresh=1" : ""), {
   signal: AbortSignal.timeout(3e4)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Stickers are unavailable right now");
  stickerLists = {
   recents: d.recents || [],
   favourites: d.favourites || [],
   more: d.more || {}
  };
  stickerListsAt = Date.now();
  return stickerLists;
 }
 function stickerTray(api, c, btn) {
  let panel = null, onPop = null, tab = "recents", chosen = false;
  const swap = fn => api.keeper ? api.keeper.swap(fn) : fn();
  const onFocus = () => close();
  function open() {
   if (panel || api.locked()) return;
   c.input.blur();
   const p = panel = el("section", "wa-stk"), tabs = el("div", "wa-stk-tabs"), grid = el("div", "wa-stk-grid"), note = el("p", "wa-stk-note");
   p.setAttribute("aria-label", "Stickers");
   tabs.setAttribute("role", "tablist");
   tabs.setAttribute("aria-label", "Sticker lists");
   grid.setAttribute("role", "tabpanel");
   note.setAttribute("role", "status");
   const tabBtn = (key, label, ic) => {
    const b = button("wa-stk-tab", icon(ic, 18, 1.9));
    b.setAttribute("role", "tab");
    b.append(el("span", "", label));
    b.dataset.tab = key;
    b.onclick = () => {
     tab = key;
     chosen = true;
     paint();
    };
    return b;
   };
   tabs.append(tabBtn("recents", "Recent", "clock"), tabBtn("favourites", "Favourites", "star"));
   p.append(tabs, grid, note);
   let lists = null, failed = "";
   const tile = item => {
    const b = button("wa-stk-tile", "", "Send sticker" + (item.animated ? ", animated" : ""));
    const img = new Image;
    img.alt = "";
    img.decoding = "async";
    img.loading = "lazy";
    img.draggable = false;
    img.onerror = () => b.remove();
    img.src = "/api/comms/sticker?hash=" + encodeURIComponent(item.hash);
    b.append(img);
    b.onclick = () => send(item, b);
    return b;
   };
   function paint() {
    for (const b of tabs.children) {
     const on = b.dataset.tab === tab;
     b.classList.toggle("on", on);
     b.setAttribute("aria-selected", String(on));
     b.tabIndex = on ? 0 : -1;
    }
    grid.replaceChildren();
    if (failed) {
     grid.append(el("p", "wa-stk-empty", failed));
     return;
    }
    if (!lists) {
     const s = el("p", "wa-stk-empty");
     s.innerHTML = window.M3Kit?.LOADER || "";
     s.append(el("span", "", "Loading stickers"));
     grid.append(s);
     return;
    }
    const items = lists[tab] || [];
    if (!items.length) grid.append(el("p", "wa-stk-empty", tab === "recents" ? "No recent stickers here yet." : "No favourite stickers here yet."));
    for (const it of items) grid.append(tile(it));
    const more = Number(lists.more?.[tab]) || 0;
    if (more) grid.append(el("p", "wa-stk-more", more + (tab === "recents" ? " more recent stickers are" : " more favourites are") + " on your phone only: WhatsApp Web cannot load them."));
   }
   async function send(item, b) {
    if (api.locked() || b.classList.contains("sending")) return;
    const quoteId = api.quote() || "";
    b.classList.add("sending");
    note.textContent = "";
    try {
     const r = await fetch("/api/comms/sticker", {
      method: "POST",
      headers: {
       "Content-Type": "application/json",
       "X-Khalfan-Send": "user"
      },
      body: JSON.stringify({
       account: "whatsapp",
       id: api.thread.id,
       hash: item.hash,
       quoteId: quoteId,
       intentId: crypto.randomUUID()
      }),
      signal: AbortSignal.timeout(1e5)
     });
     const d = await r.json().catch(() => ({}));
     if (!r.ok) throw new Error(d.error || "This sticker was not sent");
     if (d.status !== "sent") note.textContent = "Not confirmed yet. Check the chat before you send it again.";
     if (quoteId) api.clearQuote();
     api.refresh?.();
    } catch (e) {
     note.textContent = e.message || "This sticker was not sent";
    } finally {
     b.classList.remove("sending");
    }
   }
   swap(() => {
    c.form.after(p);
    c.form.classList.add("wa-stk-open");
   });
   btn.setAttribute("aria-expanded", "true");
   btn.classList.add("on");
   btn.setAttribute("aria-label", "Close stickers");
   btn.title = "Close stickers";
   window.history.pushState({
    waStickers: true
   }, "");
   onPop = () => close(true);
   addEventListener("popstate", onPop);
   c.input.addEventListener("focus", onFocus);
   paint();
   loadStickers().then(v => {
    if (panel !== p) return;
    lists = v;
    if (!chosen && !v.recents.length && v.favourites.length) tab = "favourites";
    paint();
   }, e => {
    if (panel !== p) return;
    failed = e.message || "Stickers are unavailable right now";
    paint();
   });
  }
  function close(fromHistory = false) {
   if (!panel) return;
   const p = panel;
   panel = null;
   removeEventListener("popstate", onPop);
   c.input.removeEventListener("focus", onFocus);
   swap(() => {
    p.remove();
    c.form.classList.remove("wa-stk-open");
   });
   btn.setAttribute("aria-expanded", "false");
   btn.classList.remove("on");
   btn.setAttribute("aria-label", "Stickers");
   btn.title = "Stickers";
   if (!fromHistory && window.history.state?.waStickers) window.history.back();
  }
  return {
   toggle: () => panel ? close() : open(),
   close: close,
   isOpen: () => !!panel
  };
 }
 function mount(ctx) {
  mounts.get(ctx.thread.id)?.destroy();
  const box = el("div", "fn-messages wa-outbox");
  box.setAttribute("aria-label", "Sending");
  ctx.history.append(box);
  const api = {
   ...ctx,
   snack: ctx.snack || (() => {}),
   locked: () => false,
   quote: () => null,
   clearQuote() {},
   takeText: () => "",
   restoreText() {},
   pick() {}
  };
  const seen = new Set, heldMsgs = new Map, released = new Set, parts = [];
  let lastRefresh = 0, lateTimer = 0;
  function render(structure = false, toEnd = false) {
   if (!box.isConnected) return;
   const draw = () => {
    const nodes = [];
    for (const batch of batchesOf(ctx.thread.id)) for (const g of groups(batch)) nodes.push(bubble(g, api));
    box.replaceChildren(...nodes);
   };
   if (ctx.keeper) ctx.keeper.swap(draw); else draw();
   if (toEnd) ctx.keeper?.toEnd();
  }
  function check() {
   const list = itemsOf(ctx.thread.id), done = [];
   for (const batch of batchesOf(ctx.thread.id)) {
    if (!batch.every(i => [ "sent", "failed", "unknown" ].includes(i.state))) continue;
    const sent = batch.filter(i => i.state === "sent");
    if (!sent.length) continue;
    const arrived = sent.every(i => i.messageId && seen.has(i.messageId));
    for (const i of batch) i.doneAt = i.doneAt || Date.now();
    const late = Date.now() - Math.max(...batch.map(i => i.doneAt)) > 2e4;
    if (arrived || late) done.push(...sent);
   }
   const busy = list.some(i => !done.includes(i) && (i.state === "sending" || i.state === "queued"));
   if (!done.length && (busy || !heldMsgs.size)) {
    const waiting = list.some(i => i.state === "sent" && i.messageId && !seen.has(i.messageId));
    if (waiting && Date.now() - lastRefresh > 3e3) {
     lastRefresh = Date.now();
     ctx.refresh?.();
    }
    if (list.some(i => i.state === "sent")) {
     clearTimeout(lateTimer);
     lateTimer = setTimeout(check, 21e3);
    }
    return;
   }
   for (const i of done) {
    const k = list.indexOf(i);
    if (k >= 0) list.splice(k, 1);
   }
   const mine = new Set(done.map(i => i.messageId)), release = [];
   for (const [id, m] of heldMsgs) if (mine.has(id) || !busy) {
    release.push(m);
    heldMsgs.delete(id);
    released.add(id);
   }
   remember();
   const swap = () => {
    render();
    if (release.length) ctx.merge(release);
   };
   ctx.keeper ? ctx.keeper.swap(swap) : swap();
  }
  function filter(messages) {
   const list = itemsOf(ctx.thread.id), ours = new Set(list.filter(i => i.state === "sent" && i.messageId).map(i => i.messageId));
   const busy = list.filter(i => i.state === "sending" || i.state === "queued"), since = busy.length ? Math.min(...busy.map(i => i.at || Date.now())) - 1e4 : Infinity;
   const out = [];
   for (const m of messages || []) {
    if (m?.id) seen.add(m.id);
    const maybe = !!m?.fromMe && !!m.hasMedia && [ "image", "video", "document" ].includes(m.type) && (m.timestamp || 0) >= since && !ctx.has?.(m.id);
    if (m?.id && !released.has(m.id) && (ours.has(m.id) || maybe)) heldMsgs.set(m.id, m); else out.push(m);
   }
   queueMicrotask(check);
   return out;
  }
  function attach(c) {
   handle.stickers?.close(true);
   for (const n of parts.splice(0)) n.remove();
   Object.assign(api, c);
   const pickers = {};
   const input = (key, accept, capture, multiple) => {
    const f = el("input");
    f.type = "file";
    f.hidden = true;
    if (accept) f.accept = accept;
    if (capture) f.setAttribute("capture", capture);
    f.multiple = multiple;
    f.dataset.waPicker = key;
    c.form.append(f);
    pickers[key] = f;
    parts.push(f);
    return f;
   };
   input("gallery", "image/*,video/*", "", true);
   input("camera", "image/*", "environment", false);
   input("video", "video/*", "environment", false);
   input("document", "", "", true);
   let onPicked = null;
   for (const [key, f] of Object.entries(pickers)) f.onchange = () => {
    const files = [ ...f.files || [] ];
    f.value = "";
    const cb = onPicked;
    onPicked = null;
    if (!files.length) return;
    if (cb) cb(files); else openEditor(api, files, key === "document" ? "document" : "media");
   };
   api.pick = (key, cb = null) => {
    if (api.locked()) return;
    onPicked = cb;
    pickers[key].click();
   };
   const clip = button("wa-clip", icon("clip", 22, 1.9), "Attach");
   clip.setAttribute("aria-haspopup", "dialog");
   const cam = button("wa-cam", icon("camera", 22, 1.9), "Camera");
   clip.onclick = () => sheet();
   cam.onclick = () => api.pick("camera");
   c.field.append(clip, cam);
   parts.push(clip, cam);
   handle.cam = cam;
   const stk = button("wa-stk-btn", icon("sticker", 22, 1.9), "Stickers");
   stk.setAttribute("aria-expanded", "false");
   c.field.insertBefore(stk, c.input);
   parts.push(stk);
   const tray = stickerTray(api, c, stk);
   stk.onclick = () => tray.toggle();
   handle.stickers = tray;
   function sheet() {
    if (api.locked()) return;
    const d = el("dialog", "wa-attach");
    d.setAttribute("aria-label", "Attach");
    const grid = el("div", "wa-attach-grid");
    for (const [key, label, ic, tone] of [ [ "gallery", "Gallery", "gallery", "g" ], [ "camera", "Camera", "camera", "c" ], [ "video", "Video", "video", "v" ], [ "document", "Document", "doc", "d" ] ]) {
     const b = button("wa-attach-item tone-" + tone, "", label);
     const dot = el("span", "wa-attach-dot");
     dot.innerHTML = icon(ic, 24, 1.9);
     b.append(dot, el("span", "wa-attach-label", label));
     b.dataset.pick = key;
     b.onclick = () => {
      after = () => api.pick(key);
      d.close();
     };
     grid.append(b);
    }
    d.append(grid);
    document.body.append(d);
    const r = c.form.getBoundingClientRect();
    d.style.setProperty("--wa-attach-bottom", Math.max(12, innerHeight - r.top + 8) + "px");
    let after = null;
    history.pushState({
     waAttach: true
    }, "");
    const onPop = () => {
     if (d.open) d.close();
    };
    window.addEventListener("popstate", onPop);
    d.addEventListener("close", () => {
     window.removeEventListener("popstate", onPop);
     d.remove();
     const next = after;
     after = null;
     if (!history.state?.waAttach) return next?.();
     const landed = () => {
      window.removeEventListener("popstate", landed);
      clearTimeout(guard);
      next?.();
     };
     const guard = setTimeout(landed, 600);
     window.addEventListener("popstate", landed);
     history.back();
    });
    d.addEventListener("click", e => {
     if (e.target === d) d.close();
    });
    d.showModal();
   }
  }
  const handle = {
   box: box,
   ctx: api,
   render: render,
   check: check,
   filter: filter,
   attach: attach,
   open: (files, as = "media") => openEditor(api, files, as),
   alive: () => ctx.alive?.() !== false,
   update(isEmpty) {
    if (handle.cam) handle.cam.hidden = !isEmpty;
   },
   destroy() {
    handle.stickers?.close(true);
    clearTimeout(lateTimer);
    box.remove();
    for (const n of parts.splice(0)) n.remove();
    if (mounts.get(ctx.thread.id) === handle) mounts.delete(ctx.thread.id);
   }
  };
  mounts.set(ctx.thread.id, handle);
  render();
  return handle;
 }
 function play(src, {poster: poster = "", title: title = "", sub: sub = "", caption: caption = ""} = {}) {
  return window.M3Kit?.gallery([ {
   kind: "video",
   src: src,
   poster: poster,
   title: title,
   sub: sub,
   caption: caption
  } ], 0);
 }
 restore();
 window.KhalfanWaMedia = {
  mount: mount,
  play: play,
  poster: id => posters.get(id) || "",
  kindOf: kindOf,
  _outbox: outbox
 };
})();
