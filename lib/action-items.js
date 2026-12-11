// The "Needs you" and To do list: one store (data/action-items.json) for actions the owner has
// to take. Items come from the owner ("Add to To-do"), the chat agent, or a connector that reads
// messages (docs/connectors/messaging-api.md). The view projects each item to a display status:
// open (To do), later (queued behind To do), waiting, snoozed, older, done, dismissed.
import express from 'express';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { atomicWriteFileSync, readJsonStore } from './storage.js';
import { localDate } from './time.js';

export const RECENT_DAYS = 14;
export const TODO_LIMIT = Number(process.env.TODO_LIMIT || 10);
export const PER_SENDER = 2;
const DAY = 86400000;
const STATUS_ORDER = { open: 0, later: 1, waiting: 2, snoozed: 3, handled: 4, older: 5, done: 6, dismissed: 7 };
export const taskDay = time => localDate(Number(time));
export const senderKey = t => t.account + '|' + String(t.thread?.id || t.thread?.name || '').toLowerCase();

export function projectAction(t, now = Date.now()) {
  const today = taskDay(now), active = ['open', 'waiting'].includes(t.status);
  const wakeAt = Number(t.snoozedUntil) > 0 && t.snoozedUntil <= now ? Number(t.snoozedUntil) : 0;
  const confirmedAt = Math.max(Number(t.confirmedAt) || 0, wakeAt);
  const relevantAt = Math.max(Number(t.sourceAt) || 0, Number(t.createdAt) || 0, confirmedAt);
  const confirmed = confirmedAt > 0 && now - confirmedAt <= RECENT_DAYS * DAY;
  const importance = ['high', 'normal', 'low'].includes(t.manualImportance) ? t.manualImportance : ['high', 'normal', 'low'].includes(t.importance) ? t.importance : 'normal';
  const upcoming = t.dueDate && t.dueDate >= today;
  let staleReason = '';
  if (active && !confirmed && now - relevantAt > RECENT_DAYS * DAY && !upcoming) staleReason = 'No update in the last 14 days.';
  const dueDays = t.dueDate ? Math.round((Date.parse(t.dueDate) - Date.parse(today)) / DAY) : null;
  let priority = importance, priorityReason = t.manualImportance ? 'Priority set by you.' : t.priorityReason || 'An open action without an urgent deadline.';
  if (!t.manualImportance && importance !== 'low' && dueDays !== null && dueDays >= -3 && dueDays <= 2) {
    priority = 'high';
    priorityReason = dueDays < 0 ? 'Recently overdue.' : dueDays === 0 ? 'Due today.' : dueDays === 1 ? 'Due tomorrow.' : 'Due within two days.';
  }
  return {
    ...t,
    displayStatus: active && t.snoozedUntil > now ? 'snoozed' : staleReason ? 'older' : t.status,
    relevantAt, staleReason, listReason: '', pinned: active && confirmed, lastCall: false, priority, priorityReason,
    priorityRank: { high: 0, normal: 1, low: 2 }[priority],
    dueOrder: dueDays !== null && dueDays <= 2 ? Math.max(0, dueDays) : 99999,
  };
}

const current = (a, b) => a.priorityRank - b.priorityRank || a.dueOrder - b.dueOrder || b.relevantAt - a.relevantAt || a.id.localeCompare(b.id);
const closedAt = t => t.statusChangedAt || t.updatedAt || t.sourceAt || 0;

