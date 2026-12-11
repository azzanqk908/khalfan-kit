// Boots the whole app on a random port with a fake Agent SDK and checks the main routes.
// All data here is made up and lives in a temporary folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../lib/app.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// A fake query(): one Bash tool call, a note before it, then the final answer.
function fakeQuery({ prompt }) {
  return (async function* () {
    yield { type: 'system', subtype: 'init', session_id: 'session-1' };
    const ev = event => ({ type: 'stream_event', event });
    yield ev({ type: 'message_start' });
    yield ev({ type: 'content_block_start', index: 0, content_block: { type: 'text' } });
    yield ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Let me check the list.' } });
    yield ev({ type: 'content_block_start', index: 1, content_block: { type: 'tool_use', name: 'Bash', id: 't1' } });
    yield ev({ type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: JSON.stringify({ command: 'ls notes', description: 'Looking at notes' }) } });
    yield ev({ type: 'content_block_stop', index: 1 });
    yield { type: 'result', subtype: 'success', result: `Done: ${String(prompt).includes('hello') ? 'hello back' : 'ok'}`, session_id: 'session-1' };
  })();
}

async function boot(env = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-app-'));
  const saved = { ...process.env };
  Object.assign(process.env, { APP_TOKEN: 'test-token-123', ASSISTANT_NAME: 'Testbot', OWNER_NAME: 'Sam', WEATHER_LAT: '', WEATHER_LON: '', CALENDAR_ICS_URLS: '', NEWS_FEEDS: '', REPLY_CHIPS: 'off', ...env });
  const made = await createApp({ root, data: path.join(tmp, 'data'), workspace: path.join(tmp, 'workspace'), query: fakeQuery, env: process.env });
  const server = await new Promise(resolve => { const s = made.app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const auth = { Authorization: 'Bearer test-token-123' };
  const api = async (p, opts = {}) => {
    const r = await fetch(base + p, { ...opts, headers: { ...auth, ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...opts.headers } });
    return { status: r.status, body: r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text() };
  };
  const stop = async () => { server.closeAllConnections?.(); server.close(); await made.close(); process.env = saved; };
  return { base, api, stop };
}

test('main routes answer with valid JSON', async () => {
  const { api, stop } = await boot();
  try {
    for (const p of ['/api/settings', '/api/conversations', '/api/conversations/main', '/api/action-items', '/api/action-items/needs',
      '/api/reminders', '/api/todos', '/api/tasks', '/api/push/key', '/api/dashboard', '/api/dashboard/rt?watch=0', '/api/you',
      '/api/comms/accounts', '/api/comms/threads?account=whatsapp', '/api/comms/flags', '/api/share/pending', '/api/chat/run/main',
      '/api/notification-target?conversationId=main', '/api/home/status', '/api/contacts']) {
      const r = await api(p);
      assert.equal(r.status, 200, p);
      assert.equal(typeof r.body, 'object', p);
    }
    const you = (await api('/api/you')).body;
    assert.deepEqual(you.topics.map(t => t.id), ['tasks', 'calendar', 'weather', 'news', 'servers']);
    for (const t of you.topics) for (const s of t.sections) assert.ok(you.sources[s.source], s.source);
    assert.equal(you.sources['weather.current'].state, 'failed');
    assert.deepEqual((await api('/api/comms/threads?account=gmail')).body.threads, []);
    assert.equal((await api('/api/voice/session', { method: 'POST' })).status, 503);
    const cfg = (await api('/config.js')).body;
    const sandbox = { window: {}, Intl, Date, Math, String, Object };
    new Function(...Object.keys(sandbox), cfg)(...Object.values(sandbox));
    assert.equal(sandbox.window.KK_CONFIG.assistant, 'Testbot');
    assert.match(sandbox.window.KK_CONFIG.offsetStr(Date.parse('2026-07-01T12:00:00Z')), /^[+-]\d\d:\d\d$/);
  } finally { await stop(); }
});

test('the token guards the API and the page', async () => {
  const { base, stop } = await boot();
  try {
    assert.equal((await fetch(base + '/api/settings')).status, 401);
    assert.equal((await fetch(base + '/', { redirect: 'manual' })).status, 302);
    const login = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 'test-token-123' }) });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    assert.equal((await fetch(base + '/api/settings', { headers: { cookie } })).status, 200);
    const cross = await fetch(base + '/api/todos', { method: 'POST', headers: { cookie, Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{"text":"x"}' });
    assert.equal(cross.status, 403);
  } finally { await stop(); }
});

test('a chat turn streams thought-bubble events and saves the answer', async () => {
  const { base, api, stop } = await boot();
  try {
    const sent = await api('/api/chat', { method: 'POST', body: JSON.stringify({ conversationId: 'main', text: 'hello there' }) });
    assert.equal(sent.status, 200);
    assert.ok(sent.body.runId);
    let conv;
    for (let i = 0; i < 50; i++) {
      conv = (await api('/api/conversations/main')).body;
      if (!conv.run?.active && conv.messages.some(m => m.role === 'assistant')) break;
      await new Promise(r => setTimeout(r, 20));
    }
    const answer = conv.messages.find(m => m.role === 'assistant');
    assert.equal(answer.text, 'Done: hello back');
    assert.deepEqual(answer.steps, ['Bash']);
    const stream = await (await fetch(base + '/api/chat/stream/main?since=0', { headers: { Authorization: 'Bearer test-token-123' } })).text();
    const events = [...stream.matchAll(/^event: (\S+)$/gm)].map(m => m[1]);
    assert.deepEqual(events, ['note', 'tool', 'tool-detail', 'delta', 'done']);
    assert.match(stream, /"detail":"Looking at notes"/);
    assert.match(stream, /"text":"Let me check the list\."/);
  } finally { await stop(); }
});

test('to-dos, reminders and action items share the For You tasks page', async () => {
  const { api, stop } = await boot();
  try {
    const todo = (await api('/api/todos', { method: 'POST', body: JSON.stringify({ text: 'Buy milk' }) })).body;
    assert.equal((await api(`/api/todos/${todo.id}`, { method: 'PATCH', body: JSON.stringify({ done: true }) })).body.done, true);
    const at = new Date(Date.now() + 3600000).toISOString();
    assert.equal((await api('/api/reminders', { method: 'POST', body: JSON.stringify({ text: 'Call the plumber', at }) })).status, 200);
    const task = (await api('/api/action-items', { method: 'POST', body: JSON.stringify({ title: 'Send the invoice', dueDate: '2030-01-01' }) })).body;
    assert.equal(task.displayStatus, 'open');
    const done = (await api(`/api/action-items/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'done' }) })).body;
    assert.ok(done.undoToken);
    const undone = (await api(`/api/action-items/${task.id}`, { method: 'PATCH', body: JSON.stringify({ undoToken: done.undoToken }) })).body;
    assert.equal(undone.status, 'open');
    const you = (await api('/api/you?fresh=1')).body;
    assert.equal(you.sources['tasks.todos'].data[0].title, 'Buy milk');
    assert.equal(you.sources['tasks.reminders'].data[0].title, 'Call the plumber');
    assert.equal(you.sources['tasks.actions'].data[0].title, 'Send the invoice');
  } finally { await stop(); }
});
