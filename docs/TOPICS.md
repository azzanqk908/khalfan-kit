# For You topics

The For You tab shows one page per topic. The app gets everything in one call:

```
GET /api/you  ->  { version, topics, meta, sources }
```

- `topics`: the layout. Each topic is `{ id, name, sections: [{ source, component, title }] }`.
- `sources`: the data. Each key such as `weather.current` is
  `{ kind, label, data, at, state, ...options }`.
- `meta`: visit times and archive flags per topic (the app sends `POST /api/you/<id>/visit`
  and `POST /api/you/<id>/archive`).

The default layout is `DEFAULT_TOPICS` in `lib/topics.js`; it is copied into `data/topics.json`
on first start. The sources are built in `lib/sources.js` and cached for 60 seconds
(`?fresh=1` skips the cache). A change to tasks, to-dos or reminders clears the cache.

## Source kinds and components

| kind | `data` | components that can draw it |
| --- | --- | --- |
| `metrics` | `[{ label, value, unit, note }]` | `hero`, `metrics` |
| `series` | `[{ label, value, ... }]` | `line`, `bars` |
| `records` | `[{ title, detail, value, at?, url?, detailData? }]` | `list`, `timeline` |
| `text` | a string | `document` |

`state` is `ready`, `stale` (older than 36 hours) or `failed` (no data). A source that is not
set up keeps `data: null` and puts the reason in `empty`, for example
`'Weather is not set up: put WEATHER_LAT and WEATHER_LON in .env.'`. Never put made-up values in
`data`: the page then says plainly what is missing.

Extra fields next to `data` are options for the richer views. For example `calendar.next`
carries `next`, `today`, `week` and `clashes`, which `public/calendar-topic.js` draws.

## The built-in topics

| Topic | Sources | Data comes from |
| --- | --- | --- |
| Tasks | `tasks.actions`, `tasks.overview`, `tasks.todos`, `tasks.reminders`, `tasks.work` | `lib/action-items.js`, `lib/reminders.js` |
| Calendar | `calendar.next`, `calendar.week`, `calendar.load` | iCal addresses (`lib/calendar.js`) |
| Weather | `weather.current`, `weather.hourly`, `weather.forecast`, `weather.details` | Open-Meteo, in the daily brief (`lib/brief.js`) |
| News | `news.headlines` | RSS feeds in `NEWS_FEEDS`, in the daily brief |
| Servers | `servers.system`, `servers.live`, `servers.disks`, `servers.usage` | `lib/server-stats.js` |

## Add a topic

1. **Get the data.** If it is slow (an outside API, a browser script), let a timer write
   `data/<topic>.json` and read that file. Keep the reading in a small function, for example
   `lib/<topic>-sources.js`, that returns `{ "<topic>.<name>": source }`.
2. **Add the sources** in `collectSources()` in `lib/sources.js`:
   ```js
   const spend = readJson(path.join(dataDir, 'spending.json'));
   add('spending.month', 'metrics', 'Bank messages', spend ? [metric('This month', spend.total, 'USD')] : null, spend?.updatedAt,
     { empty: 'No bank messages yet. See docs/connectors/sms-forward.md.' });
   add('spending.history', 'series', 'Bank messages', spend?.months.map(m => ({ label: m.month, value: m.total })), spend?.updatedAt);
   ```
3. **Add the layout** to `DEFAULT_TOPICS` in `lib/topics.js`:
   `['spending', 'Spending', [section('spending.month', 'hero', 'This month'), section('spending.history', 'bars', 'Last six months')]]`.
   An existing `data/topics.json` keeps its old layout: add the topic there too, or delete the
   file to start from the defaults (visit counts are lost).
4. **Optional richer view.** A topic plugin in `public/<topic>-topic.js` can draw the topic its
   own way with the chart kit (`public/viz-kit.js`); see `public/tasks-topic.js`. A landing photo
   for the top card goes in `public/hero/<topic>.webp` (see `docs/UI.md`).
5. Restart the server, open the topic at phone width in light and dark mode, and check the
   numbers against the source.

## Good pages
- Lead with history (a chart of the last weeks), not only today's number.
- Each chart has a table twin for screen readers (viz-kit adds it).
- Do not use colour alone for meaning; put the meaning in words too.
- Show when the data was last updated (`at`).
