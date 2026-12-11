(() => {
 const CONV = "main", MAX_TILES = 6, ANG = 40 * Math.PI / 180, SIN = Math.sin(ANG), COS = Math.cos(ANG);
 const clamp = (a, v, b) => Math.max(a, Math.min(b, v));
 const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
 const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 const anim = (el, frames, ms, easing) => {
  if (reduce() || !el) return null;
  try {
   return el.animate(frames, {
    duration: ms,
    easing: easing
   });
  } catch {
   return el.animate(frames, {
    duration: ms,
    easing: "cubic-bezier(.3,1.3,.5,1)"
   });
  }
 };
 const TB = () => window.ThoughtBubbles;
 let sp = null;
 function metrics(ts) {
  const W = ts.clientWidth, R = clamp(40, W * .15, 56);
  const r0 = Math.min(R + clamp(46, W * .12, 70), W / 2 - 62), rl = Math.min(W / 2 - 46, r0 + 24);
  return {
   W: W,
   R: R,
   r0: r0,
   rl: rl,
   liveY: r0 * SIN + 58,
   cloudY: -(r0 * SIN + 44),
   capw: Math.min(W - 32, 340),
   cloudw: Math.min(W - 24, 320)
  };
 }
 function slotPos(m, k, age) {
  const side = k % 2 ? 1 : -1, row = [ 1, -1, 0 ][k >> 1], d = age * 3;
  return row === 0 ? [ side * (m.rl + d), 0 ] : [ side * (m.r0 + d) * COS, row * (m.r0 + d) * SIN ];
 }
 const setPos = (el, x, y, s = 1, o = 1) => {
  el.style.setProperty("--fbx", x + "px");
  el.style.setProperty("--fby", y + "px");
  el.style.setProperty("--s", s);
  el.style.setProperty("--o", o);
 };
 const BARS = 37;
 function barLayer(host, dialog) {
  host.querySelector(".ts-morph")?.remove();
  const cv = host.querySelector("#liveWaveform"), W = cv.clientWidth || host.clientWidth, gap = W / (BARS + 5), bw = Math.max(3, gap * .43);
  const layer = document.createElement("div");
  layer.className = "ts-morph";
  layer.setAttribute("aria-hidden", "true");
  const color = getComputedStyle(dialog).getPropertyValue("--voice-color").trim() || "#72988e", bars = [];
  for (let i = 0; i < BARS; i++) {
   const p = i / (BARS - 1), env = Math.pow(Math.sin(p * Math.PI), .75), x = (W - gap * (BARS - 1)) / 2 + i * gap;
   const el = document.createElement("i");
   el.className = "ts-bar";
   Object.assign(el.style, {
    left: x - bw / 2 + "px",
    width: bw + "px",
    background: color,
    opacity: String(.35 + env * .65)
   });
   layer.append(el);
   bars.push({
    el: el,
    x: x,
    env: env,
    dx: W / 2 - x,
    dist: Math.abs(i - (BARS - 1) / 2)
   });
  }
  host.append(layer);
  return {
   layer: layer,
   bars: bars,
   bw: bw
  };
 }
 const setH = (b, h) => {
  b.el.style.height = h + "px";
  b.el.style.marginTop = -h / 2 + "px";
 };
 function droplets(s, n) {
  const cols = [ "--tb-orb-1", "--tb-orb-2", "--tb-orb-3", "--tb-orb-4" ];
  for (let i = 0; i < n; i++) {
   const d = document.createElement("i"), a = i / n * Math.PI * 2 + Math.random() * .5, r = 46 + Math.random() * 40, sz = 5 + Math.random() * 7;
   d.className = "ts-drop";
   Object.assign(d.style, {
    width: sz + "px",
    height: sz + "px",
    margin: -sz / 2 + "px 0 0 " + -sz / 2 + "px",
    background: "var(" + cols[i % 4] + ")"
   });
   s.orb.append(d);
   const x = Math.cos(a) * r, y = Math.sin(a) * r * .8;
   d.animate([ {
    transform: "translate(0,0) scale(.4)",
    opacity: 1
   }, {
    transform: `translate(${x}px,${y}px) scale(1.1,.8)`,
    opacity: 1,
    offset: .45
   }, {
    transform: `translate(${x * 1.15}px,${y + 42}px) scale(.5,1.3)`,
    opacity: 0
   } ], {
    duration: 720,
    easing: "cubic-bezier(.2,.7,.4,1)",
    fill: "forwards"
   }).onfinish = () => d.remove();
  }
 }
 function morphIn(s, host) {
  const {layer: layer, bars: bars, bw: bw} = barLayer(host, s.dialog);
  s.morph = layer;
  const orbw = s.orb;
  orbw.style.animation = "none";
  let last = 0;
  for (const b of bars) {
   const h = 8 + b.env * (26 + 22 * Math.abs(Math.sin(b.x * .07)));
   setH(b, h);
   const delay = (18 - b.dist) * 9, k = bw / h;
   last = Math.max(last, delay + 640);
   b.el.animate([ {
    transform: "translateX(0) scale(1,1)"
   }, {
    transform: "translateX(0) scale(.75,1.45)",
    offset: .3,
    easing: "cubic-bezier(.55,0,.75,.2)"
   }, {
    transform: `translateX(${b.dx * .85}px) scale(1.4,${k * 2.2})`,
    offset: .82
   }, {
    transform: `translateX(${b.dx}px) scale(1.8,${k * 1.6})`,
    opacity: 0
   } ], {
    duration: 640,
    delay: delay,
    easing: "linear",
    fill: "both"
   });
  }
  orbw.animate([ {
   transform: "scale(0)"
  }, {
   transform: "scale(1.45,.6)",
   offset: .32
  }, {
   transform: "scale(.78,1.28)",
   offset: .52
  }, {
   transform: "scale(1.12,.9)",
   offset: .7
  }, {
   transform: "scale(.96,1.04)",
   offset: .85
  }, {
   transform: "scale(1)"
  } ], {
   duration: 820,
   delay: last - 120,
   easing: "ease-out",
   fill: "backwards"
  });
  setTimeout(() => {
   if (sp === s && !s.ending) {
    droplets(s, 9);
    emit(s);
   }
  }, last + 140);
  setTimeout(() => {
   if (s.morph === layer) {
    layer.remove();
    s.morph = null;
   }
  }, last + 900);
 }
 async function morphOut(s) {
  const host = s.ts.parentNode, orbw = s.orb.querySelector(".tb-orbw");
  orbw.animate([ {
   transform: "scale(1)"
  }, {
   transform: "scale(1.32,.62)"
  } ], {
   duration: 200,
   easing: "cubic-bezier(.3,0,.7,1)",
   fill: "forwards"
  });
  await sleep(200);
  if (sp !== s) return;
  orbw.animate([ {
   transform: "scale(1.32,.62)"
  }, {
   transform: "scale(1.7,.15)",
   opacity: 0
  } ], {
   duration: 140,
   easing: "ease-in",
   fill: "forwards"
  });
  droplets(s, 12);
  const fl = document.createElement("i");
  fl.className = "ts-burst";
  s.orb.append(fl);
  s.dialog.dataset.morph = "1";
  const {layer: layer, bars: bars, bw: bw} = barLayer(host, s.dialog);
  s.morph = layer;
  let last = 0;
  for (const b of bars) {
   const h = 10 + b.env * (40 + 30 * Math.abs(Math.sin(b.x * .057))), k = bw / h, delay = b.dist * 11;
   setH(b, h);
   last = Math.max(last, delay + 900);
   b.el.animate([ {
    transform: `translateX(${b.dx}px) scale(1.6,${k})`,
    opacity: 0
   }, {
    transform: `translateX(${b.dx * .1}px) scale(.8,1.7)`,
    opacity: 1,
    offset: .3
   }, {
    transform: "translateX(0) scale(1.15,.7)",
    offset: .5
   }, {
    transform: "translateX(0) scale(.92,1.18)",
    offset: .68
   }, {
    transform: "translateX(0) scale(1.04,.94)",
    offset: .84
   }, {
    transform: "translateX(0) scale(1,1)"
   } ], {
    duration: 900,
    delay: delay,
    easing: "cubic-bezier(.2,.8,.3,1)",
    fill: "both"
   });
  }
  return last;
 }
 function start() {
  if (sp) return sp;
  const dialog = document.getElementById("liveDialog"), host = dialog?.querySelector(".liveStage");
  if (!dialog || !host || !TB()) return null;
  stop();
  dialog.dataset.work = "1";
  const edge = document.createElement("div");
  edge.className = "ts-edge on";
  edge.innerHTML = "<i></i>";
  dialog.append(edge);
  const ts = document.createElement("div");
  ts.className = "ts";
  ts.setAttribute("aria-hidden", "true");
  ts.innerHTML = '<div class="ts-stage"><div class="ts-aura"></div><div class="ts-orb">' + TB().ORB + "</div></div>";
  host.append(ts);
  const s = {
   dialog: dialog,
   edge: edge,
   ts: ts,
   stage: ts.firstChild,
   orb: ts.querySelector(".ts-orb"),
   cur: null,
   cloud: null,
   cloudAge: 0,
   done: [],
   seq: 0,
   total: 0,
   abort: new AbortController,
   ending: false
  };
  sp = s;
  s.relayout = () => {
   s.m = metrics(ts);
   for (const [k, v] of [ [ "--R", s.m.R ], [ "--capw", s.m.capw ], [ "--cloudw", s.m.cloudw ], [ "--cy", s.m.cloudY ] ]) ts.style.setProperty(k, v + "px");
   if (s.cur?.classList.contains("now")) setPos(s.cur, 0, s.m.liveY);
   arrange(s);
  };
  s.relayout();
  s.ro = new ResizeObserver(() => sp === s && s.relayout());
  s.ro.observe(ts);
  if (!reduce()) morphIn(s, host);
  void follow(s);
  return s;
 }
 function arrange(s) {
  [ ...s.done ].sort((a, b) => b._q - a._q).forEach((b, age) => {
   const [x, y] = slotPos(s.m, b._k, age);
   setPos(b, x, y, 1 - age * .035, 1 - age * .08);
  });
 }
 function emit(s) {
  anim(s.orb.querySelector(".tb-orb"), [ {
   transform: "scale(1.16,.86)"
  }, {
   transform: "none"
  } ], 640, css("--tb-bouncy"));
  if (reduce()) return;
  const r = document.createElement("i");
  r.className = "ts-rip";
  s.orb.append(r);
  setTimeout(() => r.remove(), 1e3);
 }
 function sheen(b) {
  if (reduce()) return;
  const g = b.querySelector(".tb-glass");
  g.querySelector(".tb-sheen")?.remove();
  const x = document.createElement("i");
  x.className = "tb-sheen";
  g.prepend(x);
  setTimeout(() => x.remove(), 1300);
 }
 function bubble(s, kind, word) {
  const b = TB().fb(kind, word);
  setPos(b, 0, 0, .15, 0);
  s.stage.append(b);
  void b.offsetWidth;
  setPos(b, 0, s.m.liveY);
  return b;
 }
 function setDetail(b, text) {
  const cap = b.querySelector(".fb-cap"), d = b.querySelector(".tb-d"), w0 = cap.offsetWidth;
  d.textContent = text;
  b.querySelector(".tb-dwrap").classList.add("open");
  d.classList.remove("in");
  void d.offsetWidth;
  d.classList.add("in");
  const w1 = cap.offsetWidth;
  if (Math.abs(w1 - w0) > 2) {
   const a = anim(cap, [ {
    width: w0 + "px"
   }, {
    width: w1 + "px"
   } ], 560, css("--tb-snappy"));
   if (a) {
    d.style.width = d.offsetWidth + "px";
    a.onfinish = () => {
     d.style.width = "";
    };
   }
  }
 }
 function finishStep(s, b) {
  const same = s.done.find(x => x.dataset.word === b.dataset.word);
  if (same) {
   same._q = s.seq++;
   arrange(s);
   s.merging = Promise.all([ s.merging, TB().merge(b, same) ]);
   return;
  }
  let k = [ ...Array(MAX_TILES).keys() ].find(i => !s.done.some(x => x._k === i));
  if (k === undefined) {
   const old = s.done.reduce((a, x) => x._q < a._q ? x : a);
   s.done.splice(s.done.indexOf(old), 1);
   k = old._k;
   const [x, y] = slotPos(s.m, k, reduce() ? 5 : 12);
   setPos(old, x, y, reduce() ? .8 : .3, 0);
   setTimeout(() => old.remove(), 700);
  }
  b._k = k;
  b._q = s.seq++;
  s.done.push(b);
  b.classList.replace("now", "done");
  arrange(s);
 }
 function dropCloud(s) {
  if (!s.cloud) return;
  const c = s.cloud;
  s.cloud = null;
  c.classList.add("out");
  setTimeout(() => c.remove(), 460);
 }
 function step(s, name, word) {
  const kind = word ? {
   word: word
  } : typeof tileKind === "function" ? tileKind(name) : null;
  if (!kind || s.ending) return;
  s.total++;
  word = kind.word;
  if (s.cur && s.cur.dataset.word === word && s.cur.classList.contains("now")) {
   const b = s.cur, n = +b.dataset.n + 1;
   b.dataset.n = String(n);
   let c = b.querySelector(".tb-n");
   if (!c) {
    c = document.createElement("b");
    c.className = "tb-n";
    b.querySelector(".tb-glass").append(c);
   }
   c.innerHTML = "<span>×" + n + "</span>";
   let t = b.querySelector(".fb-cnt");
   if (!t) {
    t = document.createElement("b");
    t.className = "fb-cnt";
    b.querySelector(".fb-sat").append(t);
   }
   t.textContent = "×" + n;
   emit(s);
   anim(b.querySelector(".fb-float"), [ {
    scale: ".92"
   }, {
    scale: "1"
   } ], 620, css("--tb-bouncy"));
   sheen(b);
   return;
  }
  if (s.cur) finishStep(s, s.cur);
  if (s.cloud && ++s.cloudAge > 2) dropCloud(s);
  emit(s);
  s.cur = bubble(s, TB().kindOf(word), word);
  sheen(s.cur);
 }
 function detail(s, text) {
  if (s.cur?.classList.contains("now") && text && !s.ending) setDetail(s.cur, text);
 }
 async function note(s, text) {
  if (!text || s.ending) return;
  dropCloud(s);
  emit(s);
  const c = document.createElement("div");
  c.className = "tcl";
  c.innerHTML = '<div class="tcl-in"><span class="tcl-glass"></span></div>';
  s.stage.append(c);
  s.cloud = c;
  s.cloudAge = 0;
  const box = c.querySelector(".tcl-glass"), slow = !reduce();
  if (slow) await sleep(300);
  for (const w of String(text).split(/\s+/)) {
   if (!c.isConnected) return;
   const x = document.createElement("span");
   x.className = "tb-wd";
   x.textContent = w;
   box.append(x, " ");
   if (slow) await sleep(75 + Math.random() * 60);
  }
 }
 async function follow(s) {
  const signal = s.abort.signal, seen = new Set;
  while (!signal.aborted && !s.ending) {
   let run = null;
   while (!signal.aborted && !s.ending) {
    try {
     const j = await (await fetch("/api/chat/run/" + CONV, {
      signal: signal
     })).json();
     if (j.run?.active && !seen.has(j.run.id)) {
      run = j.run;
      break;
     }
    } catch {
     if (signal.aborted) return;
    }
    await sleep(300);
   }
   if (!run) return;
   seen.add(run.id);
   s.runId = run.id;
   try {
    const res = await fetch("/api/chat/stream/" + CONV + "?since=0&runId=" + run.id, {
     signal: signal
    });
    const reader = res.body.getReader(), dec = new TextDecoder;
    let buf = "", over = false;
    while (!over) {
     const {done: done, value: value} = await reader.read();
     if (done) break;
     buf += dec.decode(value, {
      stream: true
     });
     let idx;
     while ((idx = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const ev = chunk.match(/^event: (.+)$/m)?.[1], raw = chunk.match(/^data: (.+)$/m)?.[1];
      if (!ev || !raw || sp !== s) continue;
      let data = {};
      try {
       data = JSON.parse(raw);
      } catch {}
      if (ev === "tool") step(s, data.name, data.word); else if (ev === "tool-detail") detail(s, data.detail); else if (ev === "note") void note(s, data.text); else if (ev === "done" || ev === "reset") {
       over = true;
       break;
      }
     }
    }
    reader.cancel().catch(() => {});
   } catch {
    if (signal.aborted) return;
    await sleep(500);
   }
  }
 }
 async function end() {
  const s = sp;
  if (!s || s.ending) return s?.ended;
  s.ending = true;
  s.ended = (async () => {
   if (s.cur?.classList.contains("now")) finishStep(s, s.cur);
   dropCloud(s);
   const leave = () => {
    s.ts.dataset.state = "leaving";
    delete s.dialog.dataset.work;
    setTimeout(() => {
     s.ts.remove();
     s.edge.remove();
     s.ro.disconnect();
     if (sp === s) sp = null;
    }, 1300);
   };
   s.abort.abort();
   if (reduce()) {
    s.edge.classList.remove("on");
    leave();
    return;
   }
   await s.merging;
   await sleep(s.done.length ? 300 : 0);
   const flock = [ ...s.done ].sort((a, c) => a._q - c._q), orbw = s.orb.querySelector(".tb-orbw");
   s.ts.classList.add("flocking");
   flock.forEach((b, i) => {
    const x = parseFloat(b.style.getPropertyValue("--fbx")) || 0, y = parseFloat(b.style.getPropertyValue("--fby")) || 0, sc = parseFloat(b.style.getPropertyValue("--s")) || 1;
    const r = Math.hypot(x, y), a = Math.atan2(y, x) + (x < 0 ? -1.1 : 1.1), mx = Math.cos(a) * r * .6, my = Math.sin(a) * r * .6, grow = 1 + (i + 1) / flock.length * .28;
    b.style.transition = "none";
    b.animate([ {
     translate: x + "px " + y + "px",
     scale: String(sc),
     opacity: 1
    }, {
     translate: mx + "px " + my + "px",
     scale: String(sc * .85),
     opacity: 1,
     offset: .55
    }, {
     translate: "0px 0px",
     scale: ".08",
     opacity: 0
    } ], {
     duration: 560,
     delay: i * 75,
     easing: "cubic-bezier(.45,0,.7,.4)",
     fill: "forwards"
    });
    setTimeout(() => {
     if (sp !== s) return;
     orbw.style.scale = String(grow);
     anim(s.orb.querySelector(".tb-orb"), [ {
      transform: "scale(1.2,.84)"
     }, {
      transform: "none"
     } ], 300, css("--tb-bouncy"));
    }, i * 75 + 520);
   });
   await sleep(flock.length ? (flock.length - 1) * 75 + 640 : 0);
   if (sp !== s) return;
   s.edge.classList.remove("on");
   void s.edge.offsetWidth;
   s.edge.classList.add("flash");
   const tick = document.createElement("i");
   tick.className = "ts-done";
   tick.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>';
   const lab = document.createElement("b");
   lab.className = "ts-done-lab";
   lab.textContent = "Done";
   s.orb.append(tick, lab);
   droplets(s, 10);
   emit(s);
   const status = document.getElementById("liveStatus");
   if (status) status.textContent = "Done";
   await sleep(950);
   if (sp !== s) return;
   lab.animate([ {
    opacity: 1
   }, {
    opacity: 0,
    transform: "translate(-50%,-6px)"
   } ], {
    duration: 200,
    fill: "forwards"
   });
   tick.animate([ {
    opacity: 1
   }, {
    opacity: 0
   } ], {
    duration: 160,
    fill: "forwards"
   });
   s.morph?.remove();
   const last = await morphOut(s);
   if (sp !== s) return;
   leave();
   await sleep(last);
   if (sp !== s && sp) return;
   delete s.dialog.dataset.morph;
   const layer = s.morph;
   layer?.animate([ {
    opacity: 1
   }, {
    opacity: 0
   } ], {
    duration: 380,
    fill: "forwards"
   }).finished.then(() => layer.remove());
  })();
  return s.ended;
 }
 function stop() {
  const s = sp;
  sp = null;
  if (!s) return;
  s.abort.abort();
  s.ro?.disconnect();
  s.ts.remove();
  s.edge.remove();
  s.morph?.remove();
  delete s.dialog.dataset.work;
  delete s.dialog.dataset.morph;
 }
 function sync(searching) {
  if (searching) start(); else if (sp && !sp.ending) void end();
 }
 window.ThoughtSpace = {
  start: start,
  sync: sync,
  end: end,
  stop: stop,
  get active() {
   return !!sp;
  },
  _step: (name, word) => sp && step(sp, name, word),
  _detail: t => sp && detail(sp, t),
  _note: t => sp && note(sp, t)
 };
})();
