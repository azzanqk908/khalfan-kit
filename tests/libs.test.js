// Unit checks for the pure parts, with made-up data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bashSteps, bubbleTracker, noteText } from '../lib/thought-bubbles.js';
import { calendarSources } from '../lib/calendar-sources.js';
import { weatherShape, parseFeed } from '../lib/brief.js';
import { actionView } from '../lib/action-items.js';
import { dayStart, localDate } from '../lib/time.js';
import { noticeTarget } from '../lib/notices.js';
import { withEarlierText } from '../lib/chat.js';

test('thought bubbles describe commands without showing them', () => {
  assert.deepEqual(bashSteps('docker exec db psql -c "select 1"'), [{ word: 'Postgres', detail: 'Querying the database' }]);
  assert.equal(bashSteps('python3 ../connectors/mail/mail.py search --query invoice')[0].word, 'Gmail');
  assert.equal(bashSteps('ls -la')[0].word, 'Files');
  assert.equal(noteText('I will check what the user asked.'), 'I will check what you asked.');
  const t = bubbleTracker();
  t.feed({ type: 'content_block_start', index: 0, content_block: { type: 'tool_use', name: 'WebSearch' } });
  t.feed({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"query":"weather tomorrow"}' } });
  assert.deepEqual(t.feed({ type: 'content_block_stop', index: 0 }), [['tool-detail', { name: 'WebSearch', detail: 'weather tomorrow' }]]);
});

test('calendar sources find the next meeting and overlaps in the local zone', () => {
  const tz = 'Europe/London', now = Date.parse('2026-03-02T08:00:00Z');
  const at = (d, h, m = 0) => dayStart(d, tz) + (h * 60 + m) * 60000;
  const events = [
    { id: 'a', title: 'Planning', start: at('2026-03-02', 10), end: at('2026-03-02', 11), allDay: false, location: 'Room 1', source: 'ics' },
    { id: 'b', title: 'Design review', start: at('2026-03-02', 10, 30), end: at('2026-03-02', 11, 30), allDay: false, location: 'Room 2', source: 'ics' },
    { id: 'c', title: 'Holiday', start: dayStart('2026-03-04', tz), end: dayStart('2026-03-05', tz), allDay: true, location: '', source: 'ics' },
  ];
  const s = calendarSources({ events, updatedAt: new Date(now).toISOString(), configured: true }, now, tz);
  assert.equal(s['calendar.next'].next.title, 'Planning');
  assert.equal(s['calendar.next'].clashes.length, 1);
  assert.equal(s['calendar.load'].data[0].minutes, 90);
  assert.deepEqual(s['calendar.load'].data[2].allDay, ['Holiday']);
  assert.equal(localDate(now, tz), '2026-03-02');
  assert.equal(calendarSources({ events: null, configured: false }, now, tz)['calendar.next'].state, 'failed');
});

test('weather and news parsing', () => {
  const now = Date.parse('2026-05-01T09:20:00Z'), h = Math.floor(now / 3600000) * 3600;
  const w = weatherShape({ timezone: 'UTC', current: { temperature_2m: 21.6, apparent_temperature: 20.2, weather_code: 2, wind_speed_10m: 11.4 },
    hourly: { time: [h - 3600, h, h + 3600], temperature_2m: [19, 20, 22] }, daily: { time: [h], temperature_2m_max: [24.4], temperature_2m_min: [14.5], uv_index_max: [5.2] } }, now);
  assert.equal(w.temp, 22); assert.equal(w.desc, 'Partly cloudy'); assert.equal(w.hourly.length, 2); assert.equal(w.hi, 24); assert.equal(w.uv, 5);
  const items = parseFeed('<rss><channel><item><title>Rain &amp; wind</title><link>https://news.example.com/a</link><media:thumbnail url="https://img.example.com/a.jpg"/></item></channel></rss>', 'example.com');
  assert.deepEqual(items[0], { title: 'Rain & wind', url: 'https://news.example.com/a', source: 'example.com', thumb: 'https://img.example.com/a.jpg', ageMin: null });
});

test('To do keeps the short list and queues the rest', () => {
  const now = Date.now(), items = {};
  for (let i = 0; i < 12; i++) items['t' + i] = { id: 't' + i, title: 'Task ' + i, status: 'open', account: 'app', importance: 'high', createdAt: now - i * 1000 };
  items.low = { id: 'low', title: 'Maybe later', status: 'open', account: 'app', importance: 'low', createdAt: now };
  const view = actionView(items, now);
  assert.equal(view.filter(t => t.displayStatus === 'open').length, 10);
  assert.equal(view.find(t => t.id === 'low').displayStatus, 'later');
});

test('notices and answers', () => {
  assert.deepEqual(noticeTarget({ messageId: 'x' }), { route: 'chat' });
  assert.deepEqual(noticeTarget({ kind: 'alert' }), { route: 'topic', topic: 'servers' });
  assert.deepEqual(noticeTarget({ kind: 'other' }), { route: 'post' });
  const long = 'A finding. '.repeat(30);
  assert.equal(withEarlierText('The findings are above.', [long, 'The findings are above.']), long.trim() + '\n\nThe findings are above.');
});
