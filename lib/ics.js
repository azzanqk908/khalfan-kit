// A small iCalendar reader: enough for the private "secret address in iCal format"
// that Google Calendar, Outlook and iCloud give. It reads single events and
// simple weekly or daily repeats. For full repeat rules, see docs/connectors/calendar.md.
function unfold(text) { return text.replace(/\r?\n[ \t]/g, ''); }

function parseDate(value, params = '') {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00', s = '00', z] = m;
  const allDay = !m[4] || /VALUE=DATE(?!-)/.test(params);
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? 'Z' : ''}`;
  return { date: new Date(iso), allDay };
}

export function parseIcs(text) {
  const events = [];
  let cur = null;
  for (const line of unfold(text).split(/\r?\n/)) {
    if (line === 'BEGIN:VEVENT') cur = {};
    else if (line === 'END:VEVENT') { if (cur?.start) events.push(cur); cur = null; }
    else if (cur) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const [name, ...params] = line.slice(0, i).split(';');
      const value = line.slice(i + 1);
      if (name === 'SUMMARY') cur.title = value.replace(/\\,/g, ',').replace(/\\n/g, ' ');
      else if (name === 'LOCATION') cur.location = value.replace(/\\,/g, ',');
      else if (name === 'DTSTART') { const p = parseDate(value, params.join(';')); if (p) { cur.start = p.date; cur.allDay = p.allDay; } }
      else if (name === 'DTEND') { const p = parseDate(value, params.join(';')); if (p) cur.end = p.date; }
      else if (name === 'RRULE') cur.rrule = Object.fromEntries(value.split(';').map(kv => kv.split('=')));
      else if (name === 'STATUS') cur.status = value;
    }
  }
  return events.filter(e => e.status !== 'CANCELLED');
}

// Events that touch [from, to), with simple DAILY and WEEKLY repeats expanded.
export function eventsBetween(events, from, to) {
  const out = [];
  for (const e of events) {
    const len = (e.end || e.start) - e.start;
    const step = { DAILY: 86400000, WEEKLY: 7 * 86400000 }[e.rrule?.FREQ] * Number(e.rrule?.INTERVAL || 1);
    const until = e.rrule?.UNTIL ? parseDate(e.rrule.UNTIL)?.date : null;
    let count = Number(e.rrule?.COUNT || Infinity);
    for (let t = +e.start; t < +to && count-- > 0; t += step || Infinity) {
      if (until && t > +until) break;
      if (t + len >= +from) out.push({ ...e, start: new Date(t), end: new Date(t + len) });
      if (!step) break;
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
