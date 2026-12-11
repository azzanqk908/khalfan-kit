import { LiveStream } from "./live-stream.js?v=20260918-1";

import { LiveWaveform } from "./live-waveform.js?v=20261207-1";

const $ = id => document.getElementById(id);

const dialog = $("liveDialog");

const startButton = $("liveStart");

let call = null;

const state = (message, mode = "idle") => {
 const line = $("liveStatus");
 if (line.textContent !== message) {
  line.textContent = message;
  line.classList.remove("swap");
  void line.offsetWidth;
  line.classList.add("swap");
 }
 dialog.dataset.mode = mode;
 waveform.setMode(mode);
};

const waveform = new LiveWaveform($("liveWaveform"), activity => {
 if (!call?.ready || call.ending || call.reconnecting) return;
 const audio = $("liveAudio");
 call.talking = activity.talking && !audio.paused && !audio.muted && $("livePlay").hidden;
 renderActivity();
});

function renderActivity() {
 if (!call?.ready || call.ending || call.reconnecting) return;
 window.ThoughtSpace?.sync(!!call.searching);
 const mode = call.talking ? "talking" : call.searching ? "searching" : call.muted ? "muted" : "listening";
 const labels = {
  talking: "Talking",
  searching: "Searching",
  muted: "Mic muted",
  listening: "Listening"
 };
 if (dialog.dataset.mode !== mode) {
  state(labels[mode], mode);
  $("liveHelp").textContent = {
   talking: "Jump in whenever you like.",
   searching: "Checking that for you. You can keep talking.",
   muted: "Take your time. Unmute when you’re ready.",
   listening: "Go ahead. I’m here."
  }[mode];
 }
}

async function request(url, body = {}, current = null, timeout = 25e3) {
 const response = await fetch(url, {
  method: "POST",
  headers: {
   "Content-Type": "application/json",
   ...current?.token ? {
    "x-khalfan-live-token": current.token
   } : {}
  },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(timeout)
 });
 const json = await response.json().catch(() => ({}));
 if (!response.ok) throw Object.assign(new Error(json.error || "Could not reach Khalfan. Please try again."), {
  status: response.status,
  code: json.code
 });
 return json;
}

async function createCall(current) {
 const deadline = Date.now() + 2e4;
 while (!current.ending && call === current) {
  try {
   return await request("/api/live/sessions", {
    transport: "stream",
    voice: "meridian"
   });
  } catch (error) {
   if (error.code !== "voice_preparing" || Date.now() >= deadline) throw error;
   await new Promise(resolve => setTimeout(resolve, 250));
  }
 }
 return null;
}

let warm = null, retiring = Promise.resolve(), inChat = false, chatBusy = false;

function discardWarm() {
 const entry = warm;
 warm = null;
 if (!entry) return retiring;
 entry.cancelled = true;
 clearInterval(entry.heartbeat);
 retiring = entry.promise.then(session => session && request(`/api/live/sessions/${session.id}/end`, {}, session, 22e3)).catch(() => {});
 return retiring;
}

function prewarm() {
 if (!inChat || chatBusy || document.hidden || call) return Promise.resolve(null);
 if (warm) return warm.promise;
 const entry = {
  cancelled: false
 };
 warm = entry;
 entry.promise = (async () => {
  await retiring;
  if (entry.cancelled) return null;
  const response = await fetch("/api/live/status", {
   signal: AbortSignal.timeout(1e4)
  });
  if (!response.ok) return null;
  const status = await response.json();
  if (!status.configured || status.active || status.transport !== "stream" || entry.cancelled) return null;
  const session = await request("/api/live/sessions", {
   transport: "stream",
   voice: "meridian",
   standby: true
  });
  entry.session = session;
  if (!entry.cancelled && warm === entry) {
   entry.heartbeat = setInterval(async () => {
    if (entry.polling || entry.cancelled) return;
    entry.polling = true;
    try {
     const result = await request(`/api/live/sessions/${session.id}/heartbeat`, {}, session, 1e4);
     if ((result.closed || result.closing) && warm === entry) {
      warm = null;
      clearInterval(entry.heartbeat);
      void prewarm();
     }
    } catch {
     if (warm === entry) void discardWarm();
    } finally {
     entry.polling = false;
    }
   }, 1e4);
  }
  return session;
 })().catch(() => null).then(session => {
  if (!session && warm === entry) warm = null;
  return session;
 });
 return entry.promise;
}

