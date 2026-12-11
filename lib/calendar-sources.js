// For You Calendar sources from the calendar snapshot (lib/calendar.js):
// - calendar.next: the next meeting, today's count, booked hours and overlaps.
// - calendar.week: the next seven days as day strips.
// - calendar.load: booked hours per day.
// Days are local days in TZ. An all-day event marks its days but is not busy time. A routine hold
// (a title with no place that repeats at the same time and length on most days) is drawn lighter
// and does not count as a meeting. Booked time is the union of the meetings of a day.
import { localDate, localClock, dayStart, isWeekend, timeZone } from './time.js';

const DAY = 86400e3, MIN = 60e3, STALE_AFTER = 30 * MIN;
const clock = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const span = p => p.allDay ? 'All day' : p.noEnd ? clock(p.from) : clock(p.from) + ' to ' + (p.to >= 1440 ? '24:00' : clock(p.to));
const metric = (label, value, unit = '', note = '') => ({ label, value: value ?? null, unit, note });

function pieces(ev, first, days, tz) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d0 = dayStart(localDate(first + i * DAY + 12 * 3600e3, tz), tz), d1 = d0 + DAY;
    if (!(ev.start < d1 && ev.end > d0) && !(ev.start === ev.end && ev.start >= d0 && ev.start < d1)) continue;
    const from = Math.max(ev.start, d0), to = Math.min(ev.end, d1);
    out.push({ ...ev, date: localDate(d0, tz), from: Math.round((from - d0) / MIN), to: Math.round((to - d0) / MIN) });
  }
  return out;
}
function routineHolds(events, days, tz) {
  const seen = new Map(), key = e => e.title.toLowerCase() + '|' + localClock(e.start, tz) + '|' + Math.round((e.end - e.start) / MIN);
  for (const e of events) {
    if (e.allDay || e.location) continue;
    if (!seen.has(key(e))) seen.set(key(e), new Set());
    seen.get(key(e)).add(localDate(e.start, tz));
  }
  const need = Math.max(5, Math.ceil(days / 3)), holds = new Set();
  for (const [k, dates] of seen) if (dates.size >= need) holds.add(k);
  return e => !e.allDay && !e.location && holds.has(key(e));
}
function booked(meetings) {
  let total = 0, end = -1;
  for (const m of [...meetings].sort((a, b) => a.from - b.from)) {
    if (m.to <= end) continue;
    total += m.to - Math.max(m.from, end);
    end = m.to;
  }
  return total;
}

