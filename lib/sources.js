// Collects every For You source in one object (see lib/topics.js for the shape). Each source
// that has no data says so with state 'failed' and an empty note; nothing is invented.
import { actionView } from './action-items.js';
import { tasksOverviewSource } from './tasks-sources.js';
import { calendarSources } from './calendar-sources.js';
import { serverDetail } from './servers-sources.js';

const metric = (label, value, unit = '', note = '') => ({ label, value: value ?? null, unit, note });
const record = (title, detail = '', value = '', extra = {}) => ({ title, detail, value, ...extra });

export async function collectSources({ brief, calendar, actions, reminders, serverStats, chatStats, assistant = 'Assistant' }) {
  const now = new Date().toISOString(), sources = {};
  const add = (id, kind, label, data, at, options = {}) => {
    sources[id] = { kind, label, data, at: at || null, state: data == null ? 'failed' : (at && Date.now() - Date.parse(at) > 36 * 3600000 ? 'stale' : 'ready'), ...options };
  };
  const [cal, dash, rt] = await Promise.all([
    calendar.snapshot().catch(() => null),
    serverStats.dashboard().catch(() => null),
    serverStats.rtView(false).catch(() => null),
  ]);
  const b = brief.read() || {};

  // Tasks
  const items = actions.items(), ranked = actionView(items);
  const scan = { status: 'idle', lastSuccessAt: null };
  add('tasks.actions', 'records', 'Your tasks', ranked, now, { scan, attention: ranked.some(t => t.displayStatus === 'open'), empty: 'Nothing needs you. Add a task from a message, or ask the assistant to add one.' });
  sources['tasks.overview'] = tasksOverviewSource(items, ranked, scan);
  const rem = reminders.reminders().filter(r => !r.fired), todos = reminders.todos(), jobs = reminders.tasks();
  add('tasks.reminders', 'records', 'Reminders', rem.map(r => record(r.text, r.at || (r.loc ? r.loc.label : 'Reminder'), '', { id: r.id, action: 'reminder', at: r.at, detailData: r })), now, { attention: rem.length > 0, empty: 'No reminders.' });
  add('tasks.todos', 'records', 'To-dos', todos.map(t => record(t.text, t.done ? 'Done' : 'To do', '', { id: t.id, action: 'todo', detailData: t })), now, { attention: todos.some(t => !t.done), empty: 'No to-dos.' });
  add('tasks.work', 'records', `${assistant} background work`, jobs.slice(-30).reverse().map(t => record(t.title, t.status || '', '', { detailData: { ...t, command: undefined } })), now, { empty: 'No background jobs.' });

  // Calendar
  Object.assign(sources, calendarSources(cal));

  // Weather
  const w = b.weather, wx = { weather: w, place: b.place || null, tz: w?.tz || 'UTC' };
  const noWeather = { empty: 'Weather is not set up: put WEATHER_LAT and WEATHER_LON in .env.' };
  add('weather.current', 'metrics', 'Open-Meteo', w ? [metric('Temperature', w.temp, '°C', w.desc || ''), metric('Feels like', w.feels, '°C'), metric('Wind', w.wind, 'km/h'), metric('UV index', w.uv, '')] : null, w?.updatedAt || b.generatedAt, { ...wx, ...(w ? {} : noWeather) });
  add('weather.hourly', 'series', 'Open-Meteo', w?.hourly?.map(h => ({ ...h, label: h.at, value: h.temp })), w?.updatedAt, wx);
  add('weather.forecast', 'records', 'Open-Meteo', w?.daily?.map(d => ({ ...d, title: d.date || '', detailData: d })), w?.updatedAt, wx);
  add('weather.details', 'metrics', 'Open-Meteo', w ? [metric('Humidity', w.humidity, '%'), metric('Pressure', w.pressure, 'hPa'), metric('Visibility', w.visibility == null ? null : w.visibility / 1000, 'km'), metric('Cloud cover', w.cloudCover, '%')] : null, w?.updatedAt, wx);

  // News
  const groups = (b.newsGroups || []).map(id => ({ id, label: id[0].toUpperCase() + id.slice(1) }));
  add('news.headlines', 'records', 'News sources', groups.length ? groups.flatMap(({ id }) => (b[id] || []).map(n => record(n.title, n.source || '', '', { url: n.url, category: id, imageUrl: n.thumb || null, ageMin: n.ageMin ?? null }))) : null,
    b.generatedAt, { groups, ...(groups.length ? {} : { empty: 'No news feeds are set: put NEWS_FEEDS in .env.' }) });

  // Servers
  add('servers.system', 'metrics', dash?.server?.host || 'Server', dash ? [metric('Load avg (1 min)', dash.server?.load?.[0], '', dash.server?.cores + ' cores'), metric('Memory total', rt?.memTotal ? Math.round(rt.memTotal / 1073741824 * 10) / 10 : null, 'GB'), metric('CPU temp', dash.server?.temp, '°C'), metric('Containers', dash.server?.docker)] : null,
    dash?.at ? new Date(dash.at).toISOString() : null, { ...serverDetail(dash, rt) });
  add('servers.live', 'series', 'Live server measurements', rt?.samples, rt?.samples?.at(-1)?.t ? new Date(rt.samples.at(-1).t).toISOString() : null, { telemetry: rt, state: rt ? 'ready' : 'failed' });
  add('servers.disks', 'records', 'Server disks', dash?.server?.disks?.map(d => record(d.label, d.path, Math.round(d.used / d.total * 100) + '% used', { detailData: d })), now, { attention: dash?.server?.disks?.some(d => d.used / d.total > 0.9) });
  const use = chatStats();
  add('servers.usage', 'records', 'Assistant use', [record(`${assistant} today`, 'Your messages', String(use?.today?.user ?? 0))], now, { activity: use?.perDay });

  return sources;
}