function enterChat(busy = false) {
 inChat = true;
 chatBusy = busy;
 return prewarm();
}

function leaveChat() {
 inChat = false;
 return discardWarm();
}

function setChatBusy(busy) {
 chatBusy = busy;
 if (busy) void discardWarm(); else void prewarm();
}

function controls() {
 const active = !!call;
 startButton.hidden = active;
 startButton.disabled = active;
 $("liveEnd").hidden = !active;
 $("liveMute").hidden = !active;
 $("liveMute").disabled = !call?.ready;
 $("liveEnd").disabled = !!call?.ending;
 $("liveClose").hidden = active;
 $("liveLaunch").setAttribute("aria-pressed", String(active));
}

function cleanup(current) {
 current.stream?.stop();
 waveform.stop();
 window.ThoughtSpace?.stop();
 clearInterval(current.heartbeat);
 clearTimeout(current.startTimer);
 clearInterval(current.clock);
 current.media?.getTracks().forEach(track => track.stop());
 current.channel?.close();
 current.peer?.close();
 $("liveAudio").pause();
 $("liveAudio").srcObject = null;
 if (call === current) {
  call = null;
  controls();
 }
 window.dispatchEvent(new CustomEvent("khalfan-live-ended"));
}

async function stop(message = "Call ended") {
 const current = call;
 if (!current || current.ending) return current?.endPromise;
 current.ending = true;
 controls();
 current.media?.getTracks().forEach(track => {
  track.enabled = false;
 });
 $("liveAudio").muted = true;
 state("Ending call…", "connecting");
 current.endPromise = (async () => {
  let finalized = current.finalized;
  let working = false;
  if (current.id) {
   try {
    const result = await request(`/api/live/sessions/${current.id}/end`, {}, current, 22e3);
    finalized ||= result.finalized;
    working = result.working;
   } catch {}
  }
  cleanup(current);
  state(message + (current.id && !finalized ? ". Connection ended; final usage could not be confirmed." : "") + (working ? " Khalfan is finishing the task; its result will appear in chat." : ""));
  $("liveHelp").textContent = "Here whenever you need me.";
 })();
 return current.endPromise;
}

async function onEvent(current, event) {
 if (call !== current) return;
 if (event.type === "session.started" && !current.attaching && !current.ending) {
  current.attaching = true;
  try {
   if (!current.serverReady) await request(`/api/live/sessions/${current.id}/ready`, {}, current, 16e3);
   if (current.ending || call !== current) return;
   current.ready = true;
   clearTimeout(current.startTimer);
   current.media.getAudioTracks().forEach(track => {
    track.enabled = true;
   });
   $("liveAudio").muted = false;
   $("liveAudio").play().catch(() => {
    $("livePlay").hidden = false;
   });
   state("Listening", "listening");
   controls();
   $("liveHelp").textContent = "";
  } catch (error) {
   await stop(error.message);
  }
 } else if (event.type === "session.delegation.created" && current.ready && !current.ending) {
  current.searchGeneration++;
  current.searching = true;
  renderActivity();
 } else if (event.type === "session.closed") {
  current.finalized = true;
  if (!current.ending) await stop("Call ended");
 } else if (event.type === "error" && !current.ending) {
  await stop("Voice connection failed. Please try again");
 }
}

async function gatherIce(peer) {
 if (peer.iceGatheringState === "complete") return;
 await new Promise((resolve, reject) => {
  const timer = setTimeout(() => {
   peer.removeEventListener("icegatheringstatechange", change);
   reject(new Error("Audio connection timed out. Please try again."));
  }, 1e4);
  function change() {
   if (peer.iceGatheringState === "complete") {
    clearTimeout(timer);
    peer.removeEventListener("icegatheringstatechange", change);
    resolve();
   }
  }
  peer.addEventListener("icegatheringstatechange", change);
  change();
 });
}

