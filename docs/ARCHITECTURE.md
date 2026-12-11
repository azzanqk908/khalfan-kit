# Architecture

```
 phone / browser                     your server
 ┌─────────────┐   HTTPS (tunnel)   ┌───────────────────────────────────────────────┐
 │ public/     │ ─────────────────▶ │ server.js → lib/app.js (Express)               │
 │  index.html │   /api/* + token   │  ├─ /api/chat ─────▶ Claude Agent SDK           │
 │  field-notes│ ◀── SSE events ─── │  │                   cwd = workspace/           │
 │  m3-kit ... │ ◀── Web Push ───── │  │                   reads CLAUDE.md, MEMORY.md │
 │  sw.js      │                    │  ├─ /api/you ──────▶ lib/topics.js + sources.js │
 └─────────────┘                    │  ├─ /api/action-items, /reminders, /todos       │
                                    │  ├─ /api/brief ────▶ weather, calendar, news    │
                                    │  ├─ /api/comms/* ──▶ messaging connector (stub) │
                                    │  ├─ /api/notify ◀─── timers, other programs     │
                                    │  └─ data/ (json stores, git-ignored)            │
                                    │ connectors/<name>/ (scripts the agent runs)     │
                                    └───────────────────────────────────────────────┘
```

## The chat turn
1. The app posts `{ conversationId: "main", text, files, replyTo }` to `POST /api/chat`.
   The server saves the message and answers `{ ok, runId, id }`. When a turn is already
   running, the message is queued (`queued: true`) and answered after it.
2. The app opens `GET /api/chat/stream/main?since=N` (server-sent events). A reconnect
   replays every event from `N`, so leaving the app never loses a turn.
3. `runAgent()` in `lib/chat.js` calls the Agent SDK `query()` with `cwd: workspace/`.
   Claude loads `workspace/CLAUDE.md` (persona, rules, the app API, connectors). The server
   adds the local time and names; when a new backend session starts, it also adds
   `workspace/MEMORY.md` and the last messages.
4. While Claude works, `lib/thought-bubbles.js` turns the stream into short events the app
   draws as glass step tiles around an orb:
   - `tool {name, word}`: a step started (`word` such as "Gmail" or "Postgres" picks the logo),
   - `tool-detail {name, detail}`: what the step does ("Searching your mail"),
   - `note {text}`: the agent's own short note between steps.
   A shell command itself is never shown, only what it does.
5. At the end the server sends `delta {text}` with the final answer, saves it with the list
   of steps, and sends `done`. If nobody watched the stream, the answer is pushed.
6. The SDK session id is kept, so the next turn resumes the same context. Past
   `CONTEXT_BUDGET` tokens a new session starts; the memory file carries the lasting facts.
7. `POST /api/chat/stop/main` stops a turn (only on the owner's tap). Finished steps stay done.

## API overview
| Area | Routes |
| --- | --- |
| Sign-in | `GET /login`, `POST /api/login`, `POST /api/logout` (cookie `kk_token`; or header `Authorization: Bearer <APP_TOKEN>`) |
| Chat | `POST /api/chat`, `GET /api/chat/run/:convId`, `GET /api/chat/stream/:convId`, `POST /api/chat/stop/:convId`, `GET /api/chat/suggestions/:convId` (reply chips) |
| Conversations | `GET/POST /api/conversations`, `GET/DELETE /api/conversations/:id` (`?limit=&before=&around=` pages), `PUT /api/conversations/:id/messages/:messageId/reaction` |
| Thread | `GET /api/thread/stream` (pings when the assistant posts), `POST /api/thread/message` (the assistant posts on its own), `GET /api/notification-target` |
| Files | `POST /api/upload` (images, documents, voice notes; voice notes come back as text), `GET /uploads/<file>`, `POST /share` and `GET /api/share/pending` (Android share sheet) |
| For You | `GET /api/you`, `POST /api/you/:id/visit`, `POST /api/you/:id/archive` |
| Tasks | `/api/action-items` (`GET`, `GET /needs`, `POST`, `PATCH /:id` with undo), `/api/todos`, `/api/reminders` (and `POST /dictate`), `/api/tasks` (scheduled shell jobs) |
| Brief | `GET /api/brief`, `POST /api/brief/refresh` |
| Push | `GET /api/push/key`, `POST /api/push/subscribe`, `POST /api/push/test`, `POST /api/push/ack`, `POST /api/device/fcm`, `POST /api/notifications/:id/open`, `POST /api/notify` |
| Server | `GET /api/dashboard`, `GET /api/dashboard/rt` |
| Voice | `POST /api/voice/session` (live dictation token), `/api/live/*` (voice call); both need `OPENAI_API_KEY` |
| Settings | `GET/POST /api/settings`, `GET /config.js` (names, currency and time zone for the browser) |
| Messaging | `/api/comms/*`, see `docs/connectors/messaging-api.md` |
| App extras | `POST /api/location` (place reminders), `POST /api/client-diag`, `POST /api/client-window` |

## Stores (all in `data/`, written atomically with a `.bak` copy)
- `conversations.json`: the chat threads and the SDK session id.
- `action-items.json`: the To do list. `todos.json`, `reminders.json`, `tasks.json`.
- `topics.json`: the For You layout and visits. `brief.json`: the latest brief.
- `settings.json`, `push-subs.json`, `fcm-tokens.json`, `notifications.json` (the last 500 notices).

## Notifications
`notifyAll()` in `lib/push.js` logs every notice and sends Web Push (and FCM when set up).
Replies and reminders always go through. Anything the assistant starts itself follows the
Proactive switch and quiet hours, unless it is marked critical. Every push opens on what it is
about: its chat message, its For You topic, or a copy of the notice posted in the chat.

## Ideas to grow it
- Connect messaging accounts to the Chat inbox (`docs/connectors/messaging-api.md`), and let a
  timer turn messages that need the owner into tasks under "Needs you".
- A checker that closes a task only when it finds proof (a sent reply, a forwarded file).
- Health and running pages from a watch (`docs/connectors/health.md`).
- Spending from bank SMS or exports (`docs/connectors/sms-forward.md`).
- An Android home widget that shows the next event and the top task (`mobile/README.md`).
- Long jobs: when a chat turn runs out of time, hand the work to a background Claude Code
  session that replies in the thread later (`POST /api/thread/message`).