export function calendarSources(snapshot, now = Date.now(), tz = timeZone()) {
  const updatedAt = snapshot?.updatedAt ? Date.parse(snapshot.updatedAt) : NaN;
  const today = localDate(now, tz), first = dayStart(today, tz);
  const days = 15;
  const state = !snapshot?.events || !Number.isFinite(updatedAt) ? 'failed' : now - updatedAt > STALE_AFTER ? 'stale' : 'ready';
  const at = Number.isFinite(updatedAt) ? new Date(updatedAt).toISOString() : null;
  const base = { label: 'Calendar', at, state, ...(snapshot?.configured === false ? { empty: 'No calendar is connected. See docs/connectors/calendar.md.' } : {}) };
  if (!snapshot?.events) {
    return { 'calendar.next': { ...base, kind: 'metrics', data: null }, 'calendar.week': { ...base, kind: 'records', data: null }, 'calendar.load': { ...base, kind: 'series', data: null, unit: 'h' } };
  }
  const events = snapshot.events;
  const isHold = routineHolds(events, days, tz);
  const all = events.flatMap(e => pieces(e, first, days, tz).map(p => ({ ...p, hold: isHold(e) })));
  const dates = Array.from({ length: days }, (_, i) => localDate(first + i * DAY + 12 * 3600e3, tz));
  const byDate = new Map(dates.map(d => [d, all.filter(p => p.date === d)]));
  const meetingsOf = date => byDate.get(date).filter(p => !p.allDay && !p.hold);
  const clashes = [];
  for (const date of dates) {
    const ms = meetingsOf(date).sort((a, b) => a.from - b.from || a.to - b.to);
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      if (ms[j].from >= ms[i].to) continue;
      ms[i].overlap = [...(ms[i].overlap || []), ms[j].title];
      ms[j].overlap = [...(ms[j].overlap || []), ms[i].title];
      clashes.push({ date, a: ms[i].title, b: ms[j].title, from: Math.max(ms[i].from, ms[j].from), to: Math.min(ms[i].to, ms[j].to) });
    }
  }
  const info = dates.map(date => {
    const ps = byDate.get(date), ms = meetingsOf(date);
    return { date, weekend: isWeekend(date), allDay: ps.filter(p => p.allDay).map(p => p.title), meetings: ms.length,
      bookedMin: booked(ms), holdMin: booked(ps.filter(p => p.hold)), overlaps: clashes.filter(c => c.date === date).length };
  });
  const record = p => ({
    title: p.title,
    detail: [p.date, span(p), p.location].filter(Boolean).join(' · '),
    value: span(p),
    at: p.allDay ? p.date : new Date(dayStart(p.date, tz) + p.from * MIN).toISOString(),
    detailData: { date: p.date, from: p.from, to: p.to, allDay: p.allDay, hold: p.hold, noEnd: false, overlap: p.overlap || [],
      location: p.location, source: p.source, start: new Date(p.start).toISOString(), end: new Date(p.end).toISOString() },
  });
  const order = (a, b) => a.date.localeCompare(b.date) || (b.allDay - a.allDay) || a.from - b.from || a.to - b.to;
  const week = dates.slice(0, 7), weekPieces = all.filter(p => week.includes(p.date)).sort(order);
  const timed = weekPieces.filter(p => !p.allDay);
  const from = Math.min(8 * 60, ...timed.map(p => Math.floor(p.from / 60) * 60));
  const to = Math.max(18 * 60, ...timed.map(p => Math.ceil(Math.max(p.to, p.from + 30) / 60) * 60));
  const nowMin = Math.round((now - first) / MIN);
  const next = all.filter(p => !p.allDay && !p.hold && (p.date > today || (p.date === today && p.to > nowMin))).sort(order)[0] || null;
  const seven = info.slice(0, 7), sum = (list, k) => list.reduce((a, d) => a + d[k], 0);
  const todayInfo = info[0] || null;
  return {
    'calendar.next': {
      ...base, kind: 'metrics',
      data: [
        metric('Next meeting', next ? next.title : 'None', '', next ? next.date + ' ' + span(next) : 'No meeting in the next ' + days + ' days'),
        metric('Meetings today', todayInfo ? todayInfo.meetings : 0),
        metric('Booked, next 7 days', Math.round(sum(seven, 'bookedMin') / 6) / 10, 'h'),
        metric('Overlaps, next ' + days + ' days', clashes.length),
      ],
      next: next ? { ...record(next).detailData, title: next.title, status: next.date === today && next.from <= nowMin ? 'now' : 'next' } : null,
      today: todayInfo ? { ...todayInfo, pieces: byDate.get(today).sort(order).map(record) } : null,
      week: { meetings: sum(seven, 'meetings'), bookedMin: sum(seven, 'bookedMin'), overlaps: sum(seven, 'overlaps') },
      clashes, window: { from, to }, days,
    },
    'calendar.week': { ...base, kind: 'records', data: weekPieces.map(record), days: seven, window: { from, to }, empty: 'No events in the next seven days.' },
    'calendar.load': { ...base, kind: 'series', unit: 'h',
      data: info.map(d => ({ label: d.date, value: Math.round(d.bookedMin / 6) / 10, minutes: d.bookedMin, meetings: d.meetings, holdMin: d.holdMin, overlaps: d.overlaps, allDay: d.allDay, weekend: d.weekend })),
      note: 'Daily holds such as a lunch slot and all-day events do not count.' },
  };
}
