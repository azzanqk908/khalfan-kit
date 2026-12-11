// The morning card: a structured summary that public/daily-card.js draws in the chat.
// Shape: { kind: 'daily', v: 1, date, header, calendar, todos, featured, modules, also }.
// Every part comes from real data; a missing source leaves its part empty.
import { localDate, timeZone } from './time.js';

const minutesOf = hhmm => { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

export function buildDailyCard({ brief, events, actions, reminders, server, now = Date.now() }) {
  const date = localDate(now);
  const w = brief?.weather;
  const today = (events || []).filter(e => e.date === date);
  const busy = today.reduce((sum, e) => {
    const a = minutesOf(e.at), b = minutesOf(e.end);
    return a != null && b != null && b > a ? sum + (b - a) : sum;
  }, 0);
  const open = (actions || []).filter(t => t.displayStatus === 'open');
  const dueToday = open.filter(t => t.dueDate && t.dueDate <= date).length;
  const tz = timeZone();
  const remsToday = (reminders || []).filter(r => r.at && !r.fired && localDate(Date.parse(r.at)) === date).map(r => ({
    title: r.text || r.title || 'Reminder',
    when: new Date(r.at).toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  }));
  const card = {
    kind: 'daily', v: 1, date,
    header: {
      place: brief?.place || null,
      weather: w && w.temp != null ? { temp: w.temp, desc: w.desc || '', high: w.high ?? null, low: w.low ?? null } : null,
      messages: {},
    },
    calendar: {
      events: today.map(e => ({ title: e.title, start: e.at || null, end: e.end || null, all_day: !e.at, location: e.location || null })),
      busy_min: busy,
    },
    todos: {
      count: open.length,
      high: open.filter(t => t.priority === 'high').length,
      due_today: dueToday,
      items: open.slice(0, 5).map(t => ({ id: t.id, title: t.title, priority: t.priority, due: t.dueDate || null, who: t.thread?.name || null, account: t.account === 'app' ? null : t.account })),
      reminders: remsToday,
    },
    featured: [],
    modules: {},
    also: [],
  };
  const s = server?.server;
  if (s) {
    card.featured.push('servers');
    const disks = (s.disks || []).map(d => ({ label: d.label, pct: d.total ? Math.round(d.used / d.total * 100) : 0 }));
    card.modules.servers = {
      disks,
      cpu_temp: s.temp != null ? Math.round(s.temp) : null,
      load: Array.isArray(s.load) ? Math.round(s.load[0] * 10) / 10 : null,
      cores: s.cores || null,
      containers: s.docker ?? null,
      alerts: disks.filter(d => d.pct >= 85).map(d => `${d.label} disk ${d.pct}% full`),
    };
  }
  const first = (brief?.newsGroups || []).map(g => brief[g]?.[0]).find(Boolean);
  if (first?.title) card.also.push({ line: `News: ${first.title}`, topic: 'news' });
  return card;
}
