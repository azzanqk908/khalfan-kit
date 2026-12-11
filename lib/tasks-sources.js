// For You Tasks overview: how the To do list moves. It reads the same projection as the list
// (actionView), so its counts match what the To do list shows.
// - lists: To do, Later, Waiting and Snoozed counts.
// - flow: new and closed tasks per local day for the last 14 days, closed split into by you and automatic.
// - accounts: open tasks by account. ages: open tasks by the age of their latest evidence.
import { actionView, taskDay } from './action-items.js';

const DAY = 86400000;
export const ACCOUNT_NAMES = { app: 'Added here', whatsapp: 'WhatsApp', work: 'Work email', gmail: 'Gmail', teams: 'Teams' };
export const AGE_BINS = [['Under a day', DAY], ['1 to 3 days', 3 * DAY], ['3 to 7 days', 7 * DAY], ['Over a week', Infinity]];
const closedAt = t => t.statusChangedAt || t.updatedAt || t.sourceAt || 0;
const metric = (label, value, unit = '', note = '') => ({ label, value: value ?? null, unit, note });

export function tasksOverview(items, ranked, now = Date.now(), days = 14) {
  if (!items) return null;
  const all = Object.values(items).filter(t => t && typeof t === 'object');
  const view = ranked || actionView(items, now);
  const count = s => view.filter(t => t.displayStatus === s).length;
  const lists = { open: count('open'), later: count('later'), waiting: count('waiting'), snoozed: count('snoozed'), handled: count('handled') };
  const dayList = [];
  for (let i = days - 1; i >= 0; i--) dayList.push(taskDay(now - i * DAY));
  const index = new Map(dayList.map((d, i) => [d, i]));
  const flow = dayList.map(label => ({ label, raised: 0, closed: 0, closedByYou: 0 }));
  for (const t of all) {
    const made = Number(t.createdAt);
    if (Number.isFinite(made) && made > 0) { const i = index.get(taskDay(made)); if (i != null) flow[i].raised++; }
    if (['done', 'dismissed'].includes(t.status)) {
      const when = Number(closedAt(t));
      if (!Number.isFinite(when) || when <= 0) continue;
      const i = index.get(taskDay(when));
      if (i == null) continue;
      flow[i].closed++;
      if (t.manualStatus) flow[i].closedByYou++;
    }
  }
  const active = view.filter(t => ['open', 'later', 'waiting', 'snoozed'].includes(t.displayStatus));
  const accounts = {};
  for (const t of active) accounts[t.account] = (accounts[t.account] || 0) + 1;
  const accountRows = Object.keys(accounts).map(a => ({ account: a, label: ACCOUNT_NAMES[a] || a, count: accounts[a] }));
  const ages = AGE_BINS.map(([label]) => ({ label, count: 0 }));
  for (const t of view.filter(t => ['open', 'later', 'waiting'].includes(t.displayStatus))) {
    const age = now - (Number(t.relevantAt) || Number(t.sourceAt) || Number(t.createdAt) || now);
    ages[AGE_BINS.findIndex(([, max]) => age < max)].count++;
  }
  const totals = { raised: flow.reduce((a, d) => a + d.raised, 0), closed: flow.reduce((a, d) => a + d.closed, 0), closedByYou: flow.reduce((a, d) => a + d.closedByYou, 0) };
  return {
    data: [metric('To do', lists.open, 'tasks'), metric('Later', lists.later, 'tasks'), metric('Waiting', lists.waiting, 'tasks'), metric('Snoozed', lists.snoozed, 'tasks')],
    lists, flow, accounts: accountRows, ages, totals, days,
  };
}

export function tasksOverviewSource(items, ranked, scan, now = Date.now()) {
  const { data = null, ...rest } = tasksOverview(items || {}, ranked, now) || {};
  return {
    kind: 'metrics', label: 'Your tasks', data, at: new Date(now).toISOString(), state: 'ready', scan, ...rest,
    note: 'New is the day a task was added. Closed is done or dismissed.',
  };
}
