// Calendar events from private iCal addresses: CALENDAR_ICS_URLS in .env (comma separated) and
// the address saved in Settings (gcalIcsUrl). Kept in memory for five minutes.
import { parseIcs, eventsBetween } from './ics.js';
import { localDate, dayStart, timeZone } from './time.js';

const DAY = 86400000;

export function createCalendar({ settings }) {
  let cache = { at: 0, key: '', value: null, error: null };
  const urls = () => [...String(process.env.CALENDAR_ICS_URLS || '').split(','), settings().gcalIcsUrl || '']
    .map(s => s.trim()).filter(u => /^https:\/\//.test(u));

  // { events, updatedAt, start, end, error } for today plus 14 days. events is null when unset or failed.
  async function snapshot({ force = false } = {}) {
    const list = urls(), key = list.join(',');
    if (!list.length) return { events: null, updatedAt: null, configured: false };
    if (!force && cache.key === key && Date.now() - cache.at < 5 * 60000) return cache.value;
    const first = dayStart(localDate(Date.now()));
    const end = first + 15 * DAY;
    try {
      const texts = await Promise.all(list.map(async u => {
        const r = await fetch(u, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error(`A calendar address answered ${r.status}`);
        return r.text();
      }));
      const events = eventsBetween(texts.flatMap(parseIcs), new Date(first), new Date(end)).map((e, i) => ({
        id: `ics:${i}:${+e.start}`, title: String(e.title || '').trim() || 'Busy',
        start: +e.start, end: Math.max(+e.start, +(e.end || e.start)), allDay: !!e.allDay, location: e.location || '', source: 'ics',
      }));
      cache = { at: Date.now(), key, value: { events, updatedAt: new Date().toISOString(), start: new Date(first).toISOString(), end: new Date(end).toISOString(), configured: true } };
    } catch (e) {
      // Keep the last good copy; it turns stale on its own.
      if (cache.key !== key || !cache.value) cache = { at: Date.now(), key, value: { events: null, updatedAt: null, configured: true, error: e.message } };
      else cache.at = Date.now();
    }
    return cache.value;
  }

  // The brief's "up next" rows: {title, date, at, end, location, source}.
  async function upNext(days = 2) {
    const s = await snapshot();
    if (!s.events) return null;
    const until = dayStart(localDate(Date.now())) + days * DAY, tz = timeZone();
    const clock = ts => new Date(ts).toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    return s.events.filter(e => e.end >= Date.now() && e.start < until).map(e => ({
      title: e.title, date: localDate(e.start), at: e.allDay ? null : clock(e.start), end: e.allDay ? null : clock(e.end), location: e.location, source: 'ics',
    }));
  }
  return { snapshot, upNext, configured: () => urls().length > 0 };
}
