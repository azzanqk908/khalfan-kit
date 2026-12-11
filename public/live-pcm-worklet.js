class KhalfanPCM extends AudioWorkletProcessor {
 constructor() {
  super();
  this.samples = new Int16Array(2400);
  this.offset = 0;
 }
 process(inputs) {
  const input = inputs[0]?.[0];
  if (input) for (const value of input) {
   this.samples[this.offset++] = Math.round(Math.max(-1, Math.min(1, value)) * 32767);
   if (this.offset === this.samples.length) {
    this.port.postMessage(this.samples.buffer, [ this.samples.buffer ]);
    this.samples = new Int16Array(2400);
    this.offset = 0;
   }
  }
  return true;
 }
}

registerProcessor("khalfan-pcm", KhalfanPCM);