async function start() {
 if (call) return;
 const current = {
  createdAt: Date.now(),
  ready: false,
  ending: false,
  searching: false,
  searchGeneration: 0
 };
 call = current;
 controls();
 waveform.start();
 $("livePlay").hidden = true;
 $("liveDuration").textContent = "0:00";
 $("liveMute").textContent = "Mute";
 $("liveMute").setAttribute("aria-pressed", "false");
 $("liveHelp").textContent = "One moment. Getting ready for you.";
 state("Connecting…", "connecting");
 try {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
   throw new Error("Live voice needs microphone access in a supported browser over HTTPS.");
  }
  const prepared = warm;
  warm = null;
  clearInterval(prepared?.heartbeat);
  const session = prepared ? await prepared.promise : null;
  if (session) {
   current.id = session.id;
   current.token = session.token;
  }
  if (current.ending || call !== current) {
   if (session) await request(`/api/live/sessions/${session.id}/end`, {}, session).catch(() => {});
   return;
  }
  const statusResponse = await fetch("/api/live/status", {
   signal: AbortSignal.timeout(1e4)
  });
  if (!statusResponse.ok) throw new Error("Could not reach Khalfan. Please sign in and try again.");
  const status = await statusResponse.json();
  if (!status.configured) throw new Error("Live voice needs an OpenAI API key on the Khalfan server. You can still send a voice note.");
  if (status.active && !current.id) throw new Error("A voice call is already open. End it before starting another.");
  if (current.ending || call !== current) return;
  state("Allow microphone access", "permission");
  current.media = await navigator.mediaDevices.getUserMedia({
   audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
   }
  });
  if (current.ending || call !== current) {
   current.media.getTracks().forEach(t => t.stop());
   return;
  }
  state("Connecting…", "connecting");
  current.media.getAudioTracks().forEach(track => {
   track.enabled = false;
  });
  waveform.connect(current.media, "input");
  if (status.transport === "stream") {
   current.stream = new LiveStream({
    request: request,
    current: current,
    onEvent: event => onEvent(current, event),
    onError: error => {
     if (call === current && !current.ending) void stop(error.message);
    },
    onOutput: stream => {
     $("liveAudio").srcObject = stream;
     waveform.connect(stream, "output");
     $("liveAudio").muted = true;
    }
   });
   await current.stream.prepare(current.media);
   if (current.ending || call !== current) return;
   if (!current.id) {
    await retiring;
    const session = await createCall(current);
    if (!session) return;
    current.id = session.id;
    current.token = session.token;
   }
   if (current.ending || call !== current) {
    await request(`/api/live/sessions/${current.id}/end`, {}, current).catch(() => {});
    return;
   }
   try {
    await request(`/api/live/sessions/${current.id}/ready`, {}, current, 16e3);
   } catch (error) {
    if (!session || ![ 404, 410 ].includes(error.status)) throw error;
    await request(`/api/live/sessions/${current.id}/end`, {}, current, 22e3).catch(() => {});
    if (current.ending || call !== current) return;
    const replacement = await createCall(current);
    if (!replacement) return;
    current.id = replacement.id;
    current.token = replacement.token;
    if (current.ending || call !== current) {
     await request(`/api/live/sessions/${current.id}/end`, {}, current).catch(() => {});
     return;
    }
    await request(`/api/live/sessions/${current.id}/ready`, {}, current, 16e3);
   }
   current.serverReady = true;
   if (current.ending || call !== current) return;
  } else {
   const peer = new RTCPeerConnection;
   current.peer = peer;
   for (const track of current.media.getTracks()) {
    track.enabled = false;
    peer.addTrack(track, current.media);
   }
   peer.ontrack = event => {
    if (call !== current) return;
    $("liveAudio").srcObject = event.streams[0] || new MediaStream([ event.track ]);
    waveform.connect($("liveAudio").srcObject, "output");
    $("liveAudio").muted = !current.ready;
    $("liveAudio").play().catch(() => {
     if (current.ready) $("livePlay").hidden = false;
    });
   };
   peer.onconnectionstatechange = () => {
    if (peer.connectionState === "connected") {
     current.reconnecting = false;
     renderActivity();
    }
    if (peer.connectionState === "failed" && !current.ending) void stop("Audio connection lost");
    if (peer.connectionState === "disconnected") {
     current.reconnecting = true;
     state("Reconnecting…", "connecting");
     setTimeout(() => {
      if (call === current && peer.connectionState === "disconnected") void stop("Audio connection lost");
     }, 8e3);
    }
   };
   const channel = peer.createDataChannel("oai-events");
   current.channel = channel;
   channel.onmessage = event => {
    try {
     void onEvent(current, JSON.parse(event.data));
    } catch {
     void stop("Voice connection failed");
    }
   };
   channel.onclose = () => {
    if (!current.ending && call === current) void stop("Voice connection ended");
   };
   await peer.setLocalDescription(await peer.createOffer());
   await gatherIce(peer);
   if (current.ending || call !== current) return;
   const session = await request("/api/live/sessions", {
    sdp: peer.localDescription.sdp,
    voice: "meridian"
   });
   current.id = session.id;
   current.token = session.token;
   current.answer = session.sdp;
   if (current.ending || call !== current) {
    await request(`/api/live/sessions/${current.id}/end`, {}, current).catch(() => {});
    return;
   }
  }
  current.startTimer = setTimeout(() => {
   if (!current.ready && call === current) void stop("Voice connection timed out. Tap to retry.");
  }, 12e3);
  current.heartbeat = setInterval(async () => {
   if (current.ending || current.heartbeatPending) return;
   current.heartbeatPending = true;
   const generation = current.searchGeneration;
   try {
    const heartbeat = await request(`/api/live/sessions/${current.id}/heartbeat`, {}, current, 1e4);
    if (heartbeat.closed || heartbeat.closing) {
     current.finalized ||= heartbeat.finalized;
     await stop("Call ended");
    } else if (current.ready && generation === current.searchGeneration) {
     current.searching = heartbeat.searching ?? heartbeat.status === "Checking with Khalfan";
     renderActivity();
    }
   } catch {
    await stop("Connection to Khalfan lost");
   } finally {
    current.heartbeatPending = false;
   }
  }, 1500);
  current.clock = setInterval(() => {
   const seconds = Math.floor((Date.now() - current.createdAt) / 1e3);
   $("liveDuration").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, 1e3);
  if (current.stream) void current.stream.receive(); else await current.peer.setRemoteDescription({
   type: "answer",
   sdp: current.answer
  });
 } catch (error) {
  const message = error.name === "NotAllowedError" ? "Microphone permission was denied. Allow microphone access and try again." : error.message;
  if (call === current && !current.ending) {
   if (current.id) await stop(message); else {
    cleanup(current);
    state(message);
    $("liveHelp").textContent = "You can close this window and keep using chat.";
   }
  }
 }
}

