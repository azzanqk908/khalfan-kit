import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createTasks } from '../lib/tasks.js';

test('add, finish and remove a task; the file keeps the state', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-'));
  const file = path.join(dir, 'tasks.json');
  const tasks = createTasks(file);
  const t = tasks.add({ title: 'Buy milk', due: '2026-01-02', priority: 'nonsense' });
  assert.equal(t.priority, 'normal');
  tasks.update(t.id, { done: true });
  assert.equal(createTasks(file).list()[0].done, true);
  assert.equal(tasks.remove(t.id), true);
  assert.equal(createTasks(file).list().length, 0);
  assert.throws(() => tasks.add({ title: '  ' }), /title missing/);
});
