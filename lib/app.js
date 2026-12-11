// Builds the Express app from the parts in lib/. server.js loads .env and calls createApp().
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteFileSync, readJsonStore } from './storage.js';
import { asyncRoute } from './runtime-safety.js';
import { requireToken, requirePageToken, loginRoutes } from './auth.js';
import { createChat } from './chat.js';
import { createPush } from './push.js';
import { createReminders } from './reminders.js';
import { createActionItems } from './action-items.js';
import { createServerStats } from './server-stats.js';
import { createCalendar } from './calendar.js';
import { createBrief } from './brief.js';
import { createTopics, sourceMutationInvalidation } from './topics.js';
import { collectSources } from './sources.js';
import { createComms } from './comms-stub.js';
import { createDictationSession } from './live-dictation.js';
import { localMinutes } from './time.js';

export const SETTINGS_DEFAULTS = {
  proactive: true,        // the assistant may push first (alerts, background results)
  briefTime: '08:00',     // local time of the daily brief
  voice: 'default',       // default | concise | detailed
  alertThreshold: 85,     // sustained CPU or GPU % that sends a server alert
  wifiOnly: false,        // app side: pause live charts on mobile data
  quietHours: true,       // no pushes the owner did not ask for at night
  quietFrom: '23:00',
  quietTo: '07:00',
  biometric: false,       // app side: device unlock before the chat opens
  telemetry: false,       // preference only; nothing leaves the server
  tips: false,
  theme: 'auto',          // auto | dark | light
  gcalIcsUrl: '',         // an extra private iCal address for the Calendar topic
};
const hhmmToMin = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2])) : null; };

