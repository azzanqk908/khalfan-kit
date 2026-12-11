// The daily brief (data/brief.json): weather, the day's calendar and news headlines. It is built
// at the brief time in Settings and on demand (POST /api/brief/refresh). The For You Weather,
// News and Calendar topics read the same data.
import express from 'express';
import { buildDailyCard } from './daily-card.js';
import path from 'node:path';
import { atomicWriteFileSync, readJsonStore } from './storage.js';
import { localDate, localMinutes, timeZone } from './time.js';

const WMO = {
  0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle',
  53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle', 61: 'light rain', 63: 'rain',
  65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow',
  77: 'snow grains', 80: 'light showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'snow showers',
  95: 'thunderstorms', 96: 'thunderstorms with hail', 99: 'thunderstorms with hail',
};
const round = v => v == null ? null : Math.round(v);

// Open-Meteo forecast in the shape the app's weather widgets read.
export function weatherShape(d, now = Date.now()) {
  const cur = d.current || {}, day = d.daily || {}, hours = d.hourly || {};
  if (cur.temperature_2m == null) throw new Error('Forecast response has no current temperature');
  const value = (group, key, i = 0) => (group[key] || [])[i] ?? null;
  const start = Math.floor(now / 3600000) * 3600;
  const upcoming = (hours.time || []).map((at, i) => [at, i]).filter(([at]) => typeof at === 'number' && at >= start).slice(0, 24).map(([, i]) => i);
  const hour = upcoming.length ? upcoming[0] : null;
  const desc = cur.weather_code != null ? WMO[cur.weather_code] || '' : '';
  return {
    tz: d.timezone || 'UTC', offset: Number(d.utc_offset_seconds || 0), isDay: cur.is_day ?? null,
    humidity: cur.relative_humidity_2m ?? null, pressure: cur.pressure_msl ?? null, cloudCover: cur.cloud_cover ?? null,
    windDirection: cur.wind_direction_10m ?? null, gusts: cur.wind_gusts_10m ?? null,
    visibility: hour != null ? value(hours, 'visibility', hour) : null, currentUv: hour != null ? value(hours, 'uv_index', hour) : null,
    sunrise: value(day, 'sunrise'), sunset: value(day, 'sunset'),
    hourly: upcoming.map(i => ({ at: hours.time[i], temp: value(hours, 'temperature_2m', i), feels: value(hours, 'apparent_temperature', i),
      rain: value(hours, 'precipitation_probability', i), code: value(hours, 'weather_code', i), isDay: value(hours, 'is_day', i) })),
    daily: (day.time || []).slice(0, 7).map((at, i) => ({ at, high: value(day, 'temperature_2m_max', i), low: value(day, 'temperature_2m_min', i),
      code: value(day, 'weather_code', i), rain: value(day, 'precipitation_probability_max', i), precipitation: value(day, 'precipitation_sum', i),
      wind: value(day, 'wind_speed_10m_max', i), sunrise: value(day, 'sunrise', i), sunset: value(day, 'sunset', i) })),
    updatedAt: new Date(now).toISOString(),
    code: cur.weather_code ?? null, temp: round(cur.temperature_2m), feels: round(cur.apparent_temperature),
    desc: desc ? desc[0].toUpperCase() + desc.slice(1) : null,
    hi: round(value(day, 'temperature_2m_max')), lo: round(value(day, 'temperature_2m_min')),
    rain: value(day, 'precipitation_probability_max'), wind: round(cur.wind_speed_10m), uv: round(value(day, 'uv_index_max')),
  };
}

export async function fetchWeather(lat, lon) {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}`
    + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,pressure_msl,cloud_cover,wind_direction_10m,wind_gusts_10m,is_day'
    + '&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,is_day,visibility,uv_index'
    + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset,uv_index_max,precipitation_sum,wind_speed_10m_max'
    + '&timezone=auto&forecast_days=7&timeformat=unixtime';
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Open-Meteo answered ${r.status}`);
  return weatherShape(await r.json());
}

// NEWS_FEEDS in .env: category=url pairs, comma separated, for example
// "tech=https://example.com/tech.rss,sports=https://example.com/sport.rss".
export function newsFeeds(env = process.env) {
  return String(env.NEWS_FEEDS || '').split(',').map(s => s.trim()).filter(Boolean).map(pair => {
    const i = pair.indexOf('=');
    return i > 0 ? { category: pair.slice(0, i).trim().toLowerCase(), url: pair.slice(i + 1).trim() } : null;
  }).filter(f => f && /^[a-z][a-z0-9-]{0,20}$/.test(f.category) && /^https?:\/\//.test(f.url));
}

const unescape = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();

export function parseFeed(xml, source = '') {
  const items = [];
  for (const m of String(xml).matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/g)) {
    const block = m[0];
    const tag = name => unescape((new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(block) || [])[1]);
    const link = tag('link') || (/<link[^>]*href="([^"]+)"/.exec(block) || [])[1] || '';
    const when = Date.parse(tag('pubDate') || tag('published') || tag('updated') || tag('dc:date'));
    const thumb = (/<media:(?:thumbnail|content)[^>]*url="([^"]+)"/.exec(block) || /<enclosure[^>]*url="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i.exec(block) || [])[1] || null;
    const title = tag('title');
    if (title && /^https?:\/\//.test(link)) items.push({ title, url: link, source, thumb, ageMin: Number.isFinite(when) ? Math.max(0, Math.round((Date.now() - when) / 60000)) : null });
  }
  return items;
}

