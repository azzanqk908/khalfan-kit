const PCM_BYTES_PER_SECOND = 24e3 * 2;

const MAX_QUEUED_BYTES = PCM_BYTES_PER_SECOND * 12;

const MAX_BATCH_BYTES = PCM_BYTES_PER_SECOND * 4;

export class LiveStream {
 constructor({request: request, current: current, onEvent: onEvent, onError: onError, onOutput: onOutput}) {
  Object.assign(this, {
   request: request,
   current: current,
   onEvent: onEvent,
   onError: onError,
   onOutput: onOutput
  });
  this.abort = new AbortController;
  this.queue = [];
  this.queuedBytes = 0;
  this.sources = new Set;
  this.next = 0;
 }
 async prepare(media) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  this.audio = new Audio({
   sampleRate: 24e3
  });
  await this.audio.resume();
  await this.audio.audioWorklet.addModule("/live-pcm-worklet.js?v=20260912-4");
  if (this.closed) return;
  this.output = this.audio.createMediaStreamDestination();
  this.onOutput(this.output.stream);
  this.input = this.audio.createMediaStreamSource(media);
  this.capture = new AudioWorkletNode(this.audio, "khalfan-pcm");
  this.silence = this.audio.createGain();
  this.silence.gain.value = 0;
  this.input.connect(this.capture);
  this.capture.connect(this.silence);
  this.silence.connect(this.audio.destination);
  this.capture.port.onmessage = ({data: data}) => {
   if (!this.current.ready || this.current.ending || this.closed) return;
   this.enqueue(new Uint8Array(data));
  };
 }
 enqueue(chunk) {
  if (this.closed || this.current.ending) return;
  if (this.queuedBytes + chunk.byteLength > MAX_QUEUED_BYTES) {
   this.stop();
   this.onError(new Error("Voice upload could not catch up. Please reconnect and try again."));
   return;
  }
  this.queue.push(chunk);
  this.queuedBytes += chunk.byteLength;
  void this.flush();
 }
 async flush() {
  if (this.sending || this.closed) return;
  this.sending = true;
  try {
   while (this.queue.length && !this.closed && !this.current.ending) {
    const chunks = [];
    let size = 0;
    while (this.queue.length && size < MAX_BATCH_BYTES) {
     const chunk = this.queue[0], count = Math.min(chunk.length, MAX_BATCH_BYTES - size);
     chunks.push(chunk.subarray(0, count));
     size += count;
     if (count === chunk.length) this.queue.shift(); else this.queue[0] = chunk.subarray(count);
    }
    this.queuedBytes -= size;
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
     bytes.set(chunk, offset);
     offset += chunk.length;
    }
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    await this.request(`/api/live/sessions/${this.current.id}/audio`, {
     audio: btoa(binary)
    }, this.current, 1e4);
   }
  } catch (error) {
   if (!this.closed && !this.current.ending) this.onError(error);
  } finally {
   this.sending = false;
  }
 }
 play(delta) {
  if (this.closed || this.current.ending) return;
  const bytes = atob(delta), buffer = this.audio.createBuffer(1, bytes.length / 2, 24e3), samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
   const n = bytes.charCodeAt(i * 2) | bytes.charCodeAt(i * 2 + 1) << 8;
   samples[i] = (n >= 32768 ? n - 65536 : n) / 32768;
  }
  const source = this.audio.createBufferSource();
  source.buffer = buffer;
  source.connect(this.output);
  const when = Math.max(this.audio.currentTime + .025, this.next);
  if (when - this.audio.currentTime > 3) {
   this.onError(new Error("Audio fell behind. Tap to retry."));
   return;
  }
  this.sources.add(source);
  source.onended = () => {
   source.disconnect();
   this.sources.delete(source);
  };
  source.start(when);
  this.next = when + buffer.duration;
 }
 async receive() {
  try {
   const response = await fetch(`/api/live/sessions/${this.current.id}/events`, {
    headers: {
     "x-khalfan-live-token": this.current.token
    },
    signal: this.abort.signal
   });
   if (!response.ok || !response.body) throw new Error("Voice connection failed. Tap to retry.");
   const reader = response.body.getReader(), decoder = new TextDecoder;
   let pending = "";
   while (!this.closed) {
    const {done: done, value: value} = await reader.read();
    if (done) break;
    pending += decoder.decode(value, {
     stream: true
    });
    if (pending.length > 2 * 1024 * 1024) throw new Error("Invalid voice stream.");
    let end;
    while ((end = pending.indexOf("\n")) !== -1) {
     const line = pending.slice(0, end);
     pending = pending.slice(end + 1);
     if (!line) continue;
     const event = JSON.parse(line);
     if (event.type === "session.output_audio.delta") this.play(event.delta); else void this.onEvent(event);
    }
   }
   if (!this.closed && !this.current.ending) throw new Error("Voice connection ended. Tap to retry.");
  } catch (error) {
   if (!this.closed && !this.current.ending) this.onError(error);
  }
 }
 stop() {
  this.closed = true;
  this.abort.abort();
  this.queue = [];
  this.queuedBytes = 0;
  this.input?.disconnect();
  this.capture?.disconnect();
  this.silence?.disconnect();
  if (this.capture) this.capture.port.onmessage = null;
  for (const source of this.sources) {
   source.stop();
   source.disconnect();
  }
  this.sources.clear();
  this.audio?.close().catch(() => {});
 }
}
