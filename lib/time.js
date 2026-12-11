// Local-time helpers. The owner's time zone is TZ in .env, else the system zone.
export const timeZone = () => process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const fmtCache = new Map();
function parts(ts, tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(tz, f);
  }
  const o = {};
  for (const p of f.formatToParts(new Date(ts))) o[p.type] = p.value;
  return o;
}

// Milliseconds the zone is ahead of UTC at that instant.
export function tzOffsetMs(ts, tz = timeZone()) {
  const p = parts(ts, tz);
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return wall - Math.floor(ts / 1000) * 1000;
}

export function localDate(ts = Date.now(), tz = timeZone()) {
  const p = parts(ts, tz);
  return `${p.year}-${p.month}-${p.day}`;
}

export function localMinutes(ts = Date.now(), tz = timeZone()) {
  const p = parts(ts, tz);
  return (+p.hour % 24) * 60 + +p.minute;
}

export const localClock = (ts, tz = timeZone()) => {
  const m = localMinutes(ts, tz);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

// The instant a local calendar day (YYYY-MM-DD) starts.
export function dayStart(date, tz = timeZone()) {
  const guess = Date.parse(date + 'T00:00:00Z');
  let ts = guess - tzOffsetMs(guess, tz);
  ts = guess - tzOffsetMs(ts, tz);
  return ts;
}

// The instant of a local wall time (YYYY-MM-DD and HH:MM).
export const wallTime = (date, hhmm, tz = timeZone()) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return dayStart(date, tz) + (h * 60 + m) * 60000;
};

// Weekend days as numbers (0 is Sunday). WEEKEND_DAYS in .env, default Saturday and Sunday.
export const weekendDays = () => new Set(String(process.env.WEEKEND_DAYS ?? '6,0').split(',').map(s => Number(s.trim())).filter(n => n >= 0 && n <= 6));
export const isWeekend = date => weekendDays().has(new Date(date + 'T12:00:00Z').getUTCDay());
