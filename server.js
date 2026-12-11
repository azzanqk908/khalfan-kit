// Khalfan Kit server: one Express app that serves the chat, the For You topics,
// the task list, settings and push notifications. The chat turn runs on the
// Claude Agent SDK with workspace/ as the agent's home folder.
import express from 'express';
import multer from 'multer';
import webpush from 'web-push';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { query } from '@anthropic-ai/claude-agent-sdk';
import { sessionQuery } from './lib/agent-session.js';
import { atomicWriteFileSync, readJsonStore } from './lib/storage.js';
import { asyncRoute, writeEvent, messagePage } from './lib/runtime-safety.js';
import { createTopics } from './lib/topics.js';
import { createTasks } from './lib/tasks.js';
import { requireToken } from './lib/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env loader (no dotenv dependency).
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ASSISTANT = process.env.ASSISTANT_NAME || 'Khalfan';
const OWNER = process.env.OWNER_NAME || 'the owner';
const MODEL = process.env.ASSISTANT_MODEL || 'claude-sonnet-5-5';
const WORKSPACE = path.join(__dirname, 'workspace');
const UPLOADS = path.join(WORKSPACE, 'uploads');
const DATA = path.join(__dirname, 'data');
const CONV_FILE = path.join(DATA, 'conversation.json');
const SETTINGS_FILE = path.join(DATA, 'settings.json');
const PUSH_FILE = path.join(DATA, 'push-subscriptions.json');
for (const dir of [UPLOADS, DATA]) fs.mkdirSync(dir, { recursive: true });

// ---------- settings ----------
const SETTINGS_DEFAULTS = {
  quietHours: true,
  quietFrom: '23:00',
  quietTo: '07:00',
  theme: 'auto',
};
let settings = { ...SETTINGS_DEFAULTS, ...readJsonStore(SETTINGS_FILE, {}) };
const saveSettings = () => atomicWriteFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));

const hhmm = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
function inQuietHours(now = new Date()) {
  if (!settings.quietHours) return false;
  const from = hhmm(settings.quietFrom), to = hhmm(settings.quietTo);
  if (from == null || to == null) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  return from <= to ? cur >= from && cur < to : cur >= from || cur < to;
}

// ---------- conversation (one thread, like a messaging app) ----------
let conv = readJsonStore(CONV_FILE, { messages: [], sdkSessionId: null, ctxTokens: 0 });
const saveConv = () => atomicWriteFileSync(CONV_FILE, JSON.stringify(conv, null, 2));
const newId = () => crypto.randomUUID();

// ---------- push notifications (Web Push, VAPID) ----------
const pushReady = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
  process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
let subscriptions = readJsonStore(PUSH_FILE, []);
const saveSubs = () => atomicWriteFileSync(PUSH_FILE, JSON.stringify(subscriptions, null, 2));

async function notify({ title, body, url = '/', urgent = false }) {
  if (!pushReady || (!urgent && inQuietHours())) return { sent: 0, skipped: true };
  const payload = JSON.stringify({ title: title || ASSISTANT, body: String(body || '').slice(0, 300), url });
  let sent = 0;
  const keep = [];
  for (const sub of subscriptions) {
    try { await webpush.sendNotification(sub, payload); sent++; keep.push(sub); }
    catch (e) { if (e.statusCode !== 404 && e.statusCode !== 410) keep.push(sub); }
  }
  if (keep.length !== subscriptions.length) { subscriptions = keep; saveSubs(); }
  return { sent };
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, file) => res.setHeader('Cache-Control',
    /\.(woff2?|png|jpe?g|webp|svg)$/.test(file) ? 'private, max-age=86400' : 'private, no-cache'),
}));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', requireToken(process.env.APP_TOKEN));

app.get('/api/config', (req, res) => res.json({
  assistant: ASSISTANT, owner: OWNER, vapidPublicKey: process.env.VAPID_PUBLIC_KEY || null,
}));

