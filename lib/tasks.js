import crypto from 'node:crypto';
import { atomicWriteFileSync, readJsonStore } from './storage.js';

// One to-do list. The chat agent edits it through the same API as the app
// (see workspace/CLAUDE.md), so there is only one store.
export function createTasks(file) {
  let items = readJsonStore(file, []);
  const save = () => atomicWriteFileSync(file, JSON.stringify(items, null, 2));
  const clean = t => ({
    title: String(t.title || '').trim().slice(0, 300),
    note: String(t.note || '').slice(0, 2000),
    due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : null,
    priority: ['high', 'normal', 'low'].includes(t.priority) ? t.priority : 'normal',
  });
  return {
    list: () => items,
    open: () => items.filter(t => !t.done),
    add(input) {
      const t = { id: crypto.randomUUID(), ...clean(input), done: false, createdAt: Date.now(), source: input.source || 'app' };
      if (!t.title) { const e = new Error('title missing'); e.status = 400; throw e; }
      items.push(t);
      save();
      return t;
    },
    update(id, patch) {
      const t = items.find(x => x.id === id);
      if (!t) return null;
      Object.assign(t, clean({ ...t, ...patch }));
      if ('done' in patch) { t.done = Boolean(patch.done); t.doneAt = t.done ? Date.now() : null; }
      save();
      return t;
    },
    remove(id) {
      const before = items.length;
      items = items.filter(t => t.id !== id);
      if (items.length !== before) save();
      return items.length !== before;
    },
  };
}
