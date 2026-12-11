(function() {
 const ICONS = {
  reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  forward: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0-6 6v4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 11h18"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  todo: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 3h6v4H9zM8 14l3 3 5-6"/>',
  spark: '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  read: '<path d="m2 12.5 4.5 4.5L16 7.5"/><path d="m10 15.5 1.5 1.5L21 7.5"/>',
  retry: '<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18A8 8 0 0 1 5 15"/>',
  speaker: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="3"/><path d="m22 8-6 4 6 4z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'
 };
 const icon = (name, size = 20) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
 const LOADER = '<svg class="m3-loader" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0L54.7 2.3L58.5 7.1L61.9 10.8L66.2 11L71.8 9.1L77.6 8.7L81.2 11.9L82.1 17.9L82.2 23.6L84.3 27.1L89.3 29L95 31.4L97.8 35.5L96.3 40.8L92.7 45.8L90.9 50L92.7 54.2L96.3 59.2L97.8 64.5L95 68.6L89.3 71L84.3 72.9L82.2 76.4L82.1 82.1L81.2 88.1L77.6 91.3L71.8 90.9L66.2 89L61.9 89.2L58.5 92.9L54.7 97.7L50 100L45.3 97.7L41.5 92.9L38.1 89.2L33.8 89L28.2 90.9L22.4 91.3L18.8 88.1L17.9 82.1L17.8 76.4L15.7 72.9L10.7 71L5 68.6L2.2 64.5L3.7 59.2L7.3 54.2L9.1 50L7.3 45.8L3.7 40.8L2.2 35.5L5 31.4L10.7 29L15.7 27.1L17.8 23.6L17.9 17.9L18.8 11.9L22.4 8.7L28.2 9.1L33.8 11L38.1 10.8L41.5 7.1L45.3 2.3Z"/></svg>';
 const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
 };
 const btn = (cls, text) => {
  const n = el("button", cls, text);
  n.type = "button";
  return n;
 };
 const MORE_REACTIONS = [ "🔥", "👏", "🎉", "🤝", "💯", "😍", "🤔", "😅", "🙌", "✅", "👀", "💪", "🌹", "🤲", "😊" ];
 function actions({anchor: anchor, align: align = "start", reactions: reactions = null, groups: groups = [], label: label = "Message actions"}) {
  document.querySelector(".m3-actions")?._close?.({
   keep: true
  });
  const root = el("div", "m3-actions"), scrim = btn("m3-actions-scrim"), col = el("div", "m3-actions-col " + (align === "end" ? "end" : "start"));
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", label);
  scrim.tabIndex = -1;
  scrim.setAttribute("aria-label", "Close");
  const before = document.activeElement, held = anchor.closest?.(".m3-swipe") || anchor;
  let ghost = true;
  const arm = () => {
   ghost = false;
  };
  setTimeout(arm, 1500);
  root.addEventListener("pointerdown", arm, true);
  root.addEventListener("keydown", arm, true);
  root.addEventListener("click", e => {
   if (ghost) {
    e.preventDefault();
    e.stopPropagation();
   }
  }, true);
  const onKey = e => {
   arm();
   if (e.key === "Escape") {
    e.preventDefault();
    close();
   }
  };
  let shut = false;
  function close({then: then = null, keep: keep = false} = {}) {
   if (shut || !root.isConnected) return;
   shut = true;
   document.removeEventListener("keydown", onKey, true);
   removeEventListener("popstate", onPop);
   root.classList.add("closing");
   held?.classList.remove("m3-held");
   setTimeout(() => root.remove(), 140);
   before?.focus?.({
    preventScroll: true
   });
   if (!keep && history.state?.m3Actions) {
    if (then) {
     const landed = () => {
      removeEventListener("popstate", landed);
      clearTimeout(guard);
      then();
     }, guard = setTimeout(landed, 600);
     addEventListener("popstate", landed);
    }
    history.back();
   } else then?.();
  }
  const onPop = () => close({
   keep: true
  });
  root._close = close;
  if (reactions) {
   const bar = el("div", "m3-react-bar");
   bar.setAttribute("role", "group");
   bar.setAttribute("aria-label", "React");
   const fill = list => bar.replaceChildren(...list.map(e => {
    const b = btn("m3-react", e);
    b.setAttribute("aria-label", "React " + e);
    b.setAttribute("aria-pressed", String(reactions.current === e));
    b.onclick = () => close({
     then: () => reactions.pick(reactions.current === e ? "" : e)
    });
    return b;
   }));
   fill(reactions.items);
   const more = reactions.more ?? MORE_REACTIONS;
   if (more.length) {
    const plus = btn("m3-react m3-react-more");
    plus.innerHTML = icon("plus", 20);
    plus.setAttribute("aria-label", "More reactions");
    plus.onclick = () => {
     const h0 = bar.offsetHeight, top = parseFloat(col.style.top) || 0;
     fill([ ...reactions.items, ...more.filter(e => !reactions.items.includes(e)) ]);
     bar.classList.add("expanded");
     col.style.top = Math.max(12, top - (bar.offsetHeight - h0)) + "px";
     bar.firstChild?.focus({
      preventScroll: true
     });
    };
    bar.append(plus);
   }
   col.append(bar);
  }
  const rect = anchor.getBoundingClientRect();
  const clone = anchor.cloneNode(true), bg = getComputedStyle(anchor).backgroundColor;
  const plain = !bg || bg === "transparent" || /rgba\(0, 0, 0, 0\)/.test(bg);
  let budget = plain ? 1 : 400;
  const freeze = (from, to) => {
   if (budget-- <= 0 || !to.style) return;
   const cs = getComputedStyle(from);
   for (let i = 0; i < cs.length; i++) to.style.setProperty(cs[i], cs.getPropertyValue(cs[i]));
   for (let i = 0; i < from.children.length && i < to.children.length; i++) freeze(from.children[i], to.children[i]);
  };
  freeze(anchor, clone);
  for (const k of [ "margin", "transform", "transition", "animation", "position", "inset", "top", "right", "bottom", "left", "height", "min-height", "flex", "align-self", "visibility", "opacity", "z-index", "box-shadow", "outline", "pointer-events" ]) clone.style.removeProperty(k);
  clone.classList.add("m3-lifted");
  clone.classList.remove("m3-held", "held", "actionsSelected");
  if (plain) clone.classList.add("m3-lifted-plain");
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
  clone.setAttribute("aria-hidden", "true");
  clone.inert = true;
  Object.assign(clone.style, {
   boxSizing: "border-box",
   width: Math.min(rect.width, innerWidth - 24) + "px",
   maxWidth: "none",
   maxHeight: "38vh",
   overflow: "hidden"
  });
  col.append(clone);
  const menu = el("div", "m3-act-menu");
  menu.setAttribute("role", "menu");
  for (const group of groups) {
   if (!group.length) continue;
   const g = el("div", "m3-act-group");
   for (const it of group) {
    const b = btn("m3-act-item" + (it.tone ? " " + it.tone : ""));
    b.setAttribute("role", "menuitem");
    const name = it.label + (it.sub ? ", " + it.sub : "");
    b.setAttribute("aria-label", name);
    b.title = name;
    b.innerHTML = icon(it.icon, 22);
    const text = el("span", "m3-act-text");
    text.append(el("span", "m3-act-label", it.label));
    if (it.sub) text.append(el("span", "m3-act-sub", it.sub));
    b.append(text);
    b.onclick = () => close({
     then: () => it.run()
    });
    g.append(b);
   }
   menu.append(g);
  }
  col.append(menu);
  const tip = el("div", "m3-act-tip");
  tip.setAttribute("aria-hidden", "true");
  tip.hidden = true;
  root.append(tip);
  let tipTimer = 0, tipped = false;
  menu.addEventListener("pointerdown", e => {
   const b = e.target.closest(".m3-act-item");
   clearTimeout(tipTimer);
   tipped = false;
   if (!b) return;
   tipTimer = setTimeout(() => {
    const r = b.getBoundingClientRect();
    tip.textContent = b.getAttribute("aria-label");
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = Math.max(8 + half, Math.min(innerWidth - 8 - half, r.left + r.width / 2)) + "px";
    tip.style.top = r.top - 6 + "px";
    tipped = true;
    navigator.vibrate?.(6);
   }, 450);
  });
  for (const ev of [ "pointerup", "pointercancel", "pointerleave" ]) menu.addEventListener(ev, () => {
   clearTimeout(tipTimer);
   if (tipped) setTimeout(() => {
    tip.hidden = true;
   }, 900);
  });
  menu.addEventListener("click", e => {
   if (tipped) {
    tipped = false;
    e.preventDefault();
    e.stopPropagation();
   }
  }, true);
  root.append(scrim, col);
  document.body.append(root);
  scrim.onclick = () => close();
  document.addEventListener("keydown", onKey, true);
  if (align === "end") col.style.right = Math.max(12, innerWidth - rect.right) + "px"; else col.style.left = Math.max(12, rect.left) + "px";
  const vh = window.visualViewport?.height || innerHeight, kids = [ ...col.children ], barH = reactions ? col.firstChild.offsetHeight + 10 : 0;
  const colH = kids.reduce((h, k) => h + k.offsetHeight, 0) + 10 * (kids.length - 1);
  col.style.top = Math.max(12, Math.min(rect.top - barH, vh - colH - 12)) + "px";
  held.classList.add("m3-held");
  (col.querySelector(".m3-react") || col.querySelector(".m3-act-item"))?.focus({
   preventScroll: true
  });
  if (!history.state?.m3Actions) history.pushState({
   m3Actions: true
  }, "");
  addEventListener("popstate", onPop);
  return close;
 }
 let openRow = null;
 function swipe(row, items) {
  const wrap = el("div", "m3-swipe"), tray = el("div", "m3-swipe-tray");
  for (const it of items) {
   const b = btn("m3-swipe-act" + (it.tone ? " " + it.tone : ""));
   b.innerHTML = icon(it.icon, 20);
   b.append(el("span", "", it.label));
   let press = null, fired = 0;
   const fire = () => {
    if (Date.now() - fired < 700) return;
    fired = Date.now();
    shut();
    it.run();
   };
   b.addEventListener("pointerdown", e => {
    e.stopPropagation();
    press = {
     id: e.pointerId,
     x: e.clientX,
     y: e.clientY
    };
   });
   b.addEventListener("pointerup", e => {
    const p = press;
    press = null;
    if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 16) {
     e.stopPropagation();
     fire();
    }
   });
   b.addEventListener("pointercancel", () => {
    press = null;
   });
   b.onclick = e => {
    e.stopPropagation();
    fire();
   };
   tray.append(b);
  }
  row.replaceWith(wrap);
  wrap.append(tray, row);
  let x0 = 0, y0 = 0, dx = 0, axis = "", base = 0, moved = false;
  const width = () => tray.getBoundingClientRect().width;
  const place = (x, animate) => {
   row.style.transition = animate ? "transform 220ms cubic-bezier(.34,1.3,.64,1)" : "none";
   row.style.transform = x ? "translateX(" + x + "px)" : "";
  };
  function shut() {
   place(0, true);
   wrap.classList.remove("open");
   if (openRow === shut) openRow = null;
  }
  row.addEventListener("pointerdown", e => {
   if (e.pointerType === "mouse") return;
   x0 = e.clientX;
   y0 = e.clientY;
   dx = 0;
   axis = "";
   moved = false;
   base = wrap.classList.contains("open") ? -width() : 0;
  });
  row.addEventListener("pointermove", e => {
   if (e.pointerType === "mouse" || !x0) return;
   const mx = e.clientX - x0, my = e.clientY - y0;
   if (!axis && Math.hypot(mx, my) > 8) axis = Math.abs(mx) > Math.abs(my) ? "x" : "y";
   if (axis !== "x") return;
   moved = true;
   dx = mx;
   if (openRow && openRow !== shut) openRow();
   place(Math.max(-width() - 24, Math.min(0, base + dx)), false);
  });
  const end = () => {
   if (axis === "x") {
    const x = base + dx;
    if (x < -width() / 2) {
     place(-width(), true);
     wrap.classList.add("open");
     openRow = shut;
    } else shut();
   }
   x0 = 0;
  };
  row.addEventListener("pointerup", end);
  row.addEventListener("pointercancel", end);
  row.addEventListener("click", e => {
   if (moved || wrap.classList.contains("open")) {
    e.preventDefault();
    e.stopImmediatePropagation();
    moved = false;
    if (wrap.classList.contains("open")) shut();
   }
  }, true);
  return wrap;
 }
 document.addEventListener("pointerdown", e => {
  if (openRow && !e.target.closest(".m3-swipe.open")) openRow();
 }, true);
 const urls = new Map;
 const onNear = es => {
  for (const e of es) if (e.isIntersecting) {
   e.target._io?.unobserve(e.target);
   e.target._load?.();
  }
 };
 const near = new IntersectionObserver(onNear, {
  rootMargin: "320px"
 }), nearIn = new WeakMap;
 function whenNear(node, root) {
  let io = near;
  if (root) {
   io = nearIn.get(root);
   if (!io) {
    io = new IntersectionObserver(onNear, {
     root: root,
     rootMargin: "900px 0px"
    });
    nearIn.set(root, io);
   }
  }
  node._io = io;
  io.observe(node);
 }
 const shapes = new Map;
 function rememberShape(url, ratio) {
  if (!(ratio > 0)) return;
  shapes.delete(url);
  shapes.set(url, Math.round(ratio * 1e3) / 1e3);
  while (shapes.size > 600) shapes.delete(shapes.keys().next().value);
 }
 const loading = new Map;
 function blobUrl(url) {
  if (urls.has(url)) {
   const i = videoUrls.indexOf(url);
   if (i >= 0) videoUrls.push(...videoUrls.splice(i, 1));
   return Promise.resolve(urls.get(url));
  }
  if (!loading.has(url)) loading.set(url, (async () => {
   try {
    const r = await fetch(url);
    if (!r.ok) throw new Error("unavailable");
    const b = await r.blob(), u = URL.createObjectURL(b);
    urls.set(url, u);
    if (/^video\//.test(b.type) && !seeded.has(url)) keepVideo(url);
    return u;
   } finally {
    loading.delete(url);
   }
  })());
  return loading.get(url);
 }
 const seeded = new Set, videoUrls = [];
 function keepVideo(url) {
  const i = videoUrls.indexOf(url);
  if (i >= 0) videoUrls.splice(i, 1);
  videoUrls.push(url);
  const used = new Set([ ...document.querySelectorAll("video") ].flatMap(v => [ v.src, v.currentSrc ]));
  for (const old of videoUrls.slice(0, -1)) {
   if (videoUrls.length <= 3) break;
   const u = urls.get(old);
   if (u && used.has(u)) continue;
   videoUrls.splice(videoUrls.indexOf(old), 1);
   urls.delete(old);
   if (u) try {
    URL.revokeObjectURL(u);
   } catch {}
  }
 }
 function seed(url, objectUrl, ratio) {
  if (objectUrl) {
   urls.set(url, objectUrl);
   seeded.add(url);
  }
  if (ratio > 0) rememberShape(url, ratio);
 }
 function thumb(url, {poster: poster = "", root: root = null, fit: fit = "cover"} = {}) {
  const box = el("span", "m3-thumb" + (fit === "contain" ? " contain" : ""));
  box.setAttribute("aria-hidden", "true");
  if (poster) box.style.backgroundImage = 'url("' + poster + '")';
  if (!url) return box;
  const show = async () => {
   try {
    const src = await blobUrl(url), img = new Image;
    img.alt = "";
    img.decoding = "async";
    img.src = src;
    await img.decode();
    box.replaceChildren(img);
    box.classList.add("loaded");
   } catch {}
  };
  if (urls.has(url)) show(); else {
   box._load = show;
   whenNear(box, root);
  }
  return box;
 }
 const clock = s => {
  s = Math.max(0, Math.round(Number(s) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
 };
 function media(url, {kind: kind = "image", alt: alt = "", root: root = null, ratio: ratio = 0, poster: poster = "", duration: duration = 0, gif: gif = false, open: open = null, view: view = null} = {}) {
  const box = kind === "sticker" ? el("div", "m3-mediabox kind-sticker loading") : btn("m3-mediabox kind-" + kind + " loading");
  const shape = ratio > 0 ? ratio : shapes.get(url);
  if ((kind === "image" || kind === "video") && shape > 0) {
   box.style.aspectRatio = String(Math.round(shape * 1e3) / 1e3);
   box.classList.add("shaped");
  }
  if (poster && kind !== "sticker") {
   box.style.setProperty("--m3-poster", 'url("' + poster + '")');
   box.classList.add("has-poster");
  }
  box.setAttribute("aria-label", kind === "video" ? gif ? "Play GIF" : "Play video" + (duration > 0 ? ", " + clock(duration) : "") : kind === "sticker" ? "Sticker" : "Open " + (alt || "photo"));
  if (kind === "video") {
   box.classList.remove("loading");
   const play = el("span", "m3-play");
   play.innerHTML = icon("play", 26);
   const chip = el("span", "m3-video-chip");
   chip.innerHTML = icon(gif ? "image" : "video", 14);
   chip.append(gif ? "GIF" : duration > 0 ? clock(duration) : "Video");
   box.replaceChildren(play, chip);
  }
  const show = async () => {
   try {
    const src = await blobUrl(url);
    if (open) {
     box.classList.remove("loading");
     box.disabled = false;
     open(src);
     return;
    }
    if (kind === "video") {
     const v = el("video", "m3-video");
     v.playsInline = true;
     v.autoplay = true;
     v.src = src;
     if (gif) {
      v.muted = true;
      v.loop = true;
      v.onclick = () => v.paused ? v.play() : v.pause();
     } else v.controls = true;
     const h = box.getBoundingClientRect().height;
     if (h > 40) v.style.height = Math.round(h) + "px";
     box.replaceWith(v);
     return;
    }
    const img = new Image;
    img.alt = alt;
    img.decoding = "async";
    img.src = src;
    await img.decode().catch(() => {});
    if (kind === "image") rememberShape(url, img.naturalWidth / img.naturalHeight);
    box.replaceChildren(img);
    box.classList.remove("loading");
    if (kind !== "sticker") box.onclick = () => view ? view(src) : typeof window.openViewer === "function" ? window.openViewer(src) : window.open(src, "_blank", "noopener");
   } catch {
    box.classList.remove("loading");
    box.disabled = false;
    box.classList.add("failed");
    box.textContent = kind === "sticker" ? "Sticker unavailable" : kind === "video" ? "Video unavailable" : "Photo unavailable";
   }
  };
  if (kind === "video") box.onclick = () => {
   if (view) return view();
   if (box.classList.contains("loading")) return;
   box.disabled = !open;
   box.classList.add("loading");
   show();
  }; else if (open && kind === "image") {
   box._load = async () => {
    await show2();
   };
   whenNear(box, root);
  } else {
   box._load = show;
   whenNear(box, root);
  }
  async function show2() {
   try {
    const src = await blobUrl(url), img = new Image;
    img.alt = alt;
    img.decoding = "async";
    img.src = src;
    await img.decode().catch(() => {});
    box.replaceChildren(img);
    box.classList.remove("loading");
    box.onclick = () => open(src);
   } catch {
    box.classList.remove("loading");
    box.classList.add("failed");
    box.textContent = "Photo unavailable";
   }
  }
  return box;
 }
 function keepScroll(scroller, content, {items: items = "[data-message-id]", key: key = "messageId", active: active = () => true, glide: glide = false} = {}) {
  let mode = "", anchor = null, offset = 0, touching = false, input = -1e9, own = NaN, stopped = false, raf = 0, vel = 0, last = 0;
  const edge = () => scroller.getBoundingClientRect().top;
  const atEnd = () => scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 2;
  const busy = () => touching || performance.now() - input < 250;
  const on = () => !stopped && !!mode && scroller.isConnected && active();
  function set(top) {
   scroller.scrollTop = top;
   own = scroller.scrollTop;
  }
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function toBottom() {
   if (!glide || reduce()) {
    set(scroller.scrollHeight);
    return;
   }
   if (raf) return;
   vel = 0;
   last = performance.now();
   const frame = now => {
    raf = 0;
    if (!on() || busy() || mode !== "end") return;
    const dt = Math.min(.05, (now - last) / 1e3);
    last = now;
    const d = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop, w = 13;
    if (Math.abs(d) < 2) {
     set(scroller.scrollHeight);
     return;
    }
    vel += (w * w * d - 2 * w * vel) * dt;
    const move = Math.sign(d) * Math.min(Math.abs(d), Math.max(1, Math.abs(vel * dt)));
    set(scroller.scrollTop + move);
    raf = requestAnimationFrame(frame);
   };
   raf = requestAnimationFrame(frame);
  }
  function first() {
   const list = content.querySelectorAll(items), top = edge() - .5;
   let lo = 0, hi = list.length - 1, hit = -1;
   while (lo <= hi) {
    const mid = lo + hi >> 1;
    if (list[mid].getBoundingClientRect().top >= top) {
     hit = mid;
     hi = mid - 1;
    } else lo = mid + 1;
   }
   if (hit < 0) return list[list.length - 1] || null;
   if (hit > 0 && list[hit].getBoundingClientRect().top > edge() + scroller.clientHeight) return list[hit - 1];
   return list[hit];
  }
  function capture() {
   if (!on()) return;
   if (atEnd()) {
    mode = "end";
    anchor = null;
    return;
   }
   mode = "anchor";
   anchor = first();
   offset = anchor ? anchor.getBoundingClientRect().top - edge() : 0;
  }
  function hold() {
   if (!on() || busy()) return;
   if (mode === "end") {
    if (!atEnd()) toBottom();
    return;
   }
   if (!anchor?.isConnected) {
    capture();
    return;
   }
   const drift = anchor.getBoundingClientRect().top - edge() - offset;
   if (Math.abs(drift) >= 1) set(scroller.scrollTop + drift);
  }
  function open(target, gap = 8) {
   mode = "end";
   anchor = null;
   if (target?.isConnected) {
    set(scroller.scrollTop + target.getBoundingClientRect().top - edge() - gap);
    if (!atEnd()) {
     mode = "anchor";
     anchor = target;
     offset = target.getBoundingClientRect().top - edge();
    }
   } else set(scroller.scrollHeight);
  }
  function toEnd(smooth = false) {
   mode = "end";
   anchor = null;
   if (smooth) {
    input = performance.now();
    scroller.scrollTo({
     top: scroller.scrollHeight,
     behavior: "smooth"
    });
   } else toBottom();
  }
  function swap(change) {
   if (!on()) return change();
   const end = atEnd(), ref = end ? null : first(), id = ref?.dataset[key], y = ref ? ref.getBoundingClientRect().top : 0;
   const out = change();
   if (end) {
    mode = "end";
    anchor = null;
    toBottom();
    return out;
   }
   const now = ref?.isConnected ? ref : id ? [ ...content.querySelectorAll(items) ].find(n => n.dataset[key] === id) : null;
   if (now) {
    const d = now.getBoundingClientRect().top - y;
    if (Math.abs(d) >= 1) set(scroller.scrollTop + d);
   }
   capture();
   return out;
  }
  const mark = () => {
   input = performance.now();
  };
  const down = () => {
   touching = true;
   mark();
  }, up = () => {
   touching = false;
   mark();
  };
  const onScroll = () => {
   if (touching || performance.now() - input < 200) mark(); else if (mode === "end" && Math.abs(scroller.scrollTop - own) < 1) return; else if (mode === "end" && glide) {
    own = scroller.scrollTop;
    if (!atEnd()) toBottom();
    return;
   }
   capture();
  };
  const keys = e => {
   if (/^(Arrow|Page|Home|End| )/.test(e.key)) mark();
  };
  scroller.addEventListener("scroll", onScroll, {
   passive: true
  });
  scroller.addEventListener("touchstart", down, {
   passive: true
  });
  scroller.addEventListener("touchend", up, {
   passive: true
  });
  scroller.addEventListener("touchcancel", up, {
   passive: true
  });
  scroller.addEventListener("wheel", mark, {
   passive: true
  });
  scroller.addEventListener("pointerdown", mark, {
   passive: true
  });
  scroller.addEventListener("keydown", keys);
  const ro = new ResizeObserver(hold);
  ro.observe(content);
  ro.observe(scroller);
  function stop() {
   stopped = true;
   ro.disconnect();
   scroller.removeEventListener("scroll", onScroll);
   scroller.removeEventListener("touchstart", down);
   scroller.removeEventListener("touchend", up);
   scroller.removeEventListener("touchcancel", up);
   scroller.removeEventListener("wheel", mark);
   scroller.removeEventListener("pointerdown", mark);
   scroller.removeEventListener("keydown", keys);
  }
  return {
   open: open,
   toEnd: toEnd,
   swap: swap,
   hold: hold,
   capture: capture,
   stop: stop,
   atEnd: atEnd,
   get mode() {
    return mode;
   },
   get busy() {
    return busy();
   }
  };
 }
 const DAYS = [ "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday" ];
 const AR_DAYS = [ "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت" ];
 function detectWhen(text, now = new Date) {
  const s = String(text || "").toLowerCase().replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  let day = null;
  if (/\btoday\b|\btonight\b|اليوم|الليلة/.test(s)) day = 0; else if (/\btomorrow\b|بكر[ةه]|غدا|غداً/.test(s)) day = 1; else for (let i = 0; i < 7; i++) if (new RegExp("\\b" + DAYS[i] + "\\b").test(s) || s.includes(AR_DAYS[i]) || s.includes(AR_DAYS[i].replace(/^ال/, ""))) {
   day = (i - now.getDay() + 7) % 7 || 7;
   break;
  }
  let h = null, m = 0;
  const t = s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/) || s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/) || s.match(/الساعة\s*(\d{1,2})(?:[:.](\d{2}))?\s*(صباح|الصبح|مساء|العصر|الظهر|بالليل)?/);
  if (t) {
   h = +t[1];
   m = +(t[2] || 0);
   const ap = t[3] || "";
   if (/pm|p\.m|مساء|العصر|الظهر|بالليل/.test(ap) && h < 12) h += 12;
   if (/am|a\.m/.test(ap) && h === 12) h = 0;
   if (!ap && t[0].startsWith("الساعة") && h < 8) h += 12;
   if (h > 23) h = null;
  }
  if (day === null && h === null) return null;
  const d = new Date(now);
  d.setDate(d.getDate() + (day ?? 0));
  if (h !== null) d.setHours(h, m, 0, 0);
  if (day === null && h !== null && d < now) d.setDate(d.getDate() + 1);
  const label = d.toLocaleDateString("en-GB", {
   weekday: "short",
   day: "numeric",
   month: "short"
  }) + (h !== null ? ", " + d.toLocaleTimeString("en-US", {
   hour: "numeric",
   minute: "2-digit"
  }).toLowerCase() : "");
  return {
   label: label,
   iso: d.toISOString(),
   hasTime: h !== null
  };
 }
 function gallery(items, start = 0) {
  if (!items?.length) return;
  document.querySelector(".m3-gal")?._close?.(true);
  let at = Math.max(0, Math.min(start, items.length - 1)), closed = false;
  const opener = document.activeElement, typing = !!opener?.matches?.('input, textarea, [contenteditable]:not([contenteditable="false"])'), made = [];
  if (typing) opener.blur();
  const root = el("div", "m3-gal"), track = el("div", "m3-gal-track"), top = el("div", "m3-gal-top"), back = btn("m3-gal-back"), who = el("div", "m3-gal-who"), title = el("div", "m3-gal-title"), sub = el("div", "m3-gal-sub"), foot = el("div", "m3-gal-foot"), cap = el("div", "m3-gal-cap"), toggle = btn("m3-gal-toggle"), bar = el("div", "m3-gal-bar"), now = el("span", "m3-gal-time", "0:00"), total = el("span", "m3-gal-time", "0:00"), seek = el("input", "m3-gal-seek");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Photo");
  back.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>';
  back.setAttribute("aria-label", "Close");
  seek.type = "range";
  seek.min = "0";
  seek.max = "1000";
  seek.step = "1";
  seek.value = "0";
  seek.setAttribute("aria-label", "Seek");
  who.append(title, sub);
  top.append(back, who);
  bar.append(now, seek, total);
  foot.append(cap, bar);
  root.append(track, top, toggle, foot);
  const isVideo = i => items[i]?.kind === "video";
  const slides = items.map(it => {
   const s = el("div", "m3-gal-slide"), img = new Image;
   img.alt = it.kind === "video" ? "" : it.alt || "Photo";
   img.decoding = "async";
   img.draggable = false;
   if (it.kind === "video") {
    const box = el("div", "m3-gal-vid"), spin = el("span", "m3-gal-spin");
    spin.innerHTML = LOADER;
    if (it.poster) img.src = it.poster;
    box.append(img, spin);
    s.append(box);
    s.classList.add("is-video");
    s._el = box;
    s._img = img;
    s._load = () => {};
   } else {
    if (it.poster) img.src = it.poster; else if (it.src) img.src = it.src;
    s.append(img);
    s._el = img;
    s._img = img;
    s._load = async () => {
     if (s._done || !it.url) return;
     s._done = true;
     try {
      const src = await blobUrl(it.url), full = new Image;
      full.src = src;
      await full.decode();
      img.src = src;
     } catch {
      s._done = false;
     }
    };
   }
   track.append(s);
   return s;
  });
  let z = {
   s: 1,
   x: 0,
   y: 0
  };
  const cur = () => slides[at]._el;
  const fit = () => {
   const img = slides[at]._img, W = root.clientWidth, H = root.clientHeight, r = (img.naturalWidth || W) / (img.naturalHeight || H);
   return W / H > r ? {
    w: H * r,
    h: H
   } : {
    w: W,
    h: W / r
   };
  };
  const bounds = () => {
   const W = root.clientWidth, H = root.clientHeight, f = fit();
   return {
    mx: Math.max(0, (f.w * z.s - W) / 2),
    my: Math.max(0, (f.h * z.s - H) / 2)
   };
  };
  const applyZoom = animate => {
   const n = cur();
   n.style.transition = animate ? "transform 200ms ease-out" : "none";
   const b = bounds();
   z.x = Math.max(-b.mx, Math.min(b.mx, z.x));
   z.y = Math.max(-b.my, Math.min(b.my, z.y));
   n.style.transform = z.s === 1 && !z.x && !z.y ? "" : `translate(${z.x}px,${z.y}px) scale(${z.s})`;
  };
  const resetZoom = () => {
   z = {
    s: 1,
    x: 0,
    y: 0
   };
   for (const sl of slides) {
    sl._el.style.transform = "";
   }
  };
  const place = (dx = 0, animate = true) => {
   track.style.transition = animate ? "transform 260ms cubic-bezier(.2,.8,.2,1)" : "none";
   track.style.transform = `translateX(calc(${-at * 100}% + ${dx}px))`;
  };
  let hideTimer = 0, seeking = false, pendingSeek = -1;
  const vid = () => slides[at]._video || null;
  const busy = (sl, on) => {
   sl.classList.toggle("loading", on);
   if (sl === slides[at]) root.classList.toggle("busy", on);
  };
  const paint = () => {
   if (!isVideo(at)) return;
   const v = vid(), d = v && Number.isFinite(v.duration) && v.duration > 0 ? v.duration : items[at].duration || 0, t = v ? v.currentTime : 0;
   total.textContent = clock(d);
   if (!seeking) seek.value = String(d > 0 ? Math.round(t / d * 1e3) : 0);
   now.textContent = clock(seeking && d > 0 ? seek.value / 1e3 * d : t);
   seek.style.setProperty("--p", seek.value / 10 + "%");
   const label = v && !v.paused && !v.ended ? "Pause" : "Play";
   if (toggle.dataset.state !== label) {
    toggle.dataset.state = label;
    toggle.innerHTML = icon(label.toLowerCase(), 34);
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
   }
  };
  const showBars = () => {
   root.classList.remove("bare");
   clearTimeout(hideTimer);
   const v = vid();
   if (v && !v.paused && !v.ended && !seeking) hideTimer = setTimeout(() => root.classList.add("bare"), 2500);
  };
  function startVideo(i, autoplay) {
   const sl = slides[i], it = items[i];
   if (sl._video || closed) return;
   const v = el("video", "m3-gal-video");
   v.playsInline = true;
   v.preload = "auto";
   v.disablePictureInPicture = true;
   if (it.poster) v.poster = it.poster;
   sl._video = v;
   sl._el.append(v);
   sl.classList.remove("failed");
   busy(sl, true);
   const mine = () => !closed && v === vid();
   for (const ev of [ "timeupdate", "durationchange", "loadedmetadata" ]) v.addEventListener(ev, () => {
    if (mine()) paint();
   });
   for (const ev of [ "play", "pause", "ended" ]) v.addEventListener(ev, () => {
    if (mine()) {
     paint();
     showBars();
    }
   });
   v.addEventListener("loadedmetadata", () => {
    if (mine() && pendingSeek >= 0 && Number.isFinite(v.duration)) {
     v.currentTime = pendingSeek * v.duration;
     pendingSeek = -1;
    }
   });
   v.addEventListener("loadeddata", () => {
    if (sl._video === v) busy(sl, false);
   });
   v.addEventListener("waiting", () => {
    if (sl._video === v) busy(sl, true);
   });
   v.addEventListener("playing", () => {
    if (sl._video === v) busy(sl, false);
   });
   const fail = () => {
    if (sl._video !== v) return;
    busy(sl, false);
    sl.classList.add("failed");
   };
   v.addEventListener("error", fail);
   Promise.resolve(it.src || blobUrl(it.url)).then(src => {
    if (sl._video !== v) return;
    v.src = src;
    if (autoplay) v.play().catch(() => {});
   }, fail);
   paint();
  }
  function stopVideo(sl) {
   const v = sl?._video;
   if (!v) return;
   sl._video = null;
   v.pause();
   v.removeAttribute("src");
   v.load();
   v.remove();
   busy(sl, false);
  }
  toggle.onclick = e => {
   e.stopPropagation();
   if (!isVideo(at)) return;
   const v = vid();
   if (!v) startVideo(at, true); else if (v.paused || v.ended) v.play().catch(() => {}); else v.pause();
   showBars();
  };
  seek.addEventListener("pointerdown", () => {
   seeking = true;
   showBars();
  });
  seek.addEventListener("input", () => {
   seeking = true;
   const v = vid(), d = v?.duration;
   if (v && Number.isFinite(d) && d > 0) v.currentTime = seek.value / 1e3 * d; else {
    pendingSeek = seek.value / 1e3;
    if (!v) startVideo(at, false);
   }
   paint();
   showBars();
  });
  const seekDone = () => {
   if (!seeking) return;
   seeking = false;
   paint();
   showBars();
  };
  for (const ev of [ "change", "pointerup", "pointercancel" ]) seek.addEventListener(ev, seekDone);
  const show = (autoplay = false) => {
   const it = items[at], video = isVideo(at);
   title.textContent = it.title || "";
   sub.textContent = [ it.sub, items.length > 1 ? at + 1 + " of " + items.length : "" ].filter(Boolean).join(" · ");
   cap.textContent = it.caption || "";
   cap.hidden = !it.caption;
   cap.dir = "auto";
   cap.scrollTop = 0;
   bar.hidden = toggle.hidden = !video;
   foot.hidden = !video && !it.caption;
   root.classList.toggle("on-video", video);
   root.classList.toggle("busy", slides[at].classList.contains("loading"));
   root.setAttribute("aria-label", (video ? "Video " : "Photo ") + (at + 1) + " of " + items.length);
   clearTimeout(hideTimer);
   seeking = false;
   pendingSeek = -1;
   if (video) {
    if (autoplay) startVideo(at, true);
    paint();
   }
   for (const k of [ at, at + 1, at - 1 ]) slides[k]?._load();
  };
  const go = i => {
   if (i < 0 || i >= items.length) {
    place(0);
    return;
   }
   if (i !== at) {
    resetZoom();
    const was = slides[at];
    at = i;
    stopVideo(was);
    show(false);
   }
   place(0);
  };
  function close(fromHistory = false) {
   if (closed) return;
   closed = true;
   for (const n of made.splice(0)) n.inert = false;
   for (const sl of slides) stopVideo(sl);
   removeEventListener("popstate", onPop);
   removeEventListener("keydown", onKey, true);
   document.removeEventListener("visibilitychange", onHide);
   ro?.disconnect();
   clearTimeout(root._tapTimer);
   clearTimeout(hideTimer);
   root.classList.add("closing");
   setTimeout(() => root.remove(), 160);
   if (!fromHistory && history.state?.m3Gallery) history.back();
   if (!typing && opener?.isConnected && typeof opener.focus === "function") opener.focus({
    preventScroll: true
   });
  }
  root._close = close;
  const onPop = () => close(true), onHide = () => {
   if (document.hidden) vid()?.pause();
  };
  const onKey = e => {
   if (e.key === "Escape") {
    e.preventDefault();
    close();
   } else if (e.key === " " && isVideo(at)) {
    e.preventDefault();
    toggle.click();
   } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target !== seek) go(at + (e.key === "ArrowRight" ? 1 : -1));
  };
  back.onclick = e => {
   e.stopPropagation();
   close();
  };
  const pts = new Map;
  let g = null, lastTap = 0;
  const mid = () => {
   const [a, b] = [ ...pts.values() ];
   return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    d: Math.hypot(a.x - b.x, a.y - b.y)
   };
  };
  const centre = () => {
   const r = root.getBoundingClientRect();
   return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2
   };
  };
  root.addEventListener("pointerdown", e => {
   if (e.target.closest(".m3-gal-top, .m3-gal-bar, .m3-gal-toggle")) return;
   if (e.target.closest(".m3-gal-cap") && cap.scrollHeight > cap.clientHeight + 1) return;
   try {
    root.setPointerCapture(e.pointerId);
   } catch {}
   pts.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY
   });
   if (pts.size === 2) {
    if (isVideo(at)) {
     g = null;
     return;
    }
    const m = mid();
    g = {
     kind: "pinch",
     d0: m.d || 1,
     s0: z.s,
     x0: z.x,
     y0: z.y,
     m0: m
    };
    return;
   }
   g = {
    kind: "",
    x0: e.clientX,
    y0: e.clientY,
    t0: performance.now(),
    zx: z.x,
    zy: z.y
   };
  });
  root.addEventListener("pointermove", e => {
   if (!pts.has(e.pointerId) || !g) return;
   pts.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY
   });
   if (g.kind === "pinch" && pts.size === 2) {
    const m = mid(), c = centre(), s1 = Math.max(1, Math.min(4, g.s0 * m.d / g.d0)), k = s1 / g.s0;
    z.s = s1;
    z.x = m.x - c.x - k * (g.m0.x - c.x - g.x0) + 0;
    z.y = m.y - c.y - k * (g.m0.y - c.y - g.y0);
    applyZoom(false);
    return;
   }
   const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
   if (!g.kind) {
    if (Math.hypot(dx, dy) < 8) return;
    g.kind = z.s > 1 ? "pan" : Math.abs(dx) >= Math.abs(dy) ? "swipe" : dy > 0 ? "down" : "none";
   }
   if (g.kind === "pan") {
    z.x = g.zx + dx;
    z.y = g.zy + dy;
    applyZoom(false);
   } else if (g.kind === "swipe") {
    const edge = at === 0 && dx > 0 || at === items.length - 1 && dx < 0;
    place(edge ? dx / 3 : dx, false);
   } else if (g.kind === "down") {
    const d = Math.max(0, dy);
    cur().style.transition = "none";
    cur().style.transform = `translateY(${d}px) scale(${1 - Math.min(.25, d / 1600)})`;
    root.style.setProperty("--m3-gal-bg", String(Math.max(.25, 1 - d / 500)));
   }
  });
  const end = e => {
   if (!pts.has(e.pointerId)) return;
   pts.delete(e.pointerId);
   if (!g) return;
   if (g.kind === "pinch") {
    if (pts.size === 0) {
     if (z.s < 1.05) {
      z = {
       s: 1,
       x: 0,
       y: 0
      };
     }
     applyZoom(true);
     g = null;
    } else {
     const [p] = [ ...pts.values() ];
     g = {
      kind: "pan",
      x0: p.x,
      y0: p.y,
      zx: z.x,
      zy: z.y
     };
    }
    return;
   }
   if (pts.size) return;
   const dx = e.clientX - g.x0, dy = e.clientY - g.y0, dt = performance.now() - (g.t0 || 0), W = root.clientWidth;
   if (g.kind === "swipe") {
    const fast = dt < 300 && Math.abs(dx) > 40;
    go(dx < -W * .18 || fast && dx < 0 ? at + 1 : dx > W * .18 || fast && dx > 0 ? at - 1 : at);
   } else if (g.kind === "down") {
    if (dy > Math.min(110, root.clientHeight * .15)) close(); else {
     cur().style.transition = "transform 200ms ease-out";
     cur().style.transform = "";
     root.style.removeProperty("--m3-gal-bg");
    }
   } else if (g.kind === "pan") applyZoom(true); else if (!g.kind && isVideo(at)) {
    if (root.classList.contains("bare")) showBars(); else {
     clearTimeout(hideTimer);
     root.classList.add("bare");
    }
   } else if (!g.kind) {
    const now = performance.now();
    if (now - lastTap < 300) {
     lastTap = 0;
     clearTimeout(root._tapTimer);
     const c = centre();
     if (z.s > 1) z = {
      s: 1,
      x: 0,
      y: 0
     }; else {
      z.s = 2.5;
      z.x = -1.5 * (e.clientX - c.x);
      z.y = -1.5 * (e.clientY - c.y);
     }
     applyZoom(true);
    } else {
     lastTap = now;
     clearTimeout(root._tapTimer);
     root._tapTimer = setTimeout(() => root.classList.toggle("bare"), 260);
    }
   }
   g = null;
  };
  root.addEventListener("pointerup", end);
  root.addEventListener("pointercancel", end);
  let size = "";
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
   const now = root.clientWidth + "x" + root.clientHeight;
   if (now === size) return;
   const first = !size;
   size = now;
   if (first || closed) return;
   pts.clear();
   g = null;
   lastTap = 0;
   clearTimeout(root._tapTimer);
   resetZoom();
   cur().style.transition = "none";
   root.style.removeProperty("--m3-gal-bg");
   place(0, false);
  }) : null;
  document.body.append(root);
  place(0, false);
  show(true);
  ro?.observe(root);
  for (const n of document.body.children) if (n !== root && !n.inert) {
   n.inert = true;
   made.push(n);
  }
  if (!history.state?.m3Gallery) history.pushState({
   m3Gallery: true
  }, "");
  addEventListener("popstate", onPop);
  addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", onHide);
  back.focus({
   preventScroll: true
  });
  return close;
 }
 window.M3Kit = {
  icon: icon,
  LOADER: LOADER,
  actions: actions,
  swipe: swipe,
  media: media,
  seed: seed,
  thumb: thumb,
  gallery: gallery,
  clock: clock,
  whenNear: whenNear,
  keepScroll: keepScroll,
  detectWhen: detectWhen,
  MORE_REACTIONS: MORE_REACTIONS
 };
})();