function open() {
 if (window.khalfanRecording?.()) return;
 if (!dialog.open) {
  dialog.showModal();
  waveform.intro();
 }
 if (!call) void start();
}

$("liveLaunch").addEventListener("click", open);

startButton.addEventListener("click", () => void start());

$("liveEnd").addEventListener("click", () => void stop());

$("liveMute").addEventListener("click", () => {
 if (!call?.ready || call.ending) return;
 call.muted = !call.muted;
 call.media.getAudioTracks().forEach(track => {
  track.enabled = !call.muted;
 });
 $("liveMute").textContent = call.muted ? "Unmute" : "Mute";
 $("liveMute").setAttribute("aria-pressed", String(call.muted));
 renderActivity();
});

$("livePlay").addEventListener("click", async () => {
 try {
  await $("liveAudio").play();
  $("livePlay").hidden = true;
 } catch {
  state("Audio playback is blocked. Check your browser sound settings.");
 }
});

function closeDialog() {
 if (!dialog.open || dialog.classList.contains("closing")) return;
 if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
  dialog.close();
  return;
 }
 dialog.classList.add("closing");
 setTimeout(() => {
  dialog.classList.remove("closing");
  dialog.close();
 }, 280);
}

$("liveClose").addEventListener("click", closeDialog);

dialog.addEventListener("cancel", event => {
 event.preventDefault();
 if (call) void stop().then(closeDialog); else closeDialog();
});

window.addEventListener("pagehide", () => {
 if (warm?.session) navigator.sendBeacon(`/api/live/sessions/${warm.session.id}/end`, new Blob([ JSON.stringify({
  token: warm.session.token
 }) ], {
  type: "application/json"
 }));
 void discardWarm();
 const current = call;
 if (!current) return;
 current.media?.getTracks().forEach(t => t.stop());
 if (current.id) navigator.sendBeacon(`/api/live/sessions/${current.id}/end`, new Blob([ JSON.stringify({
  token: current.token
 }) ], {
  type: "application/json"
 }));
});

document.addEventListener("visibilitychange", () => {
 if (document.hidden) {
  void discardWarm();
  if (call) void stop("Call ended when the app moved to the background");
 } else void prewarm();
});

window.khalfanLive = {
 open: open,
 enterChat: enterChat,
 leaveChat: leaveChat,
 setChatBusy: setChatBusy,
 prewarm: prewarm,
 discardWarm: discardWarm,
 get active() {
  return !!call;
 },
 stop: stop,
 _state: state,
 _waveform: waveform,
 _close: closeDialog
};

controls();

window.dispatchEvent(new CustomEvent("khalfan-live-loaded"));