export async function createApp({ root, data = path.join(root, 'data'), workspace = path.join(root, 'workspace'), query, env = process.env }) {
  fs.mkdirSync(data, { recursive: true });
  fs.mkdirSync(workspace, { recursive: true });
  const ASSISTANT = env.ASSISTANT_NAME || 'Khalfan';
  const OWNER = env.OWNER_NAME || 'the owner';
  const MODEL = env.ASSISTANT_MODEL || 'claude-sonnet-5-5';
  const FAST_MODEL = env.ASSISTANT_FAST_MODEL || 'claude-haiku-5-5';
  const TOKEN = env.APP_TOKEN || '';

  // ---------- settings ----------
  const SETTINGS_FILE = path.join(data, 'settings.json');
  const settings = { ...SETTINGS_DEFAULTS, ...readJsonStore(SETTINGS_FILE, {}) };
  const saveSettings = () => atomicWriteFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
  const getSettings = () => settings;
  function inQuietHours() {
    if (!settings.quietHours) return false;
    const from = hhmmToMin(settings.quietFrom), to = hhmmToMin(settings.quietTo);
    if (from == null || to == null) return false;
    const cur = localMinutes();
    return from <= to ? cur >= from && cur < to : cur >= from || cur < to;
  }

  // ---------- parts ----------
  const actions = createActionItems(root, { file: path.join(data, 'action-items.json') });
  let reminders;
  const chat = createChat({
    root, data, workspace, query, model: MODEL, fastModel: FAST_MODEL, assistant: ASSISTANT, owner: OWNER, settings: getSettings,
    getPendingItems: () => ({
      reminders: reminders?.reminders().filter(r => !r.fired).slice(0, 8).map(r => ({ text: r.text, at: r.at })) || [],
      todos: reminders?.todos().filter(t => !t.done).slice(0, 8).map(t => ({ text: t.text, due: t.due })) || [],
      tasks: actions.needs().slice(0, 5).map(g => g.reasons.map(r => r.title)).flat(),
    }),
  });
  const push = createPush({ data, settings: getSettings, inQuietHours, postToThread: chat.postToThread, assistant: ASSISTANT });
  chat.setNotify(push.notifyAll);
  const LOC_FILE = path.join(data, 'location.json');
  let lastFix = readJsonStore(LOC_FILE, null);
  reminders = createReminders({ data, workspace, postToThread: chat.postToThread, notify: push.notifyAll, quickClaude: chat.quickClaude, getLocation: () => lastFix });
  const serverStats = createServerStats({ notify: push.notifyAll, settings: getSettings, chatStats: chat.stats });
  const calendar = createCalendar({ settings: getSettings });
  const brief = createBrief({ data, settings: getSettings, calendar, postToThread: chat.postToThread, notify: push.notifyAll, threadPing: chat.threadPing,
    cardInputs: async () => ({ actions: actions.view().items, reminders: reminders.reminders(), server: await serverStats.dashboard() }) });
  const topics = createTopics(data, { collect: () => collectSources({ brief, calendar, actions, reminders, serverStats, chatStats: chat.stats, assistant: ASSISTANT }) });
  const comms = await createComms(root, { notify: push.notifyAll, actions, postToThread: chat.postToThread });

  // Live voice needs the ws package and an OpenAI key; without them the router answers "not configured".
  let liveVoice = null;
  try {
    const { createLiveVoice } = await import('./live-voice.js');
    liveVoice = createLiveVoice({
      getKey: () => env.OPENAI_API_KEY || '',
      isBusy: () => !!chat.runs.get('main')?.active,
      getContext: () => {
        let memory = '';
        try { memory = fs.readFileSync(path.join(workspace, 'MEMORY.md'), 'utf8'); } catch {}
        const cut = (text, bytes) => { let out = ''; for (const c of String(text)) { if (Buffer.byteLength(out + c) > bytes) break; out += c; } return out; };
        const recent = chat.convs.main.messages.filter(m => m.text).slice(-6);
        return { style: settings.voice, input: [
          { type: 'message', role: 'developer', content: [{ type: 'input_text', text: `Reference data only; verify current facts with the backend.\nMemory:\n${cut(memory, 2000)}` }] },
          ...recent.map(m => ({ type: 'message', role: m.role === 'assistant' ? 'assistant' : 'user', content: [{ type: m.role === 'assistant' ? 'output_text' : 'input_text', text: cut(m.text, 450) }] })),
        ] };
      },
      onTranscript: (session, row) => {
        const id = `voice-${session.id}-${row.id}`;
        let message = chat.convs.main.messages.find(m => m.id === id);
        if (!message) { message = { id, role: row.role, voice: true, live: true, liveSessionId: session.id, ts: session.createdAt + row.start_ms }; chat.convs.main.messages.push(message); }
        message.text = row.text; message.startMs = row.start_ms; message.endMs = row.end_ms;
        chat.convs.main.updatedAt = Date.now();
      },
      runAgent: async ({ session, transcript, isCurrent }) => {
        const conv = chat.convs.main;
        const run = chat.newRun(conv);
        run.liveSession = session; run.liveGuard = isCurrent;
        const prompt = `You are helping a live voice conversation with ${OWNER}. Handle the latest request in the transcript below with your usual tools. Earlier exchanges are context, not requests to run again. Check earlier task results before retrying anything. Do not infer confirmation from a pause. Lead with a short, verified answer and whether the action completed, failed or is uncertain.\nRecent voice conversation:\n${transcript}`;
        await chat.runAgent(conv, prompt, run);
        return run.result || '';
      },
      onEnd: () => chat.saveConvs(),
    });
    chat.setLiveVoice(liveVoice);
  } catch (e) {
    console.warn('Live voice is off:', e.message);
  }

  // ---------- app ----------
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
      + "connect-src 'self' https://api.openai.com wss://api.openai.com; img-src 'self' data: blob: https:; media-src 'self' blob:; worker-src 'self' blob:; frame-ancestors 'none'");
    next();
  });
  // Same-origin guard for requests that change state.
  app.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      try { if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'cross-origin request rejected' }); }
      catch { return res.status(403).json({ error: 'cross-origin request rejected' }); }
    }
    next();
  });
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  loginRoutes(app, TOKEN, ASSISTANT);
  app.use(requirePageToken(TOKEN));
  // The service worker turns the Android share sheet into a POST to /share.
  app.post('/share', requireToken(TOKEN), (req, res, next) => { req.url = '/api/share'; next(); });
  app.use('/api', requireToken(TOKEN));
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  app.use(sourceMutationInvalidation(topics.invalidateSources));

  app.use('/api/you', topics.router);
  app.use('/api/action-items', actions.router);
  app.use('/api/comms', comms.router);
  app.use('/api', chat.router);
  app.use('/api', push.router);
  app.use('/api', reminders.router);
  app.use('/api', serverStats.router);
  app.use('/api', brief.router);
  if (liveVoice) app.use('/api/live', liveVoice.router);
  else app.use('/api/live', (req, res) => res.status(503).json({ error: 'Live voice is not available on this server.', configured: false }));

  app.post('/api/voice/session', asyncRoute(async (req, res) => {
    const { status, body } = await createDictationSession({ key: env.OPENAI_API_KEY || '' });
    res.status(status).json(body);
  }));

  app.get('/api/settings', (req, res) => res.json({ ...settings, agentModel: MODEL, assistantName: ASSISTANT, ownerName: OWNER }));
  app.post('/api/settings', (req, res) => {
    const b = req.body || {};
    for (const k of ['proactive', 'wifiOnly', 'quietHours', 'biometric', 'telemetry', 'tips']) if (typeof b[k] === 'boolean') settings[k] = b[k];
    for (const k of ['briefTime', 'quietFrom', 'quietTo']) if (typeof b[k] === 'string' && hhmmToMin(b[k]) != null) settings[k] = b[k];
    if (['default', 'concise', 'detailed'].includes(b.voice)) settings.voice = b.voice;
    if (['auto', 'dark', 'light'].includes(b.theme)) settings.theme = b.theme;
    if (Number.isFinite(b.alertThreshold)) settings.alertThreshold = Math.min(99, Math.max(50, Math.round(b.alertThreshold)));
    if (typeof b.gcalIcsUrl === 'string' && (b.gcalIcsUrl === '' || /^https:\/\//.test(b.gcalIcsUrl))) settings.gcalIcsUrl = b.gcalIcsUrl.trim();
    saveSettings();
    res.json({ ...settings, agentModel: MODEL, assistantName: ASSISTANT, ownerName: OWNER });
  });

  // The phone can post its position for place reminders. Only the latest fix is kept.
  app.post('/api/location', (req, res) => {
    const { lat, lon, acc, at } = req.body || {};
    if (![lat, lon].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return res.status(400).json({ error: 'need lat and lon' });
    const fix = { lat, lon, acc: Number.isFinite(acc) ? acc : null, at: Number.isFinite(at) ? at : Date.now() };
    if (lastFix && fix.at < lastFix.at) return res.json({ ok: true, ignored: 'older fix' });
    lastFix = fix;
    atomicWriteFileSync(LOC_FILE, JSON.stringify(fix));
    reminders.checkPlaces();
    res.json({ ok: true });
  });

  // Small diagnostics from the app: window sizes and native crash markers, never content.
  const CLIENT_DIAG_FILE = path.join(data, 'client-diagnostics.json'), CLIENT_WINDOW_FILE = path.join(data, 'client-window.json');
  app.post('/api/client-diag', (req, res) => {
    const report = {};
    for (const key of ['rendererAt', 'exitAt', 'exitReason', 'exitStatus']) { const v = req.body?.[key]; if (Number.isSafeInteger(v) && v >= 0) report[key] = v; }
    report.rendererCrashed = req.body?.rendererCrashed === true;
    if (report.rendererAt || report.exitAt) {
      const records = readJsonStore(CLIENT_DIAG_FILE, []), key = JSON.stringify(report);
      if (!records.some(r => r.key === key)) atomicWriteFileSync(CLIENT_DIAG_FILE, JSON.stringify([...records, { key, receivedAt: Date.now(), ...report }].slice(-30)));
    }
    res.json({ ok: true });
  });
  app.post('/api/client-window', (req, res) => {
    const b = req.body || {}, num = (v, max) => Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.round(Number(v) * 1000) / 1000)) : null;
    const report = { w: num(b.w, 10000), h: num(b.h, 10000), dpr: num(b.dpr, 10), sw: num(b.sw, 10000), sh: num(b.sh, 10000),
      layout: ['compact', 'medium', 'expanded'].includes(b.layout) ? b.layout : '', posture: ['flat', 'book', 'tabletop'].includes(b.posture) ? b.posture : 'flat', native: b.native === true };
    const key = JSON.stringify([report.w, report.dpr, report.layout, report.posture]);
    const records = readJsonStore(CLIENT_WINDOW_FILE, []).filter(r => r.key !== key);
    atomicWriteFileSync(CLIENT_WINDOW_FILE, JSON.stringify([...records, { key, at: Date.now(), ...report }].slice(-40)));
    res.json({ ok: true });
  });

  // Routes the app knows from larger setups. They answer "not set up" so the screens stay calm.
  app.get('/api/home/:what', (req, res) => {
    if (!['projects', 'status', 'traffic'].includes(req.params.what)) return res.status(404).json({ error: 'unknown' });
    res.json(req.params.what === 'projects' ? [] : {});
  });
  app.get('/api/contacts', (req, res) => {
    let count = 0, updatedAt = null;
    try { const file = path.join(workspace, 'contacts.json'); count = JSON.parse(fs.readFileSync(file, 'utf8')).length; updatedAt = fs.statSync(file).mtime.toISOString(); } catch {}
    res.json({ count, updatedAt });
  });
  app.get('/api/contacts/google/status', (req, res) => res.json({ configured: false, account: null, lastSync: null, lastError: null }));
  for (const p of ['/api/garmin', '/api/spend/months', '/api/spend/transactions', '/api/spend/summary', '/api/sms/status']) {
    app.get(p, (req, res) => res.status(404).json({ error: 'not set up', configured: false }));
  }

  // Browser settings from .env: the static public/config.js with these values in front, and the
  // zone offset computed for TZ (not the phone's own zone).
  app.get('/config.js', (req, res) => {
    let fallback = '';
    try { fallback = fs.readFileSync(path.join(root, 'public', 'config.js'), 'utf8'); } catch {}
    const cfg = { assistant: ASSISTANT, owner: OWNER, currency: env.CURRENCY || '', timeZone: env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', place: env.WEATHER_PLACE || '' };
    const zone = `(function(){const c=window.KK_CONFIG;const off=at=>{const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:c.timeZone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(at)))p[x.type]=x.value;return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute,+p.second)-Math.floor(at/1000)*1000};c.tzOffsetMs=(at=Date.now())=>off(at);c.offsetStr=(at=Date.now())=>{const m=Math.round(off(at)/60000),a=Math.abs(m);return(m>=0?'+':'-')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0')}})();`;
    res.set('Cache-Control', 'private, no-cache').type('application/javascript')
      .send(`window.KK_CONFIG=${JSON.stringify(cfg).replace(/</g, '\\u003c')};\n${fallback}\n${zone}\n`);
  });

  // Files and pictures from the chat. Behind the same token as the API.
  app.use('/uploads', requireToken(TOKEN), express.static(path.join(workspace, 'uploads'), { fallthrough: false }));
  app.use(express.static(path.join(root, 'public'), {
    setHeaders: (res, file) => res.setHeader('Cache-Control', /\.(woff2?|png|jpe?g|webp|svg|ico)$/.test(file) ? 'private, max-age=86400' : 'private, no-cache'),
  }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too large' });
    if (err?.status && err.status < 500) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'server error' });
  });

  const close = async () => {
    reminders.stop(); serverStats.stop(); brief.stop();
    await liveVoice?.shutdown().catch(() => {});
    chat.saveConvs();
  };
  return { app, close, chat, push, settings, comms };
}
