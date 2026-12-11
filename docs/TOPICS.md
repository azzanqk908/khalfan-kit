# For You topics

Each file in `lib/topics/` is one page. Copy `lib/topics/_template.js` to start.
Files whose names start with `_` are not loaded.

## The topic object

```js
export default {
  id: 'spending',          // URL-safe, unique
  title: 'Spending',
  icon: 'wallet',          // free text for now
  order: 30,               // lower comes first
  ttl: 600,                // cache seconds
  enabled: env => Boolean(env.BANK_EXPORT_DIR),   // hidden until set up
  async load({ env, data, tasks }) {               // data = path of data/
    return { summary: 'One line for the grid', cards: [ /* see below */ ] };
  },
};
```

Throw an `Error` when the source fails. The app shows "Could not load" and the
message. Never return made-up numbers.

## Card types

| type | fields | shows |
| --- | --- | --- |
| `hero` | `icon` (image URL), `value`, `title`, `meta` | one big number with a picture |
| `stats` | `title?`, `items: [{ label, value, tone? }]` | a row of numbers |
| `bars` | `title`, `series: [{ label, value }]` | a bar chart plus a hidden table |
| `line` | `title`, `series: [{ label, value }]` | a line chart plus a hidden table |
| `list` | `title`, `empty?`, `items: [{ title, meta?, sub?, tone? }]` | rows |
| `note` | `title?`, `text` | a paragraph |

`tone` is `ok`, `warn` or `bad`. Do not use colour alone for meaning: put the
meaning in the label or meta text too (some people are colour blind).

To add a new card type, add a `case` in `public/viz.js` and a row to this table.

## Good pages
- Lead with history (a chart of the last weeks), not only today's number.
- Each chart has a table twin (the renderer adds it for you).
- Show when the data was last updated. The app adds "Updated hh:mm".
- Keep heavy work out of `load()`: if the source is slow, run a timer script that
  writes `data/<topic>.json`, and make `load()` read that file.
