// Calendar from one or more private iCal addresses (CALENDAR_ICS_URLS, comma separated).
// Hidden until set. See docs/connectors/calendar.md.
import { parseIcs, eventsBetween } from '../ics.js';

const fmtTime = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const fmtDay = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default {
  id: 'calendar',
  title: 'Calendar',
  icon: 'calendar',
  order: 15,
  ttl: 300,
  enabled: env => Boolean(env.CALENDAR_ICS_URLS),
  async load({ env }) {
    const urls = env.CALENDAR_ICS_URLS.split(',').map(s => s.trim()).filter(Boolean);
    const texts = await Promise.all(urls.map(async u => {
      const r = await fetch(u, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`A calendar address answered ${r.status}`);
      return r.text();
    }));
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const to = new Date(+from + 7 * 86400000);
    const events = eventsBetween(texts.flatMap(parseIcs), from, to);
    const todayEnd = new Date(+from + 86400000);
    const today = events.filter(e => e.start < todayEnd);
    const perDay = [...Array(7)].map((_, i) => {
      const d0 = new Date(+from + i * 86400000), d1 = new Date(+d0 + 86400000);
      return { label: fmtDay(d0).split(' ')[0], value: events.filter(e => e.start >= d0 && e.start < d1).length };
    });
    const next = events.find(e => e.start > new Date());
    return {
      summary: next ? `Next: ${next.title || 'Event'} ${next.allDay ? fmtDay(next.start) : fmtTime(next.start)}` : 'Nothing in the next 7 days',
      cards: [
        { type: 'list', title: 'Today', empty: 'Nothing today.', items: today.map(e => ({
          title: e.title || 'Event', meta: e.allDay ? 'All day' : `${fmtTime(e.start)} to ${fmtTime(e.end)}`, sub: e.location || '' })) },
        { type: 'bars', title: 'Events each day', series: perDay },
        { type: 'list', title: 'Next 7 days', items: events.filter(e => e.start >= todayEnd).slice(0, 40).map(e => ({
          title: e.title || 'Event', meta: `${fmtDay(e.start)}${e.allDay ? '' : ', ' + fmtTime(e.start)}` })) },
      ],
    };
  },
};