export function actionView(items, now = Date.now()) {
  const all = Object.values(items || {}).map(t => projectAction(t, now));
  // To do is the short list: high priority, a near deadline, or something you chose, capped at TODO_LIMIT.
  const perSender = new Map(); let shown = 0;
  const chose = t => t.pinned || t.manualImportance === 'high';
  for (const t of all.filter(t => t.displayStatus === 'open').sort((a, b) => (chose(b) - chose(a)) || current(a, b))) {
    const key = senderKey(t), used = perSender.get(key) || 0;
    if (t.priority !== 'high' && !t.pinned) t.listReason = t.priority === 'low' ? 'Low priority, so it stays out of To do.' : 'Not pressing enough for To do. It moves up if a deadline nears or you raise its priority.';
    else if (shown >= TODO_LIMIT) t.listReason = `To do is full with ${TODO_LIMIT} more pressing tasks. This one moves up as you clear them.`;
    else if (used >= PER_SENDER && !chose(t) && t.account !== 'app') t.listReason = `To do already shows ${PER_SENDER} tasks from this sender. This one follows when they are cleared.`;
    if (t.listReason) { t.displayStatus = 'later'; continue; }
    shown++; perSender.set(key, used + 1);
  }
  return all.sort((a, b) => {
    if (a.displayStatus !== b.displayStatus) return (STATUS_ORDER[a.displayStatus] ?? 8) - (STATUS_ORDER[b.displayStatus] ?? 8);
    if (['open', 'later', 'waiting'].includes(a.displayStatus)) return current(a, b);
    if (a.displayStatus === 'snoozed') return a.snoozedUntil - b.snoozedUntil || a.id.localeCompare(b.id);
    if (['done', 'dismissed'].includes(a.displayStatus)) return closedAt(b) - closedAt(a) || a.id.localeCompare(b.id);
    return b.relevantAt - a.relevantAt || a.id.localeCompare(b.id);
  });
}

// Chat's "Needs you" view: open To do items grouped by the conversation they came from.
export const needsView = items => {
  const by = new Map();
  for (const it of items) {
    if (it.displayStatus !== 'open' || !it.thread?.id) continue;
    const th = it.thread, account = th.account || it.account, key = account + ':' + th.id;
    const at = Math.max(Number(it.sourceAt) || 0, Number(th.timestamp) || 0);
    let g = by.get(key);
    if (!g) { g = { account, id: th.id, name: th.name || '', subject: th.subject || '', timestamp: at, reasons: [] }; by.set(key, g); }
    g.reasons.push({ id: it.id, title: it.title, importance: it.importance || null });
    if (at > g.timestamp) g.timestamp = at;
  }
  return [...by.values()];
};

const ACCOUNT = /^[a-z][a-z0-9-]{0,30}$/;

