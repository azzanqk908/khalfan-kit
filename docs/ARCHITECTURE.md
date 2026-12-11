# Architecture

```
 phone / browser                     your server
 ┌─────────────┐   HTTPS (tunnel)   ┌──────────────────────────────────────────┐
 │ public/     │ ─────────────────▶ │ server.js (Express)                       │
 │  index.html │   /api/* + token   │  ├─ /api/chat ──▶ Claude Agent SDK         │
 │  app.js     │ ◀── SSE events ─── │  │                cwd = workspace/        │
 │  sw.js      │ ◀── Web Push ───── │  │                reads CLAUDE.md, MEMORY │
 └─────────────┘                    │  ├─ /api/topics ─▶ lib/topics/*.js         │
                                    │  ├─ /api/tasks ──▶ lib/tasks.js            │
                                    │  ├─ /api/notify ◀─ timers, other programs  │
                                    │  └─ data/ (json stores, git-ignored)       │
                                    │ connectors/<name>/ (scripts the agent runs)│
                                    └──────────────────────────────────────────┘
```

## The chat turn
1. The app posts `{ text, attachments }` to `POST /api/chat`. The server saves the
   message and returns a `runId`.
2. The app opens `GET /api/chat/<runId>/events` (server-sent events).
3. `runAgent()` calls the Agent SDK `query()` with `cwd: workspace/`. Claude loads
   `workspace/CLAUDE.md` (persona and connector list). The server adds the date,
   the names and `workspace/MEMORY.md` to the prompt.
4. While Claude works, the server sends `tool` events (one per tool call). The app
   shows them as steps, so the owner sees what is happening.
5. At the end the server saves the reply and sends `message`, then `done`.
6. The SDK session id is kept, so the next turn resumes the same context. When the
   context grows past `CONTEXT_BUDGET` tokens, a new session starts; the memory file
   carries the lasting facts.

## Stores (all in `data/`, written atomically with a `.bak` copy)
- `conversation.json`: the chat thread and the SDK session id.
- `tasks.json`: the to-do list.
- `settings.json`: app settings.
- `push-subscriptions.json`: browsers and phones that get pushes.

## For You topics
`lib/topics.js` loads every `lib/topics/*.js` file. Each topic is hidden until its
settings exist. Results are cached for the topic's `ttl`. See `docs/TOPICS.md`.

## Pushes
`POST /api/notify` sends a Web Push to every subscribed device, except in quiet
hours (unless `urgent: true`). With `toChat: true` the text also goes into the chat.
Any program on the server can use it, for example a backup script or a timer.

## Ideas to grow it
Build them as connectors or topics when the owner wants them:
- Messaging inbox (WhatsApp, email, Teams) inside the app, with drafts the owner approves.
- A "Needs you" list: the agent reads new messages and adds tasks; a checker closes a
  task only when it finds proof (a sent reply, a forwarded file).
- Health and running pages from a watch export (Garmin, Apple Health, Strava).
- School pages for children's homework from the school's parent app.
- Spending from bank SMS or bank exports.
- A home widget on Android that shows the next event and the top task.
- Live voice chat with a speech-to-text and text-to-speech service.
- Long jobs: when a chat turn runs out of time, hand the work to a background
  Claude Code session that replies in the thread later.
