class VoicePCM extends AudioWorkletProcessor {
 constructor(options) {
  super();
  const target = options && options.processorOptions && options.processorOptions.targetRate || 24e3;
  this.ratio = sampleRate / target;
  this.pos = 0;
  this.prev = 0;
  this.buffer = new Int16Array(Math.round(target * .05));
  this.index = 0;
  this.voiced = 0;
  this.silent = 0;
  this.turn = 0;
  this.peak = 0;
  this.port.onmessage = e => {
   if (e.data === "commit") this.commit(true);
  };
 }
 push(v) {
  this.buffer[this.index++] = Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  if (this.index === this.buffer.length) this.flush();
 }
 flush() {
  if (!this.index) return;
  const out = this.buffer.slice(0, this.index).buffer;
  this.port.postMessage({
   audio: out,
   level: this.peak
  }, [ out ]);
  this.index = 0;
  this.peak = 0;
 }
 commit(asked) {
  if (this.voiced > sampleRate * .18) {
   this.flush();
   this.port.postMessage({
    commit: true
   });
  } else if (asked) this.port.postMessage({
   idle: true
  });
  this.voiced = 0;
  this.silent = 0;
  this.turn = 0;
 }
 process(inputs) {
  const ch = inputs[0] && inputs[0][0];
  if (!ch || !ch.length) return true;
  let energy = 0;
  for (let i = 0; i < ch.length; i++) energy += ch[i] * ch[i];
  let p = this.pos;
  while (p < ch.length - 1) {
   const i = Math.floor(p), f = p - i;
   const a = i < 0 ? this.prev : ch[i], b = ch[i + 1];
   this.push(a + (b - a) * f);
   p += this.ratio;
  }
  this.pos = p - ch.length;
  this.prev = ch[ch.length - 1];
  const rms = Math.sqrt(energy / ch.length);
  this.peak = Math.max(this.peak, Math.min(1, rms * 10));
  if (rms > .014) {
   this.voiced += ch.length;
   this.silent = 0;
  } else this.silent += ch.length;
  if (this.voiced) this.turn += ch.length;
  if (this.voiced > sampleRate * .18 && (this.silent > sampleRate || this.turn > sampleRate * 25)) this.commit();
  return true;
 }
}

registerProcessor("khalfan-dictation-pcm", VoicePCM);
