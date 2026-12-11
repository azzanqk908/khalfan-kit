(function() {
 const HOLD_MS = 420, MIN_SECONDS = 1, MAX_SECONDS = 600, WARN_SECONDS = 570, SLOW_MS = 8e3, GUARD_MS = 300, BARS = 44;
 const ID = /^[a-f0-9-]{36}$/;
 const SVG = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" stroke="none"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>',
  text: '<path d="M4 7V5h12v2M10 5v14M7 19h6M15 13h6M15 17h4"/>',
  send: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>',
  retry: '<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18A8 8 0 0 1 5 15"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  spark: '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>',
  chevL: '<path d="m15 6-6 6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>'
 };
 const icon = (name, size = 20, sw = 2) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG[name] + "</svg>";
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
  if (label) b.setAttribute("aria-label", label);
  return b;
 };
 const clock = s => {
  s = Math.max(0, Math.floor(s || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
 };
 const spoken = s => {
  s = Math.max(1, Math.round(s || 0));
  return s < 60 ? s + " seconds" : Math.floor(s / 60) + " minutes " + s % 60 + " seconds";
 };
 const vibrate = p => {
  try {
   navigator.vibrate?.(p);
  } catch {}
 };
 const pack = a => (a || []).map(v => Math.max(0, Math.min(9, Math.round(v * 9)))).join("");
 const unpack = s => [ ...String(s || "") ].map(c => Number(c) / 9);
 function bucket(levels, n) {
  if (!levels.length) return Array(n).fill(.15);
  const out = [];
  for (let i = 0; i < n; i++) {
   const a = Math.floor(i * levels.length / n), b = Math.max(a + 1, Math.floor((i + 1) * levels.length / n));
   out.push(Math.max(...levels.slice(a, b)));
  }
  const top = Math.max(.05, ...out);
  return out.map(v => Math.max(.08, v / top));
 }
 const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
 function create(ctx) {
  let state = "idle";
  let rec = null, stream = null, chunks = [], mime = "", audioCtx = null, analyser = null, raf = 0, tick = 0, wake = null;
  let levels = [], recStart = 0, recElapsed = 0, pressActive = false, pressAt = 0, pressX = 0, releasedAfter = 0, armed = false, warned = false;
  let note = null, player = null, rate = 1, guardUntil = 0, wantText = false, sending = false, sendError = "", hintTimer = 0;
  const mic = button("m3-vn-mic", icon("mic", 20, 1.9), "Voice note. Hold to record, or tap to record hands-free");
  const live = el("div", "m3-vn-live");
  live.setAttribute("aria-live", "polite");
  const banner = el("div", "m3-vn-banner");
  banner.setAttribute("role", "alert");
  banner.hidden = true;
  const hint = el("span", "m3-vn-hint");
  hint.hidden = true;
  const hold = el("div", "m3-vn-hold");
  hold.hidden = true;
  const chip = el("p", "m3-vn-chip");
  const pill = el("div", "m3-vn-pill");
  const bin = el("span", "m3-vn-bin");
  bin.innerHTML = icon("trash", 20);
  const holdTime = el("span", "m3-vn-time", "0:00");
  const holdWave = el("canvas", "m3-vn-wave");
  pill.append(bin, el("span", "m3-vn-dot"), el("span", "m3-vn-rec", "Recording"), holdTime, holdWave);
  hold.append(chip, pill);
  const panel = el("section", "m3-vn-panel");
  panel.hidden = true;
  panel.setAttribute("aria-label", "Recording a voice note for " + ctx.name);
  const card = el("div", "m3-vn-card");
  card.hidden = true;
  card.setAttribute("role", "group");
  const label = el("div", "m3-vn-label");
  label.hidden = true;
  ctx.field.append(mic);
  ctx.actions.append(hold);
  ctx.form.prepend(banner);
  ctx.form.insertBefore(label, ctx.actions);
  ctx.form.insertBefore(panel, ctx.actions);
  ctx.form.insertBefore(card, ctx.actions);
  ctx.form.append(live, hint);
  const announce = text => {
   live.textContent = "";
   setTimeout(() => {
    live.textContent = text;
   }, 30);
  };
  const pop = () => ctx.form.classList.toggle("m3-vn-pop", state === "hold" || !hint.hidden);
  function showHint(text) {
   clearTimeout(hintTimer);
   hint.textContent = text;
   hint.hidden = false;
   pop();
   hintTimer = setTimeout(() => {
    hint.hidden = true;
    pop();
   }, 2600);
  }
  function showBanner(text, retry) {
   banner.replaceChildren();
   banner.hidden = false;
   const b = el("span", "m3-vn-banner-icon");
   b.innerHTML = icon("alert", 18);
   banner.append(b, el("span", "m3-vn-banner-text", text));
   if (retry) {
    const r = button("m3-vn-banner-btn", null);
    r.textContent = "Try again";
    r.onclick = retry;
    banner.append(r);
   }
   const x = button("m3-vn-banner-x", icon("close", 16), "Dismiss");
   x.onclick = () => {
    banner.hidden = true;
   };
   banner.append(x);
  }
  function micTrouble(e) {
   const name = e?.name || "";
   if (name === "NotAllowedError" || name === "SecurityError") showBanner("The microphone is off for Khalfan. Turn it on in Settings, Apps, Khalfan, Permissions.", () => {
    banner.hidden = true;
    begin("free");
   }); else if (name === "NotFoundError") showBanner("No microphone was found on this phone."); else showBanner("The microphone could not start" + (name === "NotReadableError" ? ": another app may be using it." : "."), () => {
    banner.hidden = true;
    begin("free");
   });
  }
  async function begin(kind) {
   if (state !== "idle" || ctx.locked()) return false;
   banner.hidden = true;
   state = "starting";
   try {
    stream = await navigator.mediaDevices.getUserMedia({
     audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
     }
    });
   } catch (e) {
    state = "idle";
    micTrouble(e);
    render();
    return false;
   }
   if (!ctx.alive() || state !== "starting") {
    stopTracks();
    if (state === "starting") state = "idle";
    return false;
   }
   mime = [ "audio/webm;codecs=opus", "audio/webm", "audio/mp4" ].find(m => window.MediaRecorder?.isTypeSupported?.(m)) || "";
   try {
    rec = new MediaRecorder(stream, mime ? {
     mimeType: mime,
     audioBitsPerSecond: 32e3
    } : {});
   } catch {
    stopTracks();
    state = "idle";
    showBanner("This phone cannot record voice notes here.");
    render();
    return false;
   }
   chunks = [];
   levels = [];
   recElapsed = 0;
   warned = false;
   recStart = performance.now();
   rec.ondataavailable = e => {
    if (e.data?.size) chunks.push(e.data);
   };
   for (const track of stream.getAudioTracks()) track.onended = () => interrupt("call");
   try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    audioCtx.createMediaStreamSource(stream).connect(analyser);
   } catch {
    analyser = null;
   }
   rec.start(1e3);
   state = kind === "free" ? "free" : "hold";
   navigator.wakeLock?.request("screen").then(w => {
    if (rec) wake = w; else w.release().catch(() => {});
   }).catch(() => {});
   vibrate(12);
   announce("Recording started");
   tick = setInterval(onTick, 250);
   sampleLevels();
   render();
   return true;
  }
  function stopTracks() {
   try {
    stream?.getTracks().forEach(t => {
     t.onended = null;
     t.stop();
    });
   } catch {}
   stream = null;
  }
  function elapsed() {
   return recElapsed + (state === "paused" || !rec ? 0 : (performance.now() - recStart) / 1e3);
  }
  function onTick() {
   const s = elapsed(), text = clock(s);
   holdTime.textContent = text;
   const t = panel.querySelector(".m3-vn-time");
   if (t) t.textContent = text;
   if (s >= WARN_SECONDS && !warned) {
    warned = true;
    announce("30 seconds left");
    render();
   }
   if (s >= MAX_SECONDS) finish("Voice notes can be up to 10 minutes.");
  }
  function sampleLevels() {
   cancelAnimationFrame(raf);
   let last = 0;
   const loop = now => {
    if (!rec) return;
    if (analyser && state !== "paused" && now - last >= 90) {
     last = now;
     const d = new Uint8Array(analyser.fftSize);
     analyser.getByteTimeDomainData(d);
     let sum = 0;
     for (const v of d) {
      const x = (v - 128) / 128;
      sum += x * x;
     }
     levels.push(Math.min(1, Math.sqrt(sum / d.length) * 4));
     if (levels.length > 7e3) levels.shift();
     drawLive();
    }
    raf = requestAnimationFrame(loop);
   };
   raf = requestAnimationFrame(loop);
  }
  function drawLive() {
   const canvas = state === "hold" ? holdWave : panel.querySelector(".m3-vn-wave");
   if (!canvas || !canvas.clientWidth) return;
   const dpr = devicePixelRatio || 1, w = canvas.width = Math.round(canvas.clientWidth * dpr), h = canvas.height = Math.round(32 * dpr);
   const g = canvas.getContext("2d"), bar = 3 * dpr, gap = 2 * dpr, n = Math.floor(w / (bar + gap)), show = levels.slice(-n);
   g.clearRect(0, 0, w, h);
   g.fillStyle = armed || state === "paused" ? css("--m3-outline") : css("--rose");
   show.forEach((v, i) => {
    const bh = Math.max(3 * dpr, v * h), x = w - (show.length - i) * (bar + gap);
    g.fillRect(x, (h - bh) / 2, bar, bh);
   });
  }
  function teardown() {
   clearInterval(tick);
   cancelAnimationFrame(raf);
   stopTracks();
   try {
    audioCtx?.close();
   } catch {}
   audioCtx = null;
   analyser = null;
   rec = null;
   try {
    wake?.release();
   } catch {}
   wake = null;
  }
  function stopRecorder() {
   return new Promise(resolve => {
    const r = rec;
    if (!r) return resolve(null);
    const duration = elapsed();
    let done = false;
    const settle = () => {
     if (done) return;
     done = true;
     const blob = new Blob(chunks, {
      type: r.mimeType || mime || "audio/webm"
     });
     teardown();
     resolve({
      blob: blob,
      duration: duration
     });
    };
    r.onstop = settle;
    try {
     if (r.state !== "inactive") r.stop(); else settle();
    } catch {
     settle();
    }
    setTimeout(settle, 1500);
   });
  }
  async function finish(reason = "") {
   if (!rec || ![ "hold", "free", "paused" ].includes(state)) return;
   const kept = levels.slice(), out = await stopRecorder();
   state = "idle";
   resetMic();
   if (!out || !out.blob.size || out.duration < MIN_SECONDS) {
    render();
    showHint("Hold to record, or tap for hands-free");
    announce("Too short. Nothing was kept.");
    return;
   }
   openDraft({
    blob: out.blob,
    duration: out.duration,
    levels: bucket(kept, BARS),
    reason: reason
   });
  }
  async function discardRecording(withUndo) {
   if (!rec) return;
   const kept = levels.slice(), out = await stopRecorder();
   state = "idle";
   resetMic();
   render();
   vibrate([ 20, 40, 20 ]);
   if (!withUndo || !out || out.duration < MIN_SECONDS) {
    announce("Recording deleted");
    return;
   }
   ctx.snack("Recording deleted", "Undo", () => {
    if (state === "idle" && !note) openDraft({
     blob: out.blob,
     duration: out.duration,
     levels: bucket(kept, BARS),
     reason: ""
    });
   }, 5e3);
  }
  function interrupt(why) {
   stopPlayback();
   if (!rec) return;
   const reason = why === "thread" ? "Recording stopped when you left this chat." : why === "call" ? "Recording stopped when the phone needed the microphone." : "Recording stopped when you left Khalfan.";
   finish(reason);
  }
  function openDraft(n) {
   clearTimeout(note?.deleteTimer);
   note = {
    ...n,
    url: URL.createObjectURL(n.blob),
    stored: null,
    tstate: "pending",
    text: "",
    edited: null,
    slow: false,
    uploadError: ""
   };
   sendError = "";
   state = "review";
   guardUntil = performance.now() + GUARD_MS;
   announce("Recording stopped, " + spoken(n.duration) + ", ready to review");
   note.upload = upload(note);
   render();
  }
  function upload(n) {
   n.uploadError = "";
   const fd = new FormData;
   fd.append("file", n.blob, "voice" + ((n.blob.type || "").includes("mp4") ? ".m4a" : ".webm"));
   const p = ctx.api("/api/comms/voice", {
    method: "POST",
    body: fd
   }).then(r => {
    if (!ID.test(r?.stored || "")) throw new Error("The server did not keep this voice note");
    if (note !== n) {
     ctx.del(r.stored);
     return null;
    }
    n.stored = r.stored;
    if (r.duration) n.duration = r.duration;
    persist();
    transcribe(n);
    return r;
   }).catch(e => {
    if (note === n) {
     n.uploadError = e.message || "It did not reach the server";
     render();
    }
    throw e;
   });
   p.catch(() => {});
   return p;
  }
  async function transcribe(n) {
   if (!n.stored) return;
   n.tstate = "pending";
   n.slow = false;
   render();
   const slow = setTimeout(() => {
    if (note === n && n.tstate === "pending") {
     n.slow = true;
     render();
    }
   }, SLOW_MS);
   try {
    const r = await ctx.post("/api/comms/voice/transcribe", {
     stored: n.stored
    });
    if (note !== n) return;
    n.text = String(r?.text || "").trim();
    n.tstate = n.text ? "done" : "empty";
    announce(n.text ? "Transcript ready" : "No speech found in this note");
   } catch {
    if (note === n) n.tstate = "failed";
   } finally {
    clearTimeout(slow);
    if (note === n) {
     persist();
     render();
     if (wantText) {
      wantText = false;
      if (n.tstate === "done") toText();
     }
    }
   }
  }
  function persist() {
   if (!note?.stored) {
    if (ctx.draft.voice) {
     delete ctx.draft.voice;
     ctx.save();
    }
    return;
   }
   ctx.draft.voice = {
    stored: note.stored,
    duration: note.duration,
    levels: pack(note.levels),
    tstate: note.tstate,
    text: note.text,
    edited: note.edited,
    mode: state === "text" ? "text" : "voice",
    reason: note.reason || ""
   };
   ctx.save();
  }
  function restore() {
   const v = ctx.draft.voice;
   if (!v || !ID.test(v.stored || "")) {
    if (v) {
     delete ctx.draft.voice;
     ctx.save();
    }
    return;
   }
   note = {
    blob: null,
    url: "/api/comms/voice/" + v.stored,
    stored: v.stored,
    duration: Number(v.duration) || 0,
    levels: v.levels ? unpack(v.levels) : bucket([], BARS),
    tstate: v.tstate || "pending",
    text: v.text || "",
    edited: typeof v.edited === "string" ? v.edited : null,
    reason: v.reason || "",
    slow: false,
    uploadError: "",
    upload: Promise.resolve()
   };
   state = v.mode === "text" ? "text" : "review";
   if (note.tstate === "pending") transcribe(note);
  }
  function clearNote() {
   stopPlayback();
   if (note?.url?.startsWith("blob:")) URL.revokeObjectURL(note.url);
   note = null;
   wantText = false;
   sendError = "";
   if (ctx.draft.voice) {
    delete ctx.draft.voice;
    ctx.save();
   }
  }
  function remove() {
   if (!note || sending) return;
   const keep = note, wasState = state;
   stopPlayback();
   note = null;
   wantText = false;
   state = "idle";
   if (ctx.draft.voice) {
    delete ctx.draft.voice;
    ctx.save();
   }
   if (wasState === "text") ctx.setText("");
   render();
   announce("Voice note deleted");
   keep.deleteTimer = setTimeout(() => {
    if (note !== keep && keep.stored) ctx.del(keep.stored);
   }, 5600);
   ctx.snack("Voice note deleted", "Undo", () => {
    if (note || state !== "idle") return;
    clearTimeout(keep.deleteTimer);
    note = keep;
    state = "review";
    persist();
    render();
    announce("Voice note restored");
   }, 5e3);
  }
  function toText() {
   if (!note || sending) return;
   if (note.tstate === "pending") {
    wantText = true;
    render();
    return;
   }
   if (note.tstate !== "done") return;
   stopPlayback();
   state = "text";
   render();
   ctx.setText(note.edited ?? note.text);
   persist();
   ctx.input.focus();
   announce("The transcript is in the message field");
  }
  function backToVoice() {
   if (!note) return;
   const v = ctx.input.value.trim();
   note.edited = v && v !== note.text.trim() ? v : null;
   state = "review";
   ctx.setText("");
   persist();
   render();
   announce("Back to the voice note");
  }
  async function sendVoice() {
   if (!note || sending || ctx.locked() || performance.now() < guardUntil) return;
   sending = true;
   sendError = "";
   stopPlayback();
   render();
   const n = note;
   try {
    if (!n.stored) await n.upload;
    if (!n.stored) throw new Error(n.uploadError || "This voice note did not reach the server");
    const att = {
     stored: n.stored,
     name: "Voice note.ogg",
     voice: true,
     duration: n.duration
    };
    const transcript = (n.edited ?? n.text ?? "").trim();
    if (transcript) {
     att.transcript = transcript;
     att.edited = n.edited != null;
    }
    const r = await ctx.send(att);
    if (note === n && r && r.status === "failed") sendError = r.error || "Not sent.";
   } catch (e) {
    if (note === n) sendError = e.message || "Not sent.";
   } finally {
    sending = false;
    if (note) render();
   }
  }
  function stopPlayback() {
   if (player) {
    player.pause();
    player = null;
   }
   card.classList.remove("playing");
  }
  card._pause = () => {
   player?.pause();
  };
  function togglePlay(at) {
   if (!note) return;
   if (!player) {
    player = new Audio(note.url);
    player.preload = "auto";
    player.playbackRate = rate;
    player.addEventListener("timeupdate", paintProgress);
    player.addEventListener("play", () => {
     card.classList.add("playing");
     render();
    });
    player.addEventListener("pause", () => {
     card.classList.remove("playing");
     render();
    });
    player.addEventListener("ended", () => {
     if (player) player.currentTime = 0;
     paintProgress();
    });
    player.addEventListener("error", () => {
     stopPlayback();
     ctx.snack("This voice note could not be played");
    });
   }
   if (typeof at === "number") {
    const seek = () => {
     if (player?.duration && isFinite(player.duration)) {
      player.currentTime = at * player.duration;
      paintProgress();
     }
    };
    if (player.readyState >= 1) seek(); else player.addEventListener("loadedmetadata", seek, {
     once: true
    });
    if (!player.paused) return;
   }
   if (player.paused) {
    ctx.pauseOthers(card);
    player.play().catch(() => ctx.snack("This voice note could not be played"));
   } else player.pause();
  }
  function paintProgress() {
   const bars = card.querySelectorAll(".m3-vn-bars rect"), time = card.querySelector(".m3-vn-ptime");
   const dur = player?.duration && isFinite(player.duration) ? player.duration : note?.duration || 0;
   const f = player && dur ? player.currentTime / dur : 0, on = Math.round(f * bars.length);
   bars.forEach((b, i) => b.classList.toggle("on", i < on));
   if (time) time.textContent = player && !player.paused || f > 0 ? clock(player.currentTime) : clock(note?.duration);
  }
  function press(x) {
   if (state !== "idle" || ctx.locked()) return;
   pressActive = true;
   pressAt = performance.now();
   pressX = x;
   armed = false;
   releasedAfter = 0;
   begin("hold").then(ok => {
    if (!ok) {
     pressActive = false;
     resetMic();
     return;
    }
    if (!pressActive) {
     if (releasedAfter < HOLD_MS) toFree(); else finish();
    }
   });
  }
  function drag(x) {
   if (!pressActive || state !== "hold") return;
   const dx = Math.min(0, x - pressX), b = bin.getBoundingClientRect(), m = mic.getBoundingClientRect();
   const reach = Math.max(80, m.left + m.width / 2 - (b.left + b.width / 2)), past = Math.min(1, -dx / reach);
   if (past >= 1) {
    pressActive = false;
    discardRecording(false);
    return;
   }
   mic.style.transform = "translateX(" + dx + "px) scale(" + (1.8 - past * .6) + ")";
   const arm = past > .55;
   if (arm !== armed) {
    armed = arm;
    hold.classList.toggle("armed", arm);
    chip.textContent = arm ? "Keep sliding to delete" : "Slide left to cancel. Let go to review.";
    vibrate(12);
   }
  }
  function release() {
   if (!pressActive) return;
   pressActive = false;
   releasedAfter = performance.now() - pressAt;
   if (state !== "hold") return;
   if (releasedAfter < HOLD_MS) toFree(); else finish();
  }
  function lostTouch() {
   if (!pressActive) return;
   pressActive = false;
   releasedAfter = 0;
   if (state === "hold") toFree();
  }
  function toFree() {
   if (state !== "hold") return;
   state = "free";
   resetMic();
   render();
   announce("Recording hands-free. Tap Done to review.");
  }
  function resetMic() {
   mic.style.transform = "";
   armed = false;
   hold.classList.remove("armed");
  }
  mic.addEventListener("touchstart", e => {
   e.preventDefault();
   const t = e.changedTouches[0];
   if (t) press(t.clientX);
  }, {
   passive: false
  });
  mic.addEventListener("touchmove", e => {
   e.preventDefault();
   const t = e.changedTouches[0];
   if (t) drag(t.clientX);
  }, {
   passive: false
  });
  mic.addEventListener("touchend", e => {
   e.preventDefault();
   release();
  }, {
   passive: false
  });
  mic.addEventListener("touchcancel", lostTouch, {
   passive: false
  });
  mic.addEventListener("pointerdown", e => {
   if (e.pointerType === "touch" || e.button !== 0) return;
   e.preventDefault();
   try {
    mic.setPointerCapture(e.pointerId);
   } catch {}
   press(e.clientX);
  });
  mic.addEventListener("pointermove", e => {
   if (e.pointerType !== "touch") drag(e.clientX);
  });
  mic.addEventListener("pointerup", e => {
   if (e.pointerType !== "touch") release();
  });
  mic.addEventListener("pointercancel", e => {
   if (e.pointerType !== "touch") lostTouch();
  });
  mic.addEventListener("keydown", e => {
   if ((e.key === "Enter" || e.key === " ") && state === "idle") {
    e.preventDefault();
    begin("free");
   }
  });
  mic.addEventListener("click", e => e.preventDefault());
  mic.addEventListener("contextmenu", e => e.preventDefault());
  const onVisibility = () => {
   if (document.hidden) interrupt("app");
  };
  document.addEventListener("visibilitychange", onVisibility);
  function bars(levelsToDraw) {
   const n = levelsToDraw.length, w = n * 5 - 2;
   const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
   svg.setAttribute("viewBox", "0 0 " + w + " 28");
   svg.setAttribute("preserveAspectRatio", "none");
   svg.setAttribute("class", "m3-vn-bars");
   svg.setAttribute("aria-hidden", "true");
   levelsToDraw.forEach((v, i) => {
    const h = Math.max(3, Math.round(v * 28)), r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("x", String(i * 5));
    r.setAttribute("y", String((28 - h) / 2));
    r.setAttribute("width", "3");
    r.setAttribute("height", String(h));
    r.setAttribute("rx", "1.5");
    svg.append(r);
   });
   return svg;
  }
  function renderPanel() {
   const paused = state === "paused";
   panel.replaceChildren();
   const head = el("div", "m3-vn-head");
   head.append(el("span", "m3-vn-dot" + (paused ? " paused" : "")), el("span", "m3-vn-rec", paused ? "Paused" : "Recording"), el("span", "m3-vn-time", clock(elapsed())));
   const wave = el("canvas", "m3-vn-wave");
   const help = el("p", "m3-vn-help", warned ? "30 seconds left. Voice notes can be up to 10 minutes." : "Nothing sends until you tap Send.");
   const row = el("div", "m3-vn-row");
   const del = button("m3-vn-icon danger", icon("trash", 20), "Delete recording");
   del.onclick = () => discardRecording(true);
   const pause = button("m3-vn-icon tonal", icon(paused ? "mic" : "pause", 20), paused ? "Resume recording" : "Pause recording");
   pause.onclick = () => {
    if (!rec) return;
    if (state === "free") {
     try {
      rec.pause();
     } catch {}
     recElapsed += (performance.now() - recStart) / 1e3;
     state = "paused";
     announce("Recording paused");
    } else if (state === "paused") {
     try {
      rec.resume();
     } catch {}
     recStart = performance.now();
     state = "free";
     announce("Recording resumed");
    }
    render();
   };
   const done = button("m3-vn-done", icon("stop", 18) + "<span>Done</span>", "Done recording, review it");
   done.onclick = () => finish("");
   row.append(del, pause, done);
   panel.append(head, wave, help, row);
   requestAnimationFrame(drawLive);
  }
  function renderCard() {
   card.replaceChildren();
   card.setAttribute("aria-label", "Voice note to " + ctx.name + ", draft");
   const head = el("div", "m3-vn-head");
   const m = el("span", "m3-vn-headicon");
   m.innerHTML = icon("mic", 16, 2.1);
   const to = el("span", "m3-vn-to", "To " + ctx.name);
   head.append(m, el("span", "m3-vn-title", "Voice note"), to, el("span", "m3-vn-state", sending ? "Sending" : "Draft"));
   card.append(head);
   if (note.reason) card.append(el("p", "m3-vn-reason", note.reason));
   const playerRow = el("div", "m3-vn-player");
   const playing = !!player && !player.paused;
   const play = button("m3-vn-play" + (playing ? " playing" : ""), icon(playing ? "pause" : "play", 18), (playing ? "Pause" : "Play") + " your voice note, " + spoken(note.duration));
   play.onclick = () => togglePlay();
   const scrub = el("div", "m3-vn-scrub");
   scrub.append(bars(note.levels));
   scrub.setAttribute("role", "slider");
   scrub.setAttribute("aria-label", "Seek in your voice note");
   scrub.tabIndex = 0;
   scrub.setAttribute("aria-valuemin", "0");
   scrub.setAttribute("aria-valuemax", String(Math.round(note.duration || 0)));
   scrub.onpointerdown = e => {
    const r = scrub.getBoundingClientRect();
    togglePlay(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
   };
   scrub.onkeydown = e => {
    if (!player?.duration) return;
    if (e.key === "ArrowRight") player.currentTime = Math.min(player.duration, player.currentTime + 5); else if (e.key === "ArrowLeft") player.currentTime = Math.max(0, player.currentTime - 5);
   };
   playerRow.append(play, scrub, el("span", "m3-vn-ptime", clock(note.duration)));
   if (note.duration > 30) {
    const sp = button("m3-vn-speed", null, "Playback speed, " + rate + " times");
    sp.textContent = rate + "×";
    sp.onclick = () => {
     rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
     if (player) player.playbackRate = rate;
     render();
    };
    playerRow.append(sp);
   }
   card.append(playerRow);
   const tx = el("div", "m3-vn-transcript"), reasonId = "vn-reason-" + Math.random().toString(36).slice(2);
   const tlabel = (text, spark = true) => {
    const l = el("div", "m3-vn-tlabel");
    if (spark) l.innerHTML = icon("spark", 13, 2.2);
    l.append(el("span", "", text));
    return l;
   };
   const retry = (text, fn) => {
    const r = button("m3-vn-retry", icon("retry", 16, 2.2) + "<span>" + text + "</span>");
    r.onclick = fn;
    return r;
   };
   let canText = false;
   if (note.uploadError) {
    const p = el("p", "m3-vn-note", "This voice note did not reach the server. " + note.uploadError);
    p.id = reasonId;
    tx.append(el("div", "m3-vn-fail"));
    tx.lastChild.append(p, retry("Try again", () => {
     note.upload = upload(note);
     render();
    }));
   } else if (note.tstate === "pending") {
    tx.append(tlabel(wantText ? "Transcribing, then it moves to the text field" : "Transcribing"), el("span", "m3-vn-shim"), el("span", "m3-vn-shim short"));
    if (note.slow) tx.append(el("p", "m3-vn-note", "Taking longer than usual. You can send the voice now."));
    canText = true;
   } else if (note.tstate === "done") {
    tx.append(tlabel(note.edited != null ? "Transcript, as you corrected it" : "Transcript"));
    const p = el("p", "m3-vn-text", note.edited ?? note.text);
    p.dir = "auto";
    tx.append(p);
    canText = true;
   } else {
    const p = el("p", "m3-vn-note", note.tstate === "empty" ? "No speech found in this note. It can still go as a voice note." : "Could not transcribe this one. It can still go as a voice note.");
    p.id = reasonId;
    const box = el("div", "m3-vn-fail");
    box.append(p);
    if (note.tstate === "failed") box.append(retry("Try again", () => transcribe(note)));
    tx.append(box);
   }
   card.append(tx);
   if (sendError) {
    const e = el("div", "m3-vn-error");
    e.setAttribute("role", "alert");
    const i = el("span", "");
    i.innerHTML = icon("alert", 18, 2.1);
    e.append(i, el("span", "m3-vn-error-text", sendError + " Your voice note is kept."));
    card.append(e);
   }
   const row = el("div", "m3-vn-row");
   const del = button("m3-vn-icon soft-danger", icon("trash", 20), "Delete voice note");
   del.onclick = () => {
    if (performance.now() >= guardUntil) remove();
   };
   const text = button("m3-vn-tonal", icon("text", 20) + "<span>" + (wantText ? "Transcribing…" : "Turn into text") + "</span>");
   if (!canText || sending) {
    text.disabled = true;
    text.setAttribute("aria-disabled", "true");
    if (!canText) text.setAttribute("aria-describedby", reasonId);
   }
   if (wantText) text.setAttribute("aria-busy", "true");
   text.onclick = () => {
    if (performance.now() >= guardUntil) toText();
   };
   const send = button("m3-vn-send", "<span>" + (sending ? "Sending…" : sendError ? "Try again" : "Send voice") + "</span>" + icon("send", 18, 2.2), "Send voice note to " + ctx.name);
   send.disabled = sending || ctx.locked();
   send.onclick = sendVoice;
   row.append(del, text, send);
   card.append(row);
   paintProgress();
  }
  function renderLabel() {
   label.replaceChildren();
   const i = el("span", "m3-vn-headicon");
   i.innerHTML = icon("mic", 14, 2.2);
   const back = button("m3-vn-back", icon("back", 16, 2.2) + "<span>Back to voice note</span>");
   back.onclick = backToVoice;
   label.append(i, el("span", "m3-vn-title", "From your voice note"), back, el("p", "m3-vn-help", "Check the text. It sends as a normal message."));
  }
  function render() {
   const recording = state === "hold" || state === "starting";
   hold.hidden = state !== "hold";
   if (state === "hold") chip.textContent = armed ? "Keep sliding to delete" : "Slide left to cancel. Let go to review.";
   mic.classList.toggle("rec", recording);
   panel.hidden = !(state === "free" || state === "paused");
   card.hidden = !(state === "review" && note);
   label.hidden = !(state === "text" && note);
   ctx.actions.hidden = state === "free" || state === "paused" || state === "review" && !!note;
   ctx.form.classList.toggle("m3-vn-texting", state === "text");
   pop();
   if (!panel.hidden) renderPanel();
   if (!card.hidden) renderCard();
   if (!label.hidden) renderLabel();
   update();
  }
  let empty = true;
  function update(isEmpty) {
   if (typeof isEmpty === "boolean") empty = isEmpty;
   const showMic = state === "idle" && empty && !ctx.locked() || state === "starting" || state === "hold";
   mic.hidden = !showMic;
   ctx.sendGroup.hidden = showMic;
  }
  function inputChanged() {
   if (state !== "text" || !note) return;
   const v = ctx.input.value.trim();
   note.edited = v && v !== note.text.trim() ? v : null;
   if (ctx.draft.voice) ctx.draft.voice.edited = note.edited;
  }
  function sent() {
   const n = note, wasText = state === "text";
   if (n?.stored && wasText) ctx.del(n.stored);
   clearNote();
   state = "idle";
   render();
  }
  function destroy() {
   document.removeEventListener("visibilitychange", onVisibility);
   stopPlayback();
   clearTimeout(hintTimer);
  }
  restore();
  render();
  return {
   mic: mic,
   update: update,
   refresh: render,
   inputChanged: inputChanged,
   sent: sent,
   interrupt: interrupt,
   destroy: destroy,
   get state() {
    return state;
   },
   get idle() {
    return state === "idle";
   }
  };
 }
 window.KhalfanWaVoice = {
  create: create,
  bucket: bucket,
  pack: pack,
  unpack: unpack,
  clock: clock
 };
})();
