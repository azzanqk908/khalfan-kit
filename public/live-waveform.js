export class LiveWaveform {
 constructor(canvas, onActivity) {
  this.canvas = canvas;
  this.onActivity = onActivity;
  this.paint = canvas.getContext?.("2d");
  this.mode = "idle";
  this.reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  this.smoothedLevel = 0;
  this.bars = [];
  this.color = [ 114, 152, 142 ];
  this.previousFrame = null;
  this.draw(0, 0);
  this.lastTalking = 0;
 }
 start() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio) {
   try {
    this.audio = new Audio;
    this.audio.resume().catch(() => {});
   } catch {}
  }
  this.started = true;
  this.previousFrame = null;
  const tick = time => {
   if (!this.started) return;
   const input = this.level(this.input), output = this.level(this.output);
   if (output > .008) this.lastTalking = time;
   this.onActivity({
    talking: output > .008 || this.lastTalking > 0 && time - this.lastTalking < 240,
    input: input,
    output: output
   });
   this.draw(time, this.mode === "talking" ? output : input);
   this.frame = requestAnimationFrame(tick);
  };
  this.frame = requestAnimationFrame(tick);
 }
 connect(stream, kind) {
  if (!this.audio || !stream?.getAudioTracks().length) return;
  this[kind]?.source.disconnect();
  try {
   const analyser = this.audio.createAnalyser();
   analyser.fftSize = 1024;
   const source = this.audio.createMediaStreamSource(stream);
   source.connect(analyser);
   this[kind] = {
    source: source,
    analyser: analyser,
    values: new Float32Array(analyser.fftSize)
   };
  } catch {}
 }
 level(meter) {
  if (!meter) return 0;
  meter.analyser.getFloatTimeDomainData(meter.values);
  return Math.sqrt(meter.values.reduce((sum, value) => sum + value * value, 0) / meter.values.length);
 }
 setMode(mode) {
  if (mode === this.mode && !this.pendingIntro) return;
  const quiet = (a, b) => [ "listening", "talking" ].includes(a) && [ "listening", "talking" ].includes(b);
  this.trans = {
   t0: performance.now(),
   from: [ ...this.color ],
   kick: this.pendingIntro ? 0 : quiet(this.mode, mode) ? 12 : mode === "ended" || mode === "muted" ? -18 : 30,
   intro: this.pendingIntro
  };
  this.pendingIntro = false;
  this.mode = mode;
  this.loop();
 }
 intro() {
  this.bars = this.bars.map(() => 0);
  this.pendingIntro = true;
  this.setMode(this.mode === "ended" ? "idle" : this.mode);
 }
 loop() {
  if (this.started || this.reduced || this.looping) {
   if (!this.started) this.draw(performance.now(), 0);
   return;
  }
  this.looping = true;
  const tick = time => {
   if (this.started) {
    this.looping = false;
    return;
   }
   this.draw(time, 0);
   if (this.trans && time - this.trans.t0 < 1400) requestAnimationFrame(tick); else {
    this.looping = false;
    this.trans = null;
    this.draw(time, 0);
   }
  };
  requestAnimationFrame(tick);
 }
 draw(time, level) {
  const ctx = this.paint;
  if (!ctx) return;
  const rect = this.canvas.getBoundingClientRect();
  const width = rect.width || 320, height = rect.height || 220, scale = Math.min(window.devicePixelRatio || 1, 2);
  if (this.canvas.width !== Math.round(width * scale) || this.canvas.height !== Math.round(height * scale)) {
   this.canvas.width = Math.round(width * scale);
   this.canvas.height = Math.round(height * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const elapsed = this.previousFrame == null ? 16 : Math.max(0, Math.min(64, time - this.previousFrame));
  this.previousFrame = time;
  const ease = ms => this.reduced ? 1 : 1 - Math.exp(-elapsed / ms);
  this.smoothedLevel += (level - this.smoothedLevel) * ease(level > this.smoothedLevel ? 100 : 280);
  const palette = {
   listening: [ 71, 220, 192 ],
   talking: [ 183, 154, 255 ],
   searching: [ 238, 189, 110 ],
   muted: [ 128, 140, 146 ],
   ended: [ 128, 140, 146 ],
   connecting: [ 114, 196, 220 ],
   permission: [ 238, 189, 110 ]
  };
  const targetColor = palette[this.mode] || [ 114, 152, 142 ];
  this.color = this.color.map((value, i) => value + (targetColor[i] - value) * ease(220));
  const rgb = this.color.map(Math.round).join(",");
  const color = `rgb(${rgb})`;
  const tr = this.reduced ? null : this.trans, since = tr ? performance.now() - tr.t0 : 1e9;
  const moving = !this.reduced && (this.started || !!tr);
  const t = moving ? time / 1e3 : 0;
  const strength = this.reduced ? 0 : Math.min(1, this.smoothedLevel * 7);
  const glow = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width * .47);
  glow.addColorStop(0, `rgba(${rgb},0.125)`);
  glow.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const count = 37, gap = width / (count + 5), barWidth = Math.max(3, gap * .43);
  for (let i = 0; i < count; i++) {
   const p = i / (count - 1), envelope = Math.pow(Math.sin(p * Math.PI), .75);
   let bar = 5 + envelope * 10;
   if (this.mode === "listening") bar = 6 + envelope * (13 + strength * 100) * (.65 + .35 * Math.sin(i * .7 + t * 3));
   if (this.mode === "talking") bar = 10 + envelope * (48 + strength * 95) * (.45 + .55 * Math.abs(Math.sin(i * .57 - t * 7)));
   if (this.mode === "searching" || this.mode === "connecting") {
    const sweep = (Math.sin(p * Math.PI * 2 - t * 3) + 1) / 2;
    bar = 5 + envelope * (this.mode === "searching" ? 66 : 30) * Math.pow(sweep, 5);
   }
   if (this.mode === "muted") bar = 3 + envelope * 2;
   if (this.mode === "ended") bar = 2;
   const dist = Math.abs(i - (count - 1) / 2), tau = since - dist * 16;
   if (tr && tau > 0 && tr.kick) bar += tr.kick * envelope * Math.sin(tau / 1e3 * Math.PI * 2 * 3.2) * Math.exp(-tau / 260);
   bar = Math.max(1, Math.min(height * .72, bar));
   this.bars[i] ??= bar;
   if (tr?.intro && tau <= 0) this.bars[i] = 0;
   this.bars[i] += (bar - this.bars[i]) * ease(tr?.intro ? 90 : 150);
   bar = this.bars[i];
   const x = (width - gap * (count - 1)) / 2 + i * gap;
   const mix = tr ? Math.max(0, Math.min(1, tau / 260)) : 1;
   ctx.strokeStyle = mix >= 1 ? color : `rgb(${tr.from.map((v, k) => Math.round(v + (targetColor[k] - v) * mix)).join(",")})`;
   ctx.globalAlpha = .35 + envelope * .65;
   ctx.lineWidth = barWidth;
   ctx.lineCap = "round";
   ctx.beginPath();
   ctx.moveTo(x, (height - bar) / 2);
   ctx.lineTo(x, (height + bar) / 2);
   ctx.stroke();
  }
  if (tr && since < 700) {
   const k = since / 700, r = 8 + k * width * .42;
   ctx.globalAlpha = (1 - k) * .55;
   ctx.lineWidth = 2 + (1 - k) * 4;
   ctx.strokeStyle = `rgb(${targetColor.join(",")})`;
   ctx.beginPath();
   ctx.ellipse(width / 2, height / 2, r, r * .55, 0, 0, Math.PI * 2);
   ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (tr && since > 1400) this.trans = null;
 }
 stop() {
  this.started = false;
  cancelAnimationFrame(this.frame);
  this.input?.source.disconnect();
  this.output?.source.disconnect();
  this.input = this.output = null;
  this.audio?.close().catch(() => {});
  this.audio = null;
  this.lastTalking = 0;
  this.setMode("ended");
 }
}
