(() => {
 const WORKLET_URL = "/dictation-pcm-worklet.js?v=20261208-1", WORKLET_NAME = "khalfan-dictation-pcm";
 const REALTIME_URL = "wss://api.openai.com/v1/realtime?intent=transcription";
 const CONNECT_TIMEOUT_MS = 12e3, MAX_BACKLOG = 1200;
 const named = (name, message) => Object.assign(new Error(message), {
  name: name
 });
 class Assembler {
  constructor(emit) {
   this.emit = emit;
   this.deltas = new Map;
   this.completed = new Map;
   this.order = [];
   this.delivered = new Set;
  }
  committed(id) {
   if (!this.order.includes(id) && !this.delivered.has(id)) this.order.push(id);
   this.flush();
  }
  delta(id, text) {
   if (this.delivered.has(id)) return;
   this.deltas.set(id, (this.deltas.get(id) || "") + text);
   this.emit.onPartial(this.pending());
  }
  done(id, text) {
   if (this.delivered.has(id)) return;
   this.completed.set(id, text);
   this.flush();
  }
  pending() {
   return [ ...this.deltas.values() ].map(t => t.trim()).filter(Boolean).join(" ");
  }
  waiting() {
   return this.order.length > 0 || this.deltas.size > 0;
  }
  flush() {
   while (this.order.length && this.completed.has(this.order[0])) {
    const id = this.order.shift(), text = (this.completed.get(id) || "").trim();
    this.completed.delete(id);
    this.deltas.delete(id);
    this.delivered.add(id);
    if (text) this.emit.onFinal(text);
   }
   this.emit.onPartial(this.pending());
  }
 }
 function friendly(e) {
  const name = e?.name || "", msg = String(e?.message || e || "");
  if (/quota|credit|billing/i.test(msg)) return "The speech account has no credit left.";
  if (name === "SessionError") return msg || "Live speech did not start.";
  if (name === "SocketError") return "Could not reach the speech service.";
  if (name === "InsecureContext") return "This browser cannot stream the microphone.";
  return msg || "Live speech stopped.";
 }
 class LiveDictation {
  constructor(callbacks) {
   this.cb = callbacks;
   this.socket = null;
   this.context = null;
   this.worklet = null;
   this.active = false;
   this.open = false;
   this.failed = false;
   this.backlog = [];
   this.commits = 0;
   this.replied = null;
   this.finals = [];
   this.transcript = new Assembler({
    onPartial: t => this.cb.onPartial?.(t),
    onFinal: t => {
     this.finals.push(t);
     this.cb.onFinal?.(t);
    }
   });
  }
  async start(stream) {
   this.active = true;
   let step = "setup";
   try {
    if (!window.isSecureContext || typeof AudioWorkletNode === "undefined") throw named("InsecureContext", "Audio worklet unavailable");
    const AC = window.AudioContext || window.webkitAudioContext;
    const context = new AC;
    this.context = context;
    const resumed = context.resume().catch(() => {});
    const moduleLoaded = context.audioWorklet.addModule(WORKLET_URL);
    const session = fetch("/api/voice/session", {
     method: "POST"
    }).then(async r => ({
     ok: r.ok,
     data: await r.json().catch(() => ({}))
    }));
    moduleLoaded.catch(() => {});
    session.catch(() => {});
    step = "audio";
    await moduleLoaded;
    await resumed;
    if (!this.active) return;
    const worklet = new AudioWorkletNode(context, WORKLET_NAME, {
     processorOptions: {
      targetRate: 24e3
     }
    });
    this.worklet = worklet;
    worklet.port.onmessage = ({data: data}) => this.chunk(data);
    context.createMediaStreamSource(stream).connect(worklet);
    worklet.connect(context.destination);
    step = "session";
    const {ok: ok, data: data} = await session;
    if (!ok || !data.token) throw named("SessionError", data.error || "");
    if (!this.active) return;
    step = "socket";
    const socket = new WebSocket(REALTIME_URL, [ "realtime", "openai-insecure-api-key." + data.token ]);
    this.socket = socket;
    this.connectTimer = setTimeout(() => {
     if (this.active && !this.open) this.fail(named("SocketError", "Speech connection timed out"));
    }, CONNECT_TIMEOUT_MS);
    socket.onopen = () => {
     clearTimeout(this.connectTimer);
     this.open = true;
     for (const m of this.backlog) socket.send(m);
     this.backlog = [];
    };
    socket.onmessage = ({data: raw}) => {
     try {
      this.event(JSON.parse(String(raw)));
     } catch {}
    };
    socket.onerror = () => {
     if (this.active) this.fail(named("SocketError", "WebSocket error"));
    };
    socket.onclose = ev => {
     if (this.active) this.fail(named("SocketError", "WebSocket closed " + ev.code));
    };
   } catch (e) {
    if (this.active) this.fail(e, step);
   }
  }
  text() {
   return [ ...this.finals, this.transcript.pending() ].filter(Boolean).join(" ").trim();
  }
  async finish(maxWaitMs = 2500) {
   if (!this.active) return this.text();
   const t0 = performance.now(), worklet = this.worklet;
   if (worklet) await new Promise(res => {
    this.replied = res;
    worklet.port.postMessage("commit");
    setTimeout(res, 150);
   });
   while (this.active && this.busy() && performance.now() - t0 < maxWaitMs) await new Promise(r => setTimeout(r, 30));
   const text = this.text();
   this.stop();
   return text;
  }
  stop() {
   this.active = false;
   this.open = false;
   this.backlog = [];
   clearTimeout(this.connectTimer);
   if (this.worklet) {
    this.worklet.port.onmessage = null;
    try {
     this.worklet.disconnect();
    } catch {}
   }
   if (this.socket) {
    this.socket.onclose = null;
    try {
     this.socket.close();
    } catch {}
   }
   this.context?.close().catch(() => {});
  }
  busy() {
   return this.backlog.length > 0 || this.commits > 0 || this.transcript.waiting();
  }
  fail(e, step = "socket") {
   console.warn("[dictation] live speech failed at " + step + ":", e);
   this.failed = true;
   this.stop();
   this.cb.onError?.(friendly(e));
  }
  chunk(data) {
   if (!this.active) return;
   if ((data.commit || data.idle) && this.replied) {
    const r = this.replied;
    this.replied = null;
    r();
   }
   let msg = null;
   if (data.audio) {
    const bytes = new Uint8Array(data.audio);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    msg = JSON.stringify({
     type: "input_audio_buffer.append",
     audio: btoa(bin)
    });
    this.cb.onLevel?.(data.level ?? 0);
   }
   if (data.commit) {
    this.commits++;
    msg = JSON.stringify({
     type: "input_audio_buffer.commit"
    });
   }
   if (!msg) return;
   const s = this.socket;
   if (this.open && s && s.readyState === WebSocket.OPEN) {
    if (s.bufferedAmount > 1e6) return this.fail(named("SocketError", "Upload too slow"));
    s.send(msg);
   } else if (this.backlog.length < MAX_BACKLOG) this.backlog.push(msg);
  }
  event(ev) {
   if (!this.active) return;
   const id = ev.item_id || "";
   switch (ev.type) {
   case "input_audio_buffer.committed":
    this.commits = Math.max(0, this.commits - 1);
    this.transcript.committed(id);
    break;

   case "conversation.item.input_audio_transcription.delta":
    this.transcript.delta(id, ev.delta || "");
    break;

   case "conversation.item.input_audio_transcription.completed":
    this.transcript.done(id, ev.transcript || "");
    break;

   case "conversation.item.input_audio_transcription.failed":
    this.transcript.done(id, "");
    break;

   case "error":
    this.fail(named("SocketError", ev.error?.message || "Transcription error"), "transcription");
    break;
   }
  }
 }
 window.LiveDictation = LiveDictation;
 window.LiveDictation.Assembler = Assembler;
})();
