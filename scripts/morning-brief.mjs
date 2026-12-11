#!/usr/bin/env node
// A richer morning brief written by Claude. The server already posts a short brief at the time
// in Settings; to use this one instead, set DAILY_BRIEF=off in .env and run this script from a
// timer (systemd/assistant-brief.timer). It refreshes the brief data, reads the For You sources,
// asks Claude for a short summary and posts it in the chat with a push.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '@anthropic-ai/claude-agent-sdk';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.existsSync(path.join(root, '.env'))
  ? fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n').map(l => l.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2]])
  : []);
const base = `http://127.0.0.1:${env.PORT || 3000}`;
const headers = { 'Content-Type': 'application/json', ...(env.APP_TOKEN ? { Authorization: `Bearer ${env.APP_TOKEN}` } : {}) };
const call = async (p, body) => {
  const r = await fetch(base + p, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
  if (!r.ok) throw new Error(`${p} answered ${r.status}`);
  return r.json();
};

await call('/api/brief/refresh', {});
let brief = null;
for (let i = 0; i < 30; i++) {
  brief = await call('/api/brief').catch(() => null);
  if (brief && !brief.refreshing) break;
  await new Promise(r => setTimeout(r, 1000));
}
const you = await call('/api/you?fresh=1');
const pick = id => { const s = you.sources[id]; return s && s.state !== 'failed' ? s.data : 'not available'; };
const facts = {
  date: brief?.dateLabel, place: brief?.place,
  weather: brief?.weather ? { now: brief.weather.temp, desc: brief.weather.desc, high: brief.weather.hi, low: brief.weather.lo, rain: brief.weather.rain } : 'not available',
  calendarToday: (brief?.upNext || []).filter(e => e.date === brief.localDate),
  openTasks: (pick('tasks.actions') || []).filter?.(t => t.displayStatus === 'open').map(t => ({ title: t.title, due: t.dueDate })) ?? 'not available',
  reminders: pick('tasks.reminders'),
  headlines: (pick('news.headlines') || []).slice?.(0, 5).map(n => n.title) ?? 'not available',
};
const owner = env.OWNER_NAME || 'the owner';
const prompt = `Write a morning brief for ${owner} from these facts only. Start with the most important thing. `
  + 'Use at most 6 short bullet points. Do not invent anything; if a source is not available, say so in one line.\n\n' + JSON.stringify(facts);

let text = '';
for await (const msg of query({ prompt, options: { model: env.ASSISTANT_MODEL || 'claude-sonnet-5-5', maxTurns: 1, allowedTools: [], settingSources: [] } })) {
  if (msg.type === 'result' && msg.subtype === 'success') text = msg.result;
}
if (!text) { console.error('No brief text came back.'); process.exit(1); }
await call('/api/thread/message', { text: `**Good morning.**\n\n${text}` });
console.log('Brief sent.');