async function fetchNews() {
  const out = {};
  await Promise.all(newsFeeds().map(async f => {
    try {
      const r = await fetch(f.url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'khalfan-kit/1.0 (personal news reader)' } });
      if (!r.ok) return;
      const host = new URL(f.url).hostname.replace(/^www\.|^feeds\./, '');
      out[f.category] = [...(out[f.category] || []), ...parseFeed(await r.text(), host).slice(0, 8)];
    } catch {}
  }));
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.ageMin ?? 1e9) - (b.ageMin ?? 1e9));
  return out;
}

export function createBrief({ data, settings, calendar, postToThread, notify, threadPing, cardInputs = async () => ({}) }) {
  const router = express.Router();
  const FILE = path.join(data, 'brief.json');
  let refreshing = null;

  async function build() {
    const lat = process.env.WEATHER_LAT, lon = process.env.WEATHER_LON;
    const [weather, upNext, news] = await Promise.all([
      lat && lon ? fetchWeather(lat, lon).catch(e => { console.warn('weather failed:', e.message); return null; }) : null,
      calendar.upNext().catch(() => null),
      fetchNews(),
    ]);
    const now = new Date();
    const brief = {
      generatedAt: now.toISOString(),
      localDate: localDate(now.getTime()),
      dateLabel: now.toLocaleDateString('en-GB', { timeZone: timeZone(), weekday: 'long', day: 'numeric', month: 'short' }),
      place: process.env.WEATHER_PLACE || null,
      weather, upNext, ...news, newsGroups: Object.keys(news),
    };
    atomicWriteFileSync(FILE, JSON.stringify(brief, null, 2));
    return brief;
  }
  const read = () => readJsonStore(FILE, null);
  async function refresh() {
    if (refreshing) return refreshing;
    refreshing = build().finally(() => { refreshing = null; threadPing('brief'); });
    return refreshing;
  }

  function summary(b) {
    const bits = [];
    if (b.weather?.temp != null) bits.push(`${b.weather.temp}°${b.weather.desc ? ' ' + b.weather.desc.toLowerCase() : ''}`);
    const today = (b.upNext || []).filter(e => e.date === b.localDate);
    if (b.upNext) bits.push(today.length ? `${today.length} event${today.length === 1 ? '' : 's'} today, first: ${today[0].title}${today[0].at ? ' at ' + today[0].at : ''}` : 'nothing on the calendar today');
    return bits.join(' · ');
  }

  // Once a day at the brief time: build the brief, post a short summary, push it.
  // DAILY_BRIEF=off turns this off (for example when scripts/morning-brief.mjs runs from a timer).
  let lastDay = null;
  const timer = setInterval(async () => {
    if (process.env.DAILY_BRIEF === 'off') return;
    const [h, m] = String(settings().briefTime || '08:00').split(':').map(Number);
    const today = localDate(Date.now());
    if (lastDay === today || localMinutes(Date.now()) < h * 60 + m) return;
    lastDay = today;
    try { await postMorning(); } catch (e) { console.warn('daily brief failed:', e.message); }
  }, 60000);

  // Builds the brief, posts the morning card in the chat and pushes a one-line summary.
  async function postMorning() {
    const b = await refresh();
    const text = summary(b) || 'Your day';
    let card = null;
    try {
      const inputs = await cardInputs();
      card = buildDailyCard({ brief: b, events: await calendar.upNext(1).catch(() => null), ...inputs });
    } catch (e) { console.warn('daily card failed:', e.message); }
    const msg = postToThread(`**Good morning.** ${text}.`, null, { brief: true, ...(card ? { card } : {}) });
    await notify('Your day', text, { kind: 'brief', messageId: msg.id });
    return msg;
  }
  timer.unref?.();
  // Today's brief already passed when the server starts late: do not post it again.
  { const b = read(); if (b?.localDate === localDate(Date.now())) lastDay = b.localDate; }

  router.get('/brief', (req, res) => {
    const b = read();
    if (!b) return res.status(404).json({ error: 'no brief yet', refreshing: !!refreshing });
    res.json({ ...b, refreshing: !!refreshing });
  });
  router.post('/brief/refresh', (req, res) => {
    if (refreshing) return res.json({ ok: true, alreadyRunning: true });
    void refresh().catch(e => console.warn('brief refresh failed:', e.message));
    res.json({ ok: true });
  });
  // Post the morning card now (scripts/morning-brief.mjs and tests use it).
  router.post('/brief/post', async (req, res) => {
    try { res.json({ ok: true, id: (await postMorning()).id }); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });
  return { router, read, refresh, build, summary, postMorning, stop: () => clearInterval(timer) };
}
