// Reminders (time or place), to-dos (done when ticked) and scheduled background tasks (a shell
// command the agent sets to run later). Reminders fire into the chat with a push.
import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { exec } from 'node:child_process';
import { atomicWriteFileSync, readJsonStore } from './storage.js';
import { asyncRoute } from './runtime-safety.js';
import { timeZone, tzOffsetMs } from './time.js';

const haversine = (lat1, lon1, lat2, lon2) => {
  const R = 6371000, r = x => x * Math.PI / 180, dLat = r(lat2 - lat1), dLon = r(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

// Named places for location reminders, from PLACES in .env as JSON:
// {"home":{"label":"Home","lat":0,"lon":0,"radius":250}}
export function knownPlaces(env = process.env) {
  try { const p = JSON.parse(env.PLACES || '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; }
}

export function createReminders({ data, workspace, postToThread, notify, quickClaude, getLocation = () => null }) {
  const router = express.Router();
  const REM_FILE = path.join(data, 'reminders.json'), TODOS_FILE = path.join(data, 'todos.json'), TASKS_FILE = path.join(data, 'tasks.json');
  let rems = readJsonStore(REM_FILE, []), todos = readJsonStore(TODOS_FILE, []), tasks = readJsonStore(TASKS_FILE, []);
  const saveRems = () => atomicWriteFileSync(REM_FILE, JSON.stringify(rems, null, 2));
  const saveTodos = () => atomicWriteFileSync(TODOS_FILE, JSON.stringify(todos, null, 2));
  const saveTasks = () => atomicWriteFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2));
  for (const t of tasks) if (t.status === 'running') { t.status = 'failed'; t.result = 'server restarted mid-task'; }

  // ---------- reminders ----------
  const remKey = r => r.at || '~' + String(r.firedAt || r.created || 0).padStart(15, '0');
  function createReminder({ text, at, place, lat, lon, radius, trigger }) {
    if (!text || !String(text).trim()) throw new Error('text required');
    const r = { id: crypto.randomUUID(), text: String(text).trim(), fired: false, created: Date.now() };
    if (place != null || Number.isFinite(lat)) {
      const places = knownPlaces();
      const known = typeof place === 'string' && places[place.toLowerCase().trim()];
      let L = null;
      if (known) L = { lat: known.lat, lon: known.lon, radius: known.radius || 250, label: known.label || place };
      else if (Number.isFinite(lat) && Number.isFinite(lon)) L = { lat, lon, radius: Number.isFinite(radius) ? radius : 250, label: String(place || 'location').slice(0, 60) };
      if (!L) throw new Error(`unknown place "${place}"; use one of ${Object.keys(places).join(' / ') || '(no PLACES set)'} or give lat and lon`);
      Object.assign(r, { at: null, loc: L, trigger: trigger === 'leave' ? 'leave' : 'arrive', wasInside: null });
    } else {
      const ts = Date.parse(at);
      if (!at || Number.isNaN(ts)) throw new Error('need "at" (ISO date and time with offset) or a "place"');
      if (ts < Date.now() - 60000) throw new Error('"at" is in the past');
      r.at = new Date(ts).toISOString();
    }
    rems.push(r);
    saveRems();
    return r;
  }
  function fire(r, text) {
    r.fired = true; r.firedAt = Date.now();
    saveRems();
    const message = postToThread(text);
    notify('Reminder', r.text, { kind: 'reminder', reminderId: r.id, messageId: message.id }).catch(e => console.warn('reminder push failed:', e.message));
  }
  function tick() {
    for (const r of rems) if (!r.fired && r.at && Date.parse(r.at) <= Date.now()) fire(r, `Reminder: ${r.text}`);
    for (const t of tasks) if (t.status === 'scheduled' && Date.parse(t.at) <= Date.now()) runTask(t);
  }
  const timer = setInterval(tick, 20000); timer.unref?.();
  // Location reminders fire on a geofence change, not when created inside the fence.
  function checkPlaces() {
    const fix = getLocation();
    if (!fix || Date.now() - fix.at > 10 * 60000) return;
    let changed = false;
    for (const r of rems) {
      if (r.fired || !r.loc) continue;
      const distance = haversine(fix.lat, fix.lon, r.loc.lat, r.loc.lon), radius = r.loc.radius || 250;
      if (Math.abs(distance - radius) <= (fix.acc || 0)) continue;
      const inside = distance <= radius;
      if (r.wasInside == null) { r.wasInside = inside; changed = true; continue; }
      if (inside === r.wasInside) continue;
      r.wasInside = inside; changed = true;
      if ((r.trigger === 'leave') === !inside) fire(r, `Reminder (${inside ? 'arrived at' : 'left'} ${r.loc.label}): ${r.text}`);
    }
    if (changed) saveRems();
  }

  router.get('/reminders', (req, res) => {
    const pending = rems.filter(r => !r.fired).sort((a, b) => (remKey(a) < remKey(b) ? -1 : 1));
    if (req.query.all) return res.json({ pending, fired: rems.filter(r => r.fired).sort((a, b) => (remKey(a) < remKey(b) ? 1 : -1)).slice(0, 20) });
    res.json(pending);
  });
  router.post('/reminders', (req, res) => {
    try { res.json(createReminder(req.body || {})); } catch (e) { res.status(400).json({ error: String(e.message || e) }); }
  });
  // A spoken reminder: the model turns the transcript into { text, at } or { text, place, trigger }.
  router.post('/reminders/dictate', asyncRoute(async (req, res) => {
    const transcript = String(req.body?.transcript || '').trim();
    if (!transcript) return res.status(400).json({ error: 'transcript required' });
    const now = new Date();
    const offsetMin = tzOffsetMs(now.getTime()) / 60000;
    const sign = offsetMin >= 0 ? '+' : '-', abs = Math.abs(Math.round(offsetMin));
    const offset = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
    const places = Object.keys(knownPlaces());
    const system = `You turn one dictated phrase into a reminder. Reply with ONLY a JSON object.
Current local time: ${now.toLocaleString('en-GB', { timeZone: timeZone(), hour12: false, dateStyle: 'full', timeStyle: 'short' })} (UTC${offset}).
Fields: "text" (the reminder, imperative, in the language of the dictation, without the time or place).
Time based: "at", an ISO 8601 date and time with the ${offset} offset. With no time and no place, use one hour from now.
${places.length ? `Place based: "place", one of ${places.map(p => `"${p}"`).join(', ')}, plus "trigger": "arrive" or "leave". Use either "at" or "place", never both.` : 'Always use "at".'}`;
    let parsed;
    try { parsed = JSON.parse((await quickClaude(system, transcript)).match(/\{[\s\S]*\}/)?.[0] || '{}'); }
    catch (e) { return res.status(502).json({ error: 'could not parse the dictation: ' + String(e.message || e) }); }
    if (parsed.at && !parsed.place) {
      const ts = Date.parse(parsed.at);
      if (!Number.isNaN(ts) && ts < Date.now() && ts > Date.now() - 10 * 60000) parsed.at = new Date(Date.now() + 60000).toISOString();
    }
    try {
      const r = createReminder(parsed);
      const when = r.loc ? (r.trigger === 'leave' ? 'when you leave ' : 'when you arrive at ') + r.loc.label
        : new Date(r.at).toLocaleString('en-GB', { timeZone: timeZone(), weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      res.json({ reminder: r, transcript, say: `Reminder set, ${when}: ${r.text}` });
    } catch (e) { res.status(400).json({ error: String(e.message || e), transcript }); }
  }));
  router.delete('/reminders/:id', (req, res) => {
    const before = rems.length;
    rems = rems.filter(r => r.id !== req.params.id);
    saveRems();
    res.json({ ok: true, removed: before - rems.length });
  });

  // ---------- to-dos ----------
  router.get('/todos', (req, res) => {
    let list = todos;
    if (req.query.done) list = list.filter(t => t.done);
    if (req.query.open) list = list.filter(t => !t.done);
    res.json(list);
  });
  router.post('/todos', (req, res) => {
    const { text, due } = req.body || {};
    if (!text || !String(text).trim()) return res.status(400).json({ error: 'text required' });
    let dueIso = null;
    if (due != null && due !== '') {
      const ts = Date.parse(due);
      if (Number.isNaN(ts)) return res.status(400).json({ error: 'due must be an ISO datetime' });
      dueIso = new Date(ts).toISOString();
    }
    const t = { id: crypto.randomUUID(), text: String(text).trim(), due: dueIso, done: false, doneAt: null, created: Date.now() };
    todos.push(t);
    saveTodos();
    res.json(t);
  });
  router.patch('/todos/:id', (req, res) => {
    const t = todos.find(x => x.id === req.params.id);
    if (!t) return res.status(404).json({ error: 'todo not found' });
    const { text, due, done } = req.body || {};
    if (text != null) { if (!String(text).trim()) return res.status(400).json({ error: 'text cannot be empty' }); t.text = String(text).trim(); }
    if (due !== undefined) {
      if (due === null || due === '') t.due = null;
      else { const ts = Date.parse(due); if (Number.isNaN(ts)) return res.status(400).json({ error: 'due must be an ISO datetime' }); t.due = new Date(ts).toISOString(); }
    }
    if (done !== undefined) { t.done = !!done; t.doneAt = t.done ? Date.now() : null; }
    saveTodos();
    res.json(t);
  });
  router.delete('/todos/:id', (req, res) => {
    const before = todos.length;
    todos = todos.filter(t => t.id !== req.params.id);
    saveTodos();
    res.json({ ok: true, removed: before - todos.length });
  });

  // ---------- scheduled background tasks ----------
  function runTask(t) {
    t.status = 'running'; t.startedAt = Date.now();
    saveTasks();
    exec(t.command, { timeout: 15 * 60000, maxBuffer: 10 * 1024 * 1024, cwd: workspace }, (err, stdout, stderr) => {
      try {
        t.finishedAt = Date.now();
        const out = (stdout || '').trim();
        if (err) {
          t.status = 'failed';
          t.result = (out + '\n' + (stderr || '') + '\n' + err.message).trim().slice(-1200);
          const m = postToThread(`**${t.title}** failed:\n\n${t.result.slice(0, 500)}`);
          void notify('Task failed: ' + t.title, t.result.slice(0, 400), { kind: 'task', taskId: t.id, messageId: m.id }).catch(() => {});
        } else {
          t.status = 'done';
          t.result = out.slice(-1500) || '(no output)';
          const m = postToThread(`**${t.title}**\n\n${t.result}`);
          void notify(t.title, t.result.slice(0, 400), { kind: 'task', taskId: t.id, messageId: m.id }).catch(() => {});
        }
        saveTasks();
      } catch (error) { console.error('Task result could not be saved:', error?.message); }
    });
  }
  router.get('/tasks', (req, res) => res.json(tasks));
  router.post('/tasks', (req, res) => {
    const { title, command, at } = req.body || {};
    if (!title || !command) return res.status(400).json({ error: 'need title and command' });
    let ts = Date.now();
    if (at) { ts = Date.parse(at); if (Number.isNaN(ts)) return res.status(400).json({ error: 'invalid ISO "at" datetime' }); }
    const t = { id: crypto.randomUUID(), title, command, at: new Date(ts).toISOString(), status: 'scheduled', created: Date.now() };
    tasks.push(t);
    saveTasks();
    if (ts <= Date.now()) runTask(t);
    res.json(t);
  });
  router.delete('/tasks/:id', (req, res) => {
    const t = tasks.find(x => x.id === req.params.id);
    if (t && t.status === 'scheduled') { tasks = tasks.filter(x => x.id !== req.params.id); saveTasks(); return res.json({ ok: true, removed: 1 }); }
    res.json({ ok: true, removed: 0 });
  });

  return { router, reminders: () => rems, todos: () => todos, tasks: () => tasks, checkPlaces, createReminder, stop: () => clearInterval(timer) };
}