app.get('/api/settings', (req, res) => res.json(settings));
app.put('/api/settings', (req, res) => {
  for (const key of Object.keys(SETTINGS_DEFAULTS)) if (key in (req.body || {})) settings[key] = req.body[key];
  saveSettings();
  res.json(settings);
});

app.post('/api/push/subscribe', (req, res) => {
  const sub = req.body;
  if (!sub?.endpoint) return res.status(400).json({ error: 'endpoint missing' });
  subscriptions = subscriptions.filter(s => s.endpoint !== sub.endpoint).concat(sub);
  saveSubs();
  res.json({ ok: true });
});

// Other programs on the same machine push through this route:
// curl -X POST -H 'Content-Type: application/json' -H "Authorization: Bearer $APP_TOKEN" \
//   -d '{"title":"Backup","body":"Nightly backup failed"}' http://127.0.0.1:3000/api/notify
app.post('/api/notify', asyncRoute(async (req, res) => {
  const { title, body, url, urgent, toChat } = req.body || {};
  if (toChat && body) {
    conv.messages.push({ id: newId(), role: 'assistant', text: String(body), at: Date.now(), source: 'notify' });
    saveConv();
  }
  res.json(await notify({ title, body, url, urgent }));
}));

// ---------- tasks ----------
const tasks = createTasks(path.join(DATA, 'tasks.json'));
app.get('/api/tasks', (req, res) => res.json(tasks.list()));
app.post('/api/tasks', (req, res) => res.json(tasks.add(req.body || {})));
app.patch('/api/tasks/:id', (req, res) => {
  const out = tasks.update(req.params.id, req.body || {});
  out ? res.json(out) : res.status(404).json({ error: 'not found' });
});
app.delete('/api/tasks/:id', (req, res) => res.json({ ok: tasks.remove(req.params.id) }));

// ---------- For You topics ----------
const topics = createTopics({ root: __dirname, data: DATA, tasks });
app.get('/api/topics', asyncRoute(async (req, res) => res.json(await topics.list())));
app.get('/api/topics/:id', asyncRoute(async (req, res) => {
  const out = await topics.get(req.params.id);
  out ? res.json(out) : res.status(404).json({ error: 'unknown topic' });
}));

// ---------- uploads (photos and files for the chat) ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^\w.-]+/g, '_').slice(-80)}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  res.json({ name: req.file.originalname, path: path.relative(WORKSPACE, req.file.path) });
});

// ---------- chat ----------
app.get('/api/messages', (req, res) => res.json(messagePage(conv.messages, req.query)));

