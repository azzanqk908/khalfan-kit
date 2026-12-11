// For You topics: GET /api/you returns { version, topics, meta, sources }.
// - topics: [{ id, name, sections: [{ source, component, title }] }], the page layout.
// - sources: { "<topic>.<name>": { kind, label, data, at, state, ...options } }, the data each
//   section draws. kind is metrics, series, records or text; state is ready, stale or failed.
// The layout is kept in data/topics.json with visit counts and archive flags. See docs/TOPICS.md.
import express from 'express';
import path from 'node:path';
import { atomicWriteFileSync, readJsonStore } from './storage.js';
import { ReadCache } from './read-cache.js';

const section = (source, component, title) => ({ source, component, title });
export const COMPONENTS = { metrics: ['hero', 'metrics'], series: ['line', 'bars'], records: ['list', 'timeline'], text: ['document'] };

export const DEFAULT_TOPICS = [
  ['tasks', 'Tasks', [section('tasks.actions', 'list', 'Your next actions'), section('tasks.overview', 'metrics', 'Your tasks, last two weeks'),
    section('tasks.todos', 'list', 'To-dos'), section('tasks.reminders', 'timeline', 'Reminders'), section('tasks.work', 'list', 'Background jobs')]],
  ['calendar', 'Calendar', [section('calendar.next', 'hero', 'Next up'), section('calendar.week', 'timeline', 'This week'), section('calendar.load', 'bars', 'Meeting hours')]],
  ['weather', 'Weather', [section('weather.current', 'hero', 'Outside now'), section('weather.hourly', 'line', 'Next 24 hours'),
    section('weather.forecast', 'timeline', '7-day forecast'), section('weather.details', 'metrics', 'Conditions')]],
  ['news', 'News', [section('news.headlines', 'list', 'Latest headlines')]],
  ['servers', 'Servers', [section('servers.system', 'hero', 'Your server'), section('servers.live', 'line', 'Live resources'),
    section('servers.disks', 'list', 'Storage'), section('servers.usage', 'list', 'Assistant use')]],
].map(([id, name, sections]) => ({ id, name, sections }));

export function validateTopic(topic, catalog) {
  if (!topic || !/^[a-z][a-z0-9-]{0,47}$/.test(topic.id) || typeof topic.name !== 'string' || !topic.name.trim() || topic.name.length > 48) throw new Error('Invalid topic identity');
  if (!Array.isArray(topic.sections) || !topic.sections.length || topic.sections.length > 16) throw new Error('A topic needs 1 to 16 sections');
  const seen = new Set();
  for (const s of topic.sections) {
    if (!s || typeof s.title !== 'string' || s.title.length > 100 || !catalog[s.source] || !COMPONENTS[catalog[s.source].kind]?.includes(s.component) || seen.has(s.source)) throw new Error('Invalid or duplicate section binding');
    seen.add(s.source);
  }
  return { id: topic.id, name: topic.name.trim(), sections: topic.sections.map(({ source, component, title }) => ({ source, component, title: title.trim() })) };
}

export function sourceMutationInvalidation(invalidate) {
  return (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && /^\/api\/(?:todos|reminders|action-items|tasks)(?:\/|$)/.test(req.path)) { invalidate(); res.once('finish', invalidate); }
    next();
  };
}

export function createTopics(data, { collect }) {
  const router = express.Router(), file = path.join(data, 'topics.json');
  let state = readJsonStore(file, null) || { version: 1, createdAt: Date.now(), topics: DEFAULT_TOPICS, meta: {}, builder: [] };
  for (const t of state.topics) state.meta[t.id] ||= { createdAt: Date.now(), visits: [] };
  const save = () => atomicWriteFileSync(file, JSON.stringify(state));
  save();
  const sourceCache = new ReadCache({ maxEntries: 1, maxBytes: 4 * 1024 * 1024, maxEntryBytes: 4 * 1024 * 1024 });
  const sourceResult = (force = false) => sourceCache.read('sources', collect, { ttl: 60000, force });
  const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ error: e.message }); } };

  router.get('/', wrap(async (req, res) => {
    const s = await sourceResult(req.query.fresh === '1' || req.query.force === '1');
    res.set({ 'Cache-Control': 'private, no-store', 'X-Khalfan-Cache': encodeURIComponent(JSON.stringify(s.meta)) })
      .json({ ...state, builder: undefined, sources: JSON.parse(s.json) });
  }));
  router.post('/:id/visit', wrap(async (req, res) => {
    const m = Object.hasOwn(state.meta, req.params.id) ? state.meta[req.params.id] : null;
    if (!m) throw new Error('Topic not found');
    const n = Date.now();
    if (!m.lastOpened || n - m.lastOpened > 3600000) m.visits = [...(m.visits || []), n].slice(-40);
    m.lastOpened = n;
    save();
    res.json({ ok: true });
  }));
  router.post('/:id/archive', wrap(async (req, res) => {
    const m = Object.hasOwn(state.meta, req.params.id) ? state.meta[req.params.id] : null;
    if (!m) throw new Error('Topic not found');
    m.archived = !!req.body.archived;
    m.reason = m.archived ? 'Archived by you' : null;
    if (!m.archived) m.lastRestored = Date.now();
    save();
    res.json({ ok: true });
  }));
  // The in-app topic builder is not part of the kit. New topics are added in code (docs/TOPICS.md).
  router.get('/builder/history', (req, res) => res.json(state.builder || []));
  router.post('/builder/chat', (req, res) => res.json({
    message: 'The topic builder is not set up in this copy. Ask your Claude Code to add a topic: it follows docs/TOPICS.md.', topics: [],
  }));
  return { router, sources: async (force = false) => JSON.parse((await sourceResult(force)).json), invalidateSources: () => sourceCache.invalidate() };
}