export function createActionItems(root, { file = path.join(root, 'data/action-items.json') } = {}) {
  const router = express.Router();
  let state = readJsonStore(file, { version: 1, items: {}, scan: { status: 'idle' } });
  const commit = next => { atomicWriteFileSync(file, JSON.stringify(next)); state = next; };
  const view = () => ({ items: actionView(state.items), scan: { ...state.scan, lastSuccessAt: state.lastSuccessAt || null, doneCheck: null } });

  router.get('/', (req, res) => res.set('Cache-Control', 'no-store').json(view()));
  router.get('/needs', (req, res) => {
    const v = actionView(state.items);
    res.set('Cache-Control', 'no-store').json({ conversations: needsView(v), later: v.filter(t => t.displayStatus === 'later').length, scan: { status: state.scan?.status, lastSuccessAt: state.lastSuccessAt || null } });
  });
  // Add an action. From the app ("Add to To-do" on a message) it carries a thread; from the chat
  // agent or a script use account "app" and no thread. Optional: importance, dueDate (YYYY-MM-DD), quote.
  router.post('/', (req, res) => {
    const { title, account = 'app', thread, sourceId, sourceAt, quote, importance, dueDate } = req.body || {};
    if (typeof title !== 'string' || !title.trim() || title.length > 300 || !ACCOUNT.test(account)) return res.status(400).json({ error: 'Invalid task' });
    if (thread && (typeof thread.id !== 'string' || !thread.id || thread.id.length > 300)) return res.status(400).json({ error: 'Invalid task' });
    const now = Date.now(), id = randomUUID().replace(/-/g, ''), at = Number(sourceAt) || now;
    const fromUser = req.body?.addedBy !== 'assistant';
    const level = ['high', 'normal', 'low'].includes(importance) ? importance : fromUser ? 'high' : 'normal';
    const item = {
      id, title: title.trim(), kind: 'task', status: 'open', account,
      conversationId: thread?.id || '', sourceId: typeof sourceId === 'string' ? sourceId.slice(0, 300) : '', sourceAt: String(at),
      quote: typeof quote === 'string' ? quote.slice(0, 500) : '', resolutionQuote: null,
      thread: thread ? { account, id: thread.id, name: String(thread.name || '').slice(0, 200) } : null,
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(dueDate || '') ? dueDate : null, dueText: '',
      createdAt: now, updatedAt: now, lastCheckedAt: now, confidence: 1,
      importance: level, manualImportance: fromUser ? level : null,
      priorityReason: fromUser ? 'You added this.' : 'Added by the assistant.', timeBound: false,
      manualStatus: null, confirmedAt: fromUser ? now : null, addedBy: fromUser ? 'you' : 'assistant',
    };
    try { commit({ ...state, items: { ...state.items, [id]: item } }); res.json(actionView(state.items).find(t => t.id === id)); }
    catch { res.status(500).json({ error: 'Could not save the task. Try again.' }); }
  });
  router.patch('/:id', (req, res) => {
    const item = Object.hasOwn(state.items, req.params.id) ? state.items[req.params.id] : null;
    if (!item) return res.status(404).json({ error: 'Task not found' });
    const { status, importance, reconfirm, snoozedUntil, undoToken } = req.body || {}, now = Date.now();
    const mutable = ['status', 'manualStatus', 'manualImportance', 'confirmedAt', 'snoozedUntil', 'statusChangedAt'];
    if (undoToken !== undefined) {
      if (typeof undoToken !== 'string' || Object.keys(req.body).length !== 1) return res.status(400).json({ error: 'Invalid undo' });
      const undo = state.undo?.[item.id];
      if (!undo || undo.token !== undoToken || now - undo.at > 600000 || mutable.some(k => (item[k] ?? null) !== undo.after[k])) return res.status(409).json({ error: 'This task changed since that action. Open it to review its current state.' });
      const undoState = { ...state.undo }; delete undoState[item.id];
      try { commit({ ...state, items: { ...state.items, [item.id]: { ...item, ...undo.before, updatedAt: now } }, undo: undoState }); return res.json(actionView(state.items).find(t => t.id === item.id)); }
      catch { return res.status(500).json({ error: 'Could not undo. Try again.' }); }
    }
    if ((status !== undefined && !['open', 'waiting', 'done', 'dismissed'].includes(status)) || (importance !== undefined && !['high', 'normal', 'low', null].includes(importance))
      || (reconfirm !== undefined && reconfirm !== true)
      || (snoozedUntil !== undefined && snoozedUntil !== null && (!Number.isFinite(snoozedUntil) || snoozedUntil <= now || snoozedUntil > now + 365 * DAY))
      || (status === undefined && importance === undefined && !reconfirm && snoozedUntil === undefined)) return res.status(400).json({ error: 'Invalid task update' });
    const updated = { ...item, updatedAt: now };
    if (status !== undefined) {
      updated.status = status; updated.manualStatus = ['done', 'dismissed'].includes(status) ? status : null;
      updated.statusChangedAt = now; updated.snoozedUntil = null;
      if (['open', 'waiting'].includes(status)) updated.confirmedAt = now;
    }
    if (importance !== undefined) updated.manualImportance = importance;
    if (reconfirm || snoozedUntil !== undefined) { if (!['open', 'waiting'].includes(updated.status)) return res.status(400).json({ error: 'Restore this task first' }); updated.confirmedAt = now; }
    if (snoozedUntil !== undefined) updated.snoozedUntil = snoozedUntil;
    const token = randomUUID(), pick = t => Object.fromEntries(mutable.map(k => [k, t[k] ?? null]));
    const undo = Object.fromEntries(Object.entries(state.undo || {}).filter(([, v]) => now - v.at <= 600000));
    undo[item.id] = { token, at: now, before: pick(item), after: pick(updated) };
    try { commit({ ...state, items: { ...state.items, [item.id]: updated }, undo }); res.json({ ...actionView(state.items).find(t => t.id === item.id), undoToken: token }); }
    catch { res.status(500).json({ error: 'Could not save task. Try again.' }); }
  });
  // A connector that reads messages can scan for new actions here. Without one, nothing to do.
  router.post('/refresh', (req, res) => res.status(202).json({ status: state.scan?.status || 'idle', message: 'No message connector scans for tasks yet. See docs/connectors/messaging-api.md.' }));

  return { router, items: () => state.items, view, needs: () => needsView(actionView(state.items)) };
}
