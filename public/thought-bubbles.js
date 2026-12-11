(() => {
 const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.8 5.8 3.8 9s-1.2 6.2-3.8 9c-2.6-2.8-3.8-5.8-3.8-9S9.4 5.8 12 3"/>',
  file: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  doc: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
  helper: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 3v4M9 12.5v1M15 12.5v1"/>',
  think: '<path d="M12 3c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7Z"/>',
  skill: '<path d="M12 3c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7Z"/><path d="M19 16v4M17 18h4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  drive: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  chat: '<path d="M4 18.5 5.3 15A7.5 7.5 0 1 1 9 18.3Z"/>',
  run: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  browser: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
  school: '<path d="M3 9l9-5 9 5-9 5Z"/><path d="M7 11.5V16c0 1.5 2.5 3 5 3s5-1.5 5-3v-4.5"/>',
  server: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/>',
  memory: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3V4Z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3V4Z"/>',
  outlook: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18"/>',
  teams: '<path d="M4 18.5 5.3 15A7.5 7.5 0 1 1 9 18.3Z"/>',
  sharepoint: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  running: '<circle cx="14" cy="4.5" r="1.8"/><path d="m8 21 3-6 3 2v5M6 12l3-4 4 1 2 3 3 1"/>'
 };
 const KIND = {
  Search: "search",
  Web: "web",
  WhatsApp: "chat",
  Files: "file",
  Edit: "edit",
  Helper: "helper",
  Skill: "skill",
  Gmail: "mail",
  Outlook: "outlook",
  Teams: "teams",
  SharePoint: "sharepoint",
  Jackett: "search",
  Bazarr: "doc",
  Seerr: "download",
  Langfuse: "think",
  Picture: "image",
  Browser: "browser",
  Download: "download",
  Money: "money",
  Server: "server",
  Memory: "memory",
  Running: "running",
  Calendar: "calendar",
  Drive: "drive",
  Doc: "doc",
  Fable: "think",
  Think: "think",
  Check: "run",
  Step: "run"
 };
 const LOGOS = window.ToolLogos || {};
 const TOOL_LOGO = {
  Grafana: "grafana",
  Postgres: "postgresql",
  Docker: "docker",
  Plex: "plex",
  Sonarr: "sonarr",
  Radarr: "radarr",
  qBittorrent: "qbittorrent",
  Portainer: "portainer",
  Nginx: "nginx",
  Redis: "redis",
  MinIO: "minio",
  ClickHouse: "clickhouse",
  Cloudflare: "cloudflare",
  GitHub: "github",
  Git: "git",
  Analytics: "googleanalytics",
  Firebase: "firebase",
  "Google Cloud": "googlecloud",
  Gmail: "gmail",
  Calendar: "googlecalendar",
  Drive: "googledrive",
  Chrome: "googlechrome",
  Puppeteer: "puppeteer",
  WhatsApp: "whatsapp",
  Garmin: "garmin",
  Strava: "strava",
  "1Password": "1password",
  n8n: "n8n",
  YouTube: "youtube",
  Instagram: "instagram",
  Speedtest: "speedtest",
  OpenAI: "openai",
  Claude: "claude",
  Fable: "claude",
  Gemini: "googlegemini",
  "Play Store": "googleplay",
  "App Store": "appstore",
  Android: "android",
  "Hugging Face": "huggingface",
  SQLite: "sqlite",
  Jellyfin: "jellyfin",
  Telegram: "telegram"
 };
 if (!document.getElementById("tbLogoStyle")) {
  const st = document.createElement("style");
  st.id = "tbLogoStyle";
  st.textContent = Object.entries(LOGOS).map(([k, v]) => `.tbk-logo-${k}{--k:${v.c};--tb-glyph:${v.f}}`).join("");
  document.head.append(st);
 }
 const svg = k => k?.startsWith("logo-") && LOGOS[k.slice(5)] ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + LOGOS[k.slice(5)].p + '"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[k] || ICONS.think) + "</svg>";
 const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>';
 const ORB = '<div class="tb-orbw"><div class="tb-orb"><span class="tb-orb-a"></span><span class="tb-orb-b"></span><span class="tb-orb-hl"></span></div></div>';
 const MAX_MINI = 6;
 const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
 const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
 const anim = (el, frames, ms, easing) => {
  if (reduce()) return null;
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
 const kindOf = word => TOOL_LOGO[word] && LOGOS[TOOL_LOGO[word]] ? "logo-" + TOOL_LOGO[word] : KIND[word] || "run";
 const clamp = (a, v, b) => Math.max(a, Math.min(b, v));
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 let edge = null;
 function edgeEl() {
  if (!edge) {
   edge = document.createElement("div");
   edge.className = "tb-edge";
   edge.setAttribute("aria-hidden", "true");
   edge.innerHTML = "<i></i>";
   document.body.append(edge);
  }
  return edge;
 }
 function fb(kind, word) {
  const b = document.createElement("div");
  b.className = "fb now tbk-" + kind;
  b.dataset.kind = kind;
  b.dataset.word = word;
  b.dataset.n = "1";
  b.style.setProperty("--fd", (4 + Math.random() * 3).toFixed(1) + "s");
  b.style.setProperty("--fdel", "-" + (Math.random() * 4).toFixed(1) + "s");
  b.style.setProperty("--fx", (Math.random() * 6 - 3).toFixed(1) + "px");
  b.style.setProperty("--fy", (-2 - Math.random() * 3).toFixed(1) + "px");
  b.innerHTML = '<i class="fb-link" aria-hidden="true"><span class="fb-dash"></span><span class="fb-solid"></span></i><div class="fb-float"><div class="fb-cap"><i class="tb-halo"><i></i></i><i class="tb-ring"><i></i></i><span class="tb-glass"><span class="tb-ic">' + svg(kind) + "</span>" + '<span class="tb-tx"><span class="tb-w"><span></span><span class="tb-dots" aria-hidden="true"><i></i><i></i><i></i></span></span><span class="tb-dwrap"><span class="tb-d"></span></span></span></span></div>' + '<div class="fb-sat"><span class="tb-ic">' + svg(kind) + '<i class="tb-tick">' + TICK + '</i></span><span class="fb-lab"></span></div></div>';
  b.querySelector(".tb-w span").textContent = word;
  b.querySelector(".fb-lab").textContent = word;
  return b;
 }
 const setPos = (el, x, y, s = 1, o = 1) => {
  el.style.setProperty("--fbx", x + "px");
  el.style.setProperty("--fby", y + "px");
  el.style.setProperty("--s", s);
  el.style.setProperty("--o", o);
 };
 function metrics(W) {
  const R = clamp(22, W * .07, 30), b = Math.min(W / 2 - 46, R + 170), a = Math.max(R + 44, b * .66), ry = R + 32;
  const liveY = ry + 50, cloudY = -(ry + 34), cy0 = ry + 34 + 84;
  return {
   W: W,
   R: R,
   a: a,
   b: b,
   ry: ry,
   liveY: liveY,
   cloudY: cloudY,
   cy0: cy0,
   H: cy0 + liveY + 84,
   capw: Math.min(W - 24, 360),
   cloudw: Math.min(W - 16, 340)
  };
 }
 function slotPos(m, k, age) {
  const side = k % 2 ? 1 : -1, row = [ 1, -1, 0 ][k >> 1], d = age * 3;
  return row === 0 ? [ side * (m.b + d), 0 ] : [ side * (m.a + d), row * m.ry ];
 }
 function mount(s) {
  if (s.tb && !s.tb.done) return s.tb;
  const old = s.tb;
  const stage = old?.stage || document.createElement("div");
  stage.className = "tb-stage working";
  stage.setAttribute("aria-live", "polite");
  stage.setAttribute("aria-label", "What Khalfan is doing");
  const wait = !old && s.body?.querySelector(".tb-wait"), waitOrb = wait?.querySelector(".tb-orbw")?.getBoundingClientRect();
  const sc = scrollerOf(s.status), bottom0 = {
   y: wait ? s.body.getBoundingClientRect().bottom : 0,
   sc: sc,
   sh: sc?.scrollHeight || 0
  };
  if (!old) s.status.replaceChildren(stage);
  s.status.classList.remove("fade");
  const field = document.createElement("div");
  field.className = "tb-field";
  field.innerHTML = '<div class="ts"><div class="ts-stage"><div class="ts-aura"></div><div class="ts-orb">' + ORB + '</div></div></div><span class="tb-time">0:00</span>';
  stage.append(field);
  wait?.remove();
  const t = {
   stage: stage,
   field: field,
   sp: field.querySelector(".ts-stage"),
   orb: field.querySelector(".ts-orb"),
   time: field.lastChild,
   cur: null,
   cloud: null,
   cloudAge: 0,
   tiles: [],
   seq: 0,
   kinds: old?.kinds || [],
   shelf: old?.shelf || null,
   total: old?.total || 0,
   t0: old?.t0 || Date.now(),
   done: false
  };
  t.relayout = () => {
   const m = t.m = metrics(field.clientWidth || s.status.clientWidth || 340);
   field.style.height = m.H + "px";
   t.sp.style.height = 2 * m.cy0 + "px";
   for (const [k, v] of [ [ "--R", m.R ], [ "--capw", m.capw ], [ "--cloudw", m.cloudw ], [ "--cy", m.cloudY ] ]) field.style.setProperty(k, v + "px");
   if (t.cur?.classList.contains("now")) setPos(t.cur, 0, m.liveY);
   arrange(t);
  };
  t.relayout();
  t.readyAt = 0;
  if (!reduce()) grow(t, s, waitOrb, bottom0);
  t.ro = new ResizeObserver(() => {
   if (!t.done && field.isConnected) t.relayout();
  });
  t.ro.observe(field);
  const clock = () => {
   const sec = Math.round((Date.now() - t.t0) / 1e3);
   t.time.textContent = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") + (t.total ? " · " + t.total + (t.total === 1 ? " step" : " steps") : "");
  };
  t.tick = setInterval(() => {
   if (!field.isConnected) return clearInterval(t.tick);
   clock();
  }, 500);
  t.clock = clock;
  s.tb = t;
  const e = edgeEl();
  e.classList.remove("flash");
  e.classList.add("on");
  return t;
 }
 function grow(t, s, from, bottom0) {
  const f = t.field, H = t.m.H, ms = 720;
  f.style.height = "0px";
  const sc = bottom0.sc, lost = sc && bottom0.sh > sc.clientHeight ? bottom0.sh - sc.scrollHeight : bottom0.y - s.body.getBoundingClientRect().bottom;
  const h0 = from ? Math.max(0, Math.min(H, lost)) : 0;
  f.style.height = H + "px";
  f.animate([ {
   height: h0 + "px"
  }, {
   height: H + "px"
  } ], {
   duration: ms,
   easing: "cubic-bezier(.22,1,.36,1)"
  });
  const fr = f.getBoundingClientRect(), size = 2 * t.m.R;
  if (from && from.width) {
   const dx = from.left + from.width / 2 - (fr.left + fr.width / 2), dy = from.top + from.height / 2 - (fr.top + t.m.cy0);
   t.orb.style.animation = "none";
   t.orb.animate([ {
    transform: `translate(${dx}px,${dy}px) scale(${from.width / size})`
   }, {
    transform: "none"
   } ], {
    duration: ms,
    easing: css("--tb-snappy") || "cubic-bezier(.3,1.25,.5,1)"
   });
  } else (t.orb.style.animation = "none", t.orb).animate([ {
   transform: "scale(.2)",
   opacity: 0
  }, {
   transform: "none",
   opacity: 1
  } ], {
   duration: 560,
   easing: css("--tb-bouncy") || "ease-out"
  });
  t.sp.querySelector(".ts-aura").animate([ {
   opacity: 0
  }, {
   opacity: 1
  } ], {
   duration: ms + 200,
   easing: "ease-out"
  });
  t.readyAt = Date.now() + ms - 140;
 }
 function scrollerOf(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  return null;
 }
 const untilReady = t => sleep(Math.max(0, (t.readyAt || 0) - Date.now()));
 function arrange(t) {
  [ ...t.tiles ].sort((a, b) => b._q - a._q).forEach((b, age) => {
   const [x, y] = slotPos(t.m, b._k, age);
   setPos(b, x, y, 1 - age * .035, 1 - age * .08);
  });
 }
 function emit(t) {
  anim(t.orb.querySelector(".tb-orb"), [ {
   transform: "scale(1.18,.84)"
  }, {
   transform: "none"
  } ], 620, css("--tb-bouncy"));
  if (reduce()) return;
  const r = document.createElement("i");
  r.className = "ts-rip";
  t.orb.append(r);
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
 const posOf = el => [ parseFloat(el.style.getPropertyValue("--fbx")) || 0, parseFloat(el.style.getPropertyValue("--fby")) || 0 ];
 function countOn(target, n) {
  target.dataset.n = String(n);
  let c = target.querySelector(".fb-cnt");
  if (!c) {
   c = document.createElement("b");
   c.className = "fb-cnt";
   target.querySelector(".fb-sat").append(c);
  }
  c.innerHTML = "<span>×" + n + "</span>";
  return c;
 }
 function merge(b, target) {
  const n = +target.dataset.n + +b.dataset.n;
  b.classList.replace("now", "done");
  b.classList.add("merging");
  if (reduce()) {
   countOn(target, n);
   b.remove();
   return Promise.resolve();
  }
  const sat = target.querySelector(".fb-sat"), ic = sat.querySelector(".tb-ic");
  target.classList.add("calling");
  ic.animate([ {
   transform: "none"
  }, {
   transform: "scale(1.18) rotate(-9deg)",
   offset: .35
  }, {
   transform: "scale(1.22) rotate(8deg)",
   offset: .65
  }, {
   transform: "scale(1.12) rotate(-4deg)"
  } ], {
   duration: 380,
   easing: "ease-in-out",
   fill: "forwards"
  });
  return new Promise(done => setTimeout(() => {
   const [x0, y0] = posOf(b), [x1, y1] = posOf(target), mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 46 - Math.abs(x1 - x0) * .12;
   const spin = x1 < x0 ? -1 : 1;
   b.style.transition = "none";
   b.style.zIndex = "3";
   const fly = b.animate([ {
    translate: `${x0}px ${y0}px`,
    scale: "1",
    rotate: "0deg",
    opacity: 1
   }, {
    translate: `${x0}px ${y0 + 10}px`,
    scale: "1.18 .8",
    rotate: `${-spin * 12}deg`,
    opacity: 1,
    offset: .14
   }, {
    translate: `${mx}px ${my}px`,
    scale: ".82 1.22",
    rotate: `${spin * 200}deg`,
    opacity: 1,
    offset: .55
   }, {
    translate: `${x1}px ${y1}px`,
    scale: ".32 .5",
    rotate: `${spin * 360}deg`,
    opacity: .9
   } ], {
    duration: 620,
    easing: "cubic-bezier(.45,0,.65,1)",
    fill: "forwards"
   });
   fly.onfinish = () => {
    b.remove();
    target.classList.remove("calling");
    ic.getAnimations().forEach(a => a.cancel());
    ic.animate([ {
     transform: "scale(1.5,.55)"
    }, {
     transform: "scale(.72,1.36)",
     offset: .22
    }, {
     transform: "scale(1.22,.84)",
     offset: .42
    }, {
     transform: "scale(.9,1.1)",
     offset: .6
    }, {
     transform: "scale(1.05,.96)",
     offset: .78
    }, {
     transform: "none"
    } ], {
     duration: 860,
     easing: "ease-out"
    });
    const fx = target.querySelector(".fb-float");
    const ring = document.createElement("i");
    ring.className = "fb-shock";
    fx.append(ring);
    setTimeout(() => ring.remove(), 800);
    const ring2 = document.createElement("i");
    ring2.className = "fb-shock two";
    fx.append(ring2);
    setTimeout(() => ring2.remove(), 1e3);
    for (let i = 0; i < 10; i++) {
     const d = document.createElement("i"), a = i / 10 * Math.PI * 2 + Math.random() * .4, r = 30 + Math.random() * 26, sz = 4 + Math.random() * 5;
     d.className = "fb-drop";
     Object.assign(d.style, {
      width: sz + "px",
      height: sz + "px",
      margin: -sz / 2 + "px 0 0 " + -sz / 2 + "px"
     });
     fx.append(d);
     const x = Math.cos(a) * r, y = Math.sin(a) * r * .85;
     d.animate([ {
      transform: "translate(0,0) scale(.3)",
      opacity: 1
     }, {
      transform: `translate(${x}px,${y}px) scale(1.1,.85)`,
      opacity: 1,
      offset: .45
     }, {
      transform: `translate(${x * 1.2}px,${y + 30}px) scale(.4,1.2)`,
      opacity: 0
     } ], {
      duration: 760,
      easing: "cubic-bezier(.2,.7,.4,1)",
      fill: "forwards"
     }).onfinish = () => d.remove();
    }
    const c = countOn(target, n);
    c.animate([ {
     transform: "scale(0) rotate(-40deg)"
    }, {
     transform: "scale(1.7) rotate(14deg)",
     offset: .4
    }, {
     transform: "scale(.86) rotate(-6deg)",
     offset: .7
    }, {
     transform: "none"
    } ], {
     duration: 700,
     easing: "ease-out"
    });
    const tick = target.querySelector(".tb-tick");
    tick?.animate([ {
     transform: "scale(0)"
    }, {
     transform: "scale(1.35)",
     offset: .6
    }, {
     transform: "scale(1)"
    } ], {
     duration: 520,
     delay: 160,
     easing: "ease-out",
     fill: "backwards"
    });
    target.querySelector(".fb-solid")?.animate([ {
     filter: "brightness(2.2)",
     height: "3px"
    }, {
     filter: "none",
     height: "1px"
    } ], {
     duration: 700,
     easing: "ease-out"
    });
    navigator.vibrate?.(14);
    setTimeout(done, 520);
   };
  }, 140));
 }
 function finishTile(t, b) {
  const same = t.tiles.find(x => x.dataset.word === b.dataset.word);
  if (same) {
   same._q = t.seq++;
   arrange(t);
   t.merging = Promise.all([ t.merging, merge(b, same) ]);
   t.readyAt = Math.max(t.readyAt || 0, Date.now() + 300);
   return;
  }
  let k = [ ...Array(6).keys() ].find(i => !t.tiles.some(x => x._k === i));
  if (k === undefined) {
   const old = t.tiles.reduce((a, x) => x._q < a._q ? x : a);
   t.tiles.splice(t.tiles.indexOf(old), 1);
   k = old._k;
   const [x, y] = slotPos(t.m, k, reduce() ? 5 : 12);
   setPos(old, x, y, reduce() ? .8 : .3, 0);
   setTimeout(() => old.remove(), 700);
  }
  b._k = k;
  b._q = t.seq++;
  t.tiles.push(b);
  b.classList.replace("now", "done");
  arrange(t);
 }
 function dropCloud(t) {
  if (!t.cloud) return;
  const c = t.cloud;
  t.cloud = null;
  c.classList.add("out");
  setTimeout(() => c.remove(), 460);
 }
 function step(s, kind) {
  if (!kind) return;
  const t = mount(s), word = kind.word, k = kindOf(word);
  t.total++;
  t.clock();
  if (!t.kinds.includes(k)) t.kinds.push(k);
  if (t.cur?.isConnected && t.cur.dataset.word === word && t.cur.classList.contains("now")) {
   const b = t.cur, n = +b.dataset.n + 1;
   b.dataset.n = String(n);
   let c = b.querySelector(".tb-n");
   if (!c) {
    c = document.createElement("b");
    c.className = "tb-n";
    b.querySelector(".tb-glass").append(c);
   }
   c.innerHTML = "<span>×" + n + "</span>";
   let x = b.querySelector(".fb-cnt");
   if (!x) {
    x = document.createElement("b");
    x.className = "fb-cnt";
    b.querySelector(".fb-sat").append(x);
   }
   x.textContent = "×" + n;
   emit(t);
   anim(b.querySelector(".fb-float"), [ {
    scale: ".92"
   }, {
    scale: "1"
   } ], 620, css("--tb-bouncy"));
   sheen(b);
   return;
  }
  if (t.cur?.isConnected) finishTile(t, t.cur);
  emit(t);
  const b = fb(k, word);
  t.cur = b;
  setPos(b, 0, 0, .15, 0);
  t.sp.append(b);
  void b.offsetWidth;
  const out = () => {
   if (b.classList.contains("now") && b.isConnected) {
    setPos(b, 0, t.m.liveY);
    sheen(b);
   }
  };
  if (Date.now() < (t.readyAt || 0)) untilReady(t).then(out); else out();
 }
 function detail(s, text) {
  const b = s.tb?.cur;
  if (!b || !b.isConnected || s.tb.done || !text || !b.classList.contains("now")) return;
  setDetail(b, text);
 }
 async function note(s, text) {
  if (!text) return;
  const t = mount(s);
  await untilReady(t);
  if (t.done) return;
  dropCloud(t);
  emit(t);
  const c = document.createElement("div");
  c.className = "tcl";
  c.innerHTML = '<div class="tcl-in"><span class="tcl-glass"></span></div>';
  t.sp.append(c);
  t.cloud = c;
  t.cloudAge = 0;
  const box = c.querySelector(".tcl-glass"), slow = !reduce();
  if (slow) await sleep(260);
  for (const w of String(text).split(/\s+/)) {
   if (!c.isConnected) return;
   const x = document.createElement("span");
   x.className = "tb-wd";
   x.textContent = w;
   box.append(x, " ");
   if (slow) await sleep(75 + Math.random() * 60);
  }
 }
 function shelfOf(t) {
  if (!t.shelf) {
   t.shelf = document.createElement("div");
   t.shelf.className = "tb-shelf";
   t.shelf.innerHTML = '<span class="tb-stack"></span><span class="tb-shelf-t"></span>';
   t.stage.prepend(t.shelf);
  }
  const stack = t.shelf.firstChild;
  for (const k of t.kinds.slice(0, MAX_MINI)) if (!stack.querySelector(".tbk-" + CSS.escape(k))) {
   const i = document.createElement("i");
   i.className = "tb-mini tbk-" + k;
   i.innerHTML = svg(k);
   stack.append(i);
  }
  return t.shelf;
 }
 async function growIn(el, ms) {
  const t0 = performance.now(), ease = p => 1 - Math.pow(1 - p, 3);
  Object.assign(el.style, {
   height: "0px",
   overflow: "hidden",
   opacity: "0"
  });
  el.classList.remove("tb-hold");
  for (;;) {
   const p = Math.min(1, (performance.now() - t0) / ms), e = ease(p);
   el.style.height = el.scrollHeight * e + "px";
   el.style.opacity = String(Math.min(1, p * 1.6));
   el.style.transform = `translateY(${(1 - e) * 10}px)`;
   if (p >= 1) break;
   await new Promise(r => requestAnimationFrame(r));
  }
  Object.assign(el.style, {
   height: "",
   overflow: "",
   opacity: "",
   transform: ""
  });
 }
 const STOP_SQ = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/></svg>';
 function halt(s) {
  const t = s.tb;
  if (!t) {
   const w = s.body?.querySelector(".tb-wait");
   if (w && !reduce()) return w.animate([ {
    opacity: 1,
    transform: "none"
   }, {
    opacity: 0,
    transform: "scale(.6)"
   } ], {
    duration: 360,
    easing: "ease-in",
    fill: "forwards"
   }).finished.catch(() => {});
   return Promise.resolve();
  }
  if (t.done) return t.finishing || Promise.resolve();
  t.done = true;
  t.stopped = true;
  clearInterval(t.tick);
  t.ro.disconnect();
  t.finishing = (async () => {
   const still = reduce(), secs = Math.max(1, Math.round((Date.now() - t.t0) / 1e3)), steps = t.total;
   dropCloud(t);
   t.stage.classList.remove("working");
   t.stage.classList.add("stopped");
   edgeEl().classList.remove("on", "flash");
   const orbw = t.orb.querySelector(".tb-orbw");
   const sq = document.createElement("i");
   sq.className = "tb-stopsq";
   sq.innerHTML = STOP_SQ;
   t.orb.append(sq);
   if (!still) {
    await t.merging;
    const all = [ ...t.tiles, ...t.cur?.isConnected && !t.tiles.includes(t.cur) ? [ t.cur ] : [] ];
    t.field.classList.add("flocking", "halted");
    t.cur?.classList.remove("now");
    t.sp.animate([ {
     transform: "none"
    }, {
     transform: "translateX(-5px)"
    }, {
     transform: "translateX(4px)"
    }, {
     transform: "translateX(-2px)"
    }, {
     transform: "none"
    } ], {
     duration: 300,
     easing: "ease-out"
    });
    orbw.style.animation = "none";
    orbw.animate([ {
     filter: "saturate(1) brightness(1)",
     transform: "scale(1)"
    }, {
     filter: "saturate(.05) brightness(.82)",
     transform: "scale(.72)"
    } ], {
     duration: 620,
     easing: "cubic-bezier(.3,0,.2,1)",
     fill: "forwards"
    });
    sq.animate([ {
     opacity: 0,
     transform: "scale(.2) rotate(-45deg)"
    }, {
     opacity: 1,
     transform: "none"
    } ], {
     duration: 520,
     delay: 180,
     easing: "cubic-bezier(.34,1.56,.64,1)",
     fill: "backwards"
    });
    all.forEach((b, i) => {
     const x = parseFloat(b.style.getPropertyValue("--fbx")) || 0, y = parseFloat(b.style.getPropertyValue("--fby")) || 0, sc = parseFloat(b.style.getPropertyValue("--s")) || 1;
     const dx = x * .15 + (Math.random() * 30 - 15), rot = (x < 0 ? -1 : 1) * (14 + Math.random() * 22);
     b.style.transition = "none";
     b.animate([ {
      translate: x + "px " + y + "px",
      rotate: "0deg",
      scale: String(sc),
      opacity: 1,
      filter: "saturate(1)"
     }, {
      translate: x + dx * .3 + "px " + (y - 10) + "px",
      rotate: rot * .2 + "deg",
      scale: String(sc),
      opacity: 1,
      filter: "saturate(.2)",
      offset: .22
     }, {
      translate: x + dx + "px " + (y + 150) + "px",
      rotate: rot + "deg",
      scale: String(sc * .8),
      opacity: 0,
      filter: "saturate(0)"
     } ], {
      duration: 700,
      delay: 120 + i * 55,
      easing: "cubic-bezier(.5,0,.9,.5)",
      fill: "forwards"
     });
    });
    await sleep(all.length ? 120 + (all.length - 1) * 55 + 720 : 700);
   }
   const fresh = !t.shelf, shelf = shelfOf(t);
   shelf.classList.add("stopped");
   const tile = document.createElement("i");
   tile.className = "tb-mini tb-mini-stop";
   tile.innerHTML = STOP_SQ;
   shelf.firstChild.prepend(tile);
   shelf.lastChild.textContent = "Stopped" + (steps ? " · " + steps + (steps === 1 ? " step" : " steps") : "") + " · " + secs + " s";
   const f = t.field;
   if (still) f.remove(); else {
    const ms = 560, ease = "cubic-bezier(.4,0,.2,1)", fh = f.offsetHeight, jobs = [];
    jobs.push(f.animate([ {
     height: fh + "px",
     opacity: 1
    }, {
     height: "0px",
     opacity: 0
    } ], {
     duration: ms,
     easing: ease,
     fill: "forwards"
    }).finished);
    if (fresh) {
     const sh = shelf.offsetHeight;
     jobs.push(shelf.animate([ {
      height: "0px",
      opacity: 0,
      transform: "scale(.7)"
     }, {
      height: sh + "px",
      opacity: 1,
      transform: "none"
     } ], {
      duration: ms,
      easing: ease
     }).finished);
    }
    await Promise.all(jobs.map(j => j.catch(() => {})));
    f.remove();
   }
  })();
  return t.finishing;
 }
 function finish(s) {
  if (s.stopped) return halt(s);
  const t = s.tb;
  if (!t) return Promise.resolve();
  if (t.done) return t.finishing || Promise.resolve();
  t.done = true;
  clearInterval(t.tick);
  t.ro.disconnect();
  t.finishing = (async () => {
   const still = reduce(), secs = Math.max(1, Math.round((Date.now() - t.t0) / 1e3));
   const steps = t.total, recap = steps ? steps + (steps === 1 ? " step" : " steps") + " · " + secs + " s" : "";
   if (t.cur?.isConnected && t.cur.classList.contains("now")) finishTile(t, t.cur);
   dropCloud(t);
   t.stage.classList.remove("working");
   const e = edgeEl();
   e.classList.remove("on");
   if (!still) {
    await t.merging;
    await sleep(t.tiles.length ? 380 : 0);
    const flock = [ ...t.tiles ].sort((a, c) => a._q - c._q), orbw = t.orb.querySelector(".tb-orbw");
    t.field.classList.add("flocking");
    flock.forEach((b, i) => {
     const x = parseFloat(b.style.getPropertyValue("--fbx")) || 0, y = parseFloat(b.style.getPropertyValue("--fby")) || 0, sc = parseFloat(b.style.getPropertyValue("--s")) || 1;
     const r = Math.hypot(x, y), a = Math.atan2(y, x) + (x < 0 ? -1.1 : 1.1), mx = Math.cos(a) * r * .6, my = Math.sin(a) * r * .6;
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
      duration: 520,
      delay: i * 65,
      easing: "cubic-bezier(.45,0,.7,.4)",
      fill: "forwards"
     });
     setTimeout(() => {
      orbw.style.scale = String(1 + (i + 1) / flock.length * .25);
      emit(t);
     }, i * 65 + 480);
    });
    await sleep(flock.length ? (flock.length - 1) * 65 + 580 : 0);
    void e.offsetWidth;
    e.classList.add("flash");
    orbw.animate([ {
     transform: "scale(1)",
     opacity: 1,
     filter: "blur(0)"
    }, {
     transform: "scale(2.1)",
     opacity: 0,
     filter: "blur(6px)"
    } ], {
     duration: 420,
     easing: "cubic-bezier(.2,.9,.25,1)",
     fill: "forwards"
    });
    await sleep(300);
   }
   const f = t.field, body = s.body, holding = body?.classList.contains("tb-hold"), fresh = steps && !t.shelf;
   if (steps) shelfOf(t).lastChild.textContent = recap;
   if (still) {
    f.remove();
    body?.classList.remove("tb-hold");
   } else {
    const ms = 640, ease = "cubic-bezier(.4,0,.2,1)", jobs = [];
    const fh = f.offsetHeight, fm = parseFloat(getComputedStyle(f).marginTop) || 0;
    jobs.push(f.animate([ {
     height: fh + "px",
     marginTop: fm + "px",
     opacity: 1
    }, {
     height: "0px",
     marginTop: "0px",
     opacity: 0
    } ], {
     duration: ms,
     easing: ease,
     fill: "forwards"
    }).finished);
    if (fresh) {
     const sh = t.shelf.offsetHeight;
     jobs.push(t.shelf.animate([ {
      height: "0px",
      opacity: 0,
      transform: "scale(.7)"
     }, {
      height: sh + "px",
      opacity: 1,
      transform: "none"
     } ], {
      duration: ms,
      easing: ease
     }).finished);
    }
    if (holding) jobs.push(growIn(body, ms + 80));
    await Promise.all(jobs.map(j => j.catch(() => {})));
    f.remove();
   }
   if (!t.shelf) s.status.classList.add("fade");
  })();
  return t.finishing;
 }
 function minis(words) {
  const seen = [];
  for (const w of words) {
   const k = kindOf(w);
   if (!seen.includes(k)) seen.push(k);
  }
  const stack = document.createElement("span");
  stack.className = "tb-stack";
  stack.setAttribute("aria-hidden", "true");
  for (const k of seen.slice(0, MAX_MINI)) {
   const i = document.createElement("i");
   i.className = "tb-mini tbk-" + k;
   i.innerHTML = svg(k);
   stack.append(i);
  }
  return stack;
 }
 const PACE_MS = 6500;
 const LADDER = {
  run: [ "Waiting for the output", "Reading the output", "Checking the results", "Making sense of the results" ],
  chat: [ "Going through the newest messages", "Reading older messages", "Matching names to chats", "Picking out what matters" ],
  mail: [ "Going through the newest mail", "Reading the threads", "Checking who wrote what", "Picking out what matters" ],
  calendar: [ "Reading the events", "Checking the times", "Looking for clashes", "Putting the day in order" ],
  search: [ "Reading the results", "Comparing the sources", "Checking the dates", "Picking the best answers" ],
  web: [ "Waiting for the page", "Reading the page", "Looking for the right part", "Checking the facts" ],
  browser: [ "Waiting for the page", "Reading the page", "Looking for the right part", "Checking what it shows" ],
  file: [ "Reading through it", "Finding the right part", "Checking the details" ],
  edit: [ "Writing the changes", "Checking the changes", "Tidying up" ],
  helper: [ "The helper is working", "The helper is reading", "The helper is checking its work", "Waiting for its report" ],
  skill: [ "Following the steps", "Checking the results", "Putting it together" ],
  download: [ "Downloading", "Checking the file", "Opening the file" ],
  image: [ "Looking closely", "Checking the details", "Preparing the picture" ],
  memory: [ "Looking through my notes", "Matching what I know", "Checking the dates" ],
  server: [ "Reading the logs", "Checking the services", "Comparing with before" ],
  think: [ "Weighing it up", "Checking the reasoning", "Putting it together" ],
  _: [ "Waiting for the result", "Reading the result", "Checking the result", "Putting it together" ]
 };
 const WAIT_LADDER = [ "Reading your message", "Planning the steps", "Choosing the tools", "Getting ready" ];
 const mmss = ms => {
  const s = Math.round(ms / 1e3);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
 };
 const ladderOf = k => k.startsWith("logo-") ? k === "logo-whatsapp" ? LADDER.chat : k === "logo-gmail" ? LADDER.mail : k === "logo-googlecalendar" ? LADDER.calendar : k === "logo-googlechrome" || k === "logo-puppeteer" ? LADDER.browser : LADDER.run : LADDER[k] || LADDER._;
 function pace(b, now) {
  const d = b.querySelector(".tb-d");
  if (!d) return;
  const txt = d.textContent, n = b.dataset.n, p = b._pace;
  if (!p || txt !== p.shown || n !== p.n) {
   b._pace = {
    since: now,
    born: p?.born || now,
    rung: p && txt === p.shown ? p.rung : 0,
    shown: txt,
    n: n,
    base: p && txt === p.shown ? p.base : txt
   };
   return;
  }
  if (now - p.since < PACE_MS) return;
  const steps = ladderOf(b.dataset.kind || ""), base = p.base || "Still working";
  const next = p.rung < steps.length ? steps[p.rung] : base + " · " + mmss(now - p.born);
  p.rung++;
  p.since = now;
  p.shown = next;
  setDetail(b, next);
  sheen(b);
 }
 function paceWait(el, now) {
  const p = el._pace || (el._pace = {
   since: now,
   born: now,
   rung: 0
  });
  if (now - p.since < PACE_MS) return;
  const next = p.rung < WAIT_LADDER.length ? WAIT_LADDER[p.rung] : "Still thinking · " + mmss(now - p.born);
  p.rung++;
  p.since = now;
  el.textContent = next;
  anim(el, [ {
   opacity: 0,
   transform: "translateY(4px)",
   filter: "blur(3px)"
  }, {
   opacity: 1,
   transform: "none",
   filter: "none"
  } ], 420, "ease-out");
 }
 setInterval(() => {
  if (document.hidden) return;
  const now = Date.now();
  for (const b of document.querySelectorAll(".fb.now:not(.merging)")) pace(b, now);
  for (const el of document.querySelectorAll(".tb-wait .tb-time")) paceWait(el, now);
 }, 500);
 function stop() {
  edge?.classList.remove("on");
 }
 const waitHTML = '<div class="typing tb-wait" role="status" aria-label="Khalfan is thinking"><div class="tb-foot">' + ORB + '<span class="tb-time">Thinking</span></div></div>';
 window.ThoughtBubbles = {
  mount: mount,
  step: step,
  detail: detail,
  note: note,
  finish: finish,
  halt: halt,
  STOP_SQ: STOP_SQ,
  minis: minis,
  stop: stop,
  waitHTML: waitHTML,
  svg: svg,
  kindOf: kindOf,
  TICK: TICK,
  ORB: ORB,
  fb: fb,
  merge: merge
 };
})();