const runs = new Map(); // run id -> { events, listeners, done, abort }
function pushEvent(run, name, data) {
  const ev = { name, data };
  run.events.push(ev);
  for (const res of run.listeners) writeEvent(res, `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

function buildPrompt(text, attachments) {
  let memory = '';
  try { memory = fs.readFileSync(path.join(WORKSPACE, 'MEMORY.md'), 'utf8'); } catch {}
  const now = new Date().toLocaleString('en-GB', { timeZone: process.env.TZ || undefined, dateStyle: 'full', timeStyle: 'short' });
  const files = (attachments || []).map(a => `- ${a.path} (${a.name})`).join('\n');
  return [
    `[Context: it is ${now}. You are ${ASSISTANT}. You talk to ${OWNER}.]`,
    memory ? `[Your memory file workspace/MEMORY.md:\n${memory.slice(0, 8000)}\n]` : '',
    files ? `[Files the owner attached, inside your workspace:\n${files}\n]` : '',
    text,
  ].filter(Boolean).join('\n\n');
}

async function runAgent(run, prompt) {
  let finalText = '';
  let completed = false;
  const deadline = setTimeout(() => run.abort.abort(), 10 * 60000);
  try {
    // Start a fresh backend session when the context grows large.
    if (conv.sdkSessionId && (conv.ctxTokens || 0) > Number(process.env.CONTEXT_BUDGET || 80000)) {
      conv.sdkSessionId = null;
      conv.ctxTokens = 0;
    }
    let candidate = null;
    const q = sessionQuery(query, {
      prompt,
      options: {
        cwd: WORKSPACE,
        model: MODEL,
        maxTurns: 40,
        resume: conv.sdkSessionId || undefined,
        // 'auto' lets the agent run tools without a person to approve each one.
        // Set PERMISSION_MODE=acceptEdits or default in .env for a stricter agent.
        permissionMode: process.env.PERMISSION_MODE || 'auto',
        permissionPrompts: 'none',
        settingSources: ['project'],
        includePartialMessages: true,
        abortController: run.abort,
        env: { ...process.env },
      },
    }, () => { conv.sdkSessionId = null; conv.ctxTokens = 0; candidate = null; });

    for await (const msg of q) {
      if (msg.type === 'system' && msg.subtype === 'init') candidate = msg.session_id;
      else if (msg.type === 'assistant' && msg.message?.usage) {
        const u = msg.message.usage;
        conv.ctxTokens = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      } else if (msg.type === 'stream_event') {
        const ev = msg.event;
        if (ev.type === 'content_block_start' && ev.content_block?.type === 'tool_use') {
          pushEvent(run, 'tool', { name: ev.content_block.name });
        } else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
          pushEvent(run, 'draft', { text: ev.delta.text });
        }
      } else if (msg.type === 'result') {
        if (msg.subtype === 'success' && typeof msg.result === 'string') {
          finalText = msg.result;
          completed = true;
          conv.sdkSessionId = msg.session_id || candidate;
        } else {
          pushEvent(run, 'error', { message: `Agent ended: ${msg.subtype}` });
        }
      }
    }
  } catch (e) {
    if (!run.abort.signal.aborted) pushEvent(run, 'error', { message: String(e.message || e) });
  } finally {
    clearTimeout(deadline);
    if (!completed && run.abort.signal.aborted) finalText = finalText || '(Stopped.)';
    if (finalText) {
      const reply = { id: newId(), role: 'assistant', text: finalText, at: Date.now() };
      conv.messages.push(reply);
      pushEvent(run, 'message', reply);
    }
    saveConv();
    run.done = true;
    pushEvent(run, 'done', {});
    for (const res of run.listeners) res.end();
    run.listeners.clear();
    setTimeout(() => runs.delete(run.id), 5 * 60000).unref();
  }
}

app.post('/api/chat', (req, res) => {
  const text = String(req.body?.text || '').trim();
  const attachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
  if (!text && !attachments.length) return res.status(400).json({ error: 'empty message' });
  if ([...runs.values()].some(r => !r.done)) return res.status(409).json({ error: 'busy' });
  const userMsg = { id: newId(), role: 'user', text, attachments, at: Date.now() };
  conv.messages.push(userMsg);
  saveConv();
  const run = { id: newId(), events: [], listeners: new Set(), done: false, abort: new AbortController() };
  runs.set(run.id, run);
  runAgent(run, buildPrompt(text, attachments));
  res.json({ runId: run.id, message: userMsg });
});

// Server-sent events for one run. A reconnect replays every event so far.
app.get('/api/chat/:runId/events', (req, res) => {
  const run = runs.get(req.params.runId);
  if (!run) return res.status(404).end();
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  for (const ev of run.events) writeEvent(res, `event: ${ev.name}\ndata: ${JSON.stringify(ev.data)}\n\n`);
  if (run.done) return res.end();
  run.listeners.add(res);
  req.on('close', () => run.listeners.delete(res));
});

app.post('/api/chat/:runId/stop', (req, res) => {
  runs.get(req.params.runId)?.abort.abort();
  res.json({ ok: true });
});

app.post('/api/chat/reset', (req, res) => {
  conv.sdkSessionId = null;
  conv.ctxTokens = 0;
  saveConv();
  res.json({ ok: true });
});

app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'server error' });
});

app.listen(PORT, HOST, () => console.log(`${ASSISTANT} listening on http://${HOST}:${PORT}`));
