#!/usr/bin/env node
// Morning brief: reads the For You topics and the open tasks, asks Claude for a
// short brief, puts it in the chat and sends one push. Run it from a timer
// (systemd/assistant-brief.timer) at the time in Settings.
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
const get = async p => (await fetch(base + p, { headers })).json();

const topics = await get('/api/topics');
const details = await Promise.all(topics.filter(t => !t.error).map(t => get(`/api/topics/${t.id}`)));
const tasks = (await get('/api/tasks')).filter(t => !t.done);

const facts = JSON.stringify({ date: new Date().toDateString(), topics: details.map(d => ({ title: d.title, summary: d.summary, cards: d.cards })), openTasks: tasks.map(t => ({ title: t.title, due: t.due })) });
const prompt = `Write a morning brief for ${env.OWNER_NAME || 'the owner'} from these facts only. `
  + 'Start with the most important thing. Use at most 6 short bullet points. Do not invent anything; '
  + 'if a source is missing, say so in one line.\n\n' + facts;

let text = '';
for await (const msg of query({ prompt, options: { model: env.ASSISTANT_MODEL || 'claude-sonnet-5-5', maxTurns: 1, allowedTools: [] } })) {
  if (msg.type === 'result' && msg.subtype === 'success') text = msg.result;
}
if (!text) { console.error('No brief text came back.'); process.exit(1); }

await fetch(base + '/api/notify', { method: 'POST', headers,
  body: JSON.stringify({ title: 'Morning brief', body: text.split('\n').find(l => l.trim()) || text, toChat: true, url: '/' }) });
console.log('Brief sent.');
