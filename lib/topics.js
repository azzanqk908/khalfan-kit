import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// For You topics: each file in lib/topics/ is one page in the app.
// A topic exports { id, title, icon, order, ttl, enabled(env), load(ctx) }.
// load() returns { summary, cards: [...] }. Card types are in docs/TOPICS.md.
// A topic that is not set up (enabled() false) is hidden. A topic that fails
// shows its error; it never shows invented sample values.
export function createTopics({ root, data, tasks }) {
  const dir = path.join(root, 'lib', 'topics');
  const cache = new Map(); // id -> { at, value }
  let modules = null;

  async function loadModules() {
    if (modules) return modules;
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !f.startsWith('_'));
    const loaded = await Promise.all(files.map(f => import(pathToFileURL(path.join(dir, f)).href)));
    modules = loaded.map(m => m.default)
      .filter(t => t && t.id && (!t.enabled || t.enabled(process.env)))
      .sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
    return modules;
  }

  async function run(topic) {
    const hit = cache.get(topic.id);
    const ttl = (topic.ttl ?? 300) * 1000;
    if (hit && Date.now() - hit.at < ttl) return hit.value;
    let value;
    try {
      value = { ...(await topic.load({ env: process.env, data, tasks })), updatedAt: Date.now() };
    } catch (e) {
      value = { error: String(e.message || e).slice(0, 300), cards: [], updatedAt: Date.now() };
    }
    cache.set(topic.id, { at: Date.now(), value });
    return value;
  }

  return {
    async list() {
      const all = await loadModules();
      return Promise.all(all.map(async t => {
        const v = await run(t);
        return { id: t.id, title: t.title, icon: t.icon || null, summary: v.summary || null, error: v.error || null };
      }));
    },
    async get(id) {
      const t = (await loadModules()).find(x => x.id === id);
      if (!t) return null;
      return { id: t.id, title: t.title, icon: t.icon || null, ...(await run(t)) };
    },
  };
}
