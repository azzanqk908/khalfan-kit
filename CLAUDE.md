# Instructions for Claude Code

You are helping the owner of this copy set up and extend a self-hosted personal
assistant. Read this file first, then `docs/ARCHITECTURE.md`. Work step by step,
and check each step before you start the next one.

## What this repo is
- `server.js`: loads `.env` and starts the app built in `lib/app.js` (one Express server).
- `lib/`: the server parts.
  - `chat.js`: the chat thread and each turn on the Claude Agent SDK (`runAgent`), with the
    live step events the app shows (`lib/thought-bubbles.js`), uploads, reply chips.
  - `topics.js` and `sources.js`: the For You pages (`GET /api/you`). `docs/TOPICS.md` explains them.
  - `action-items.js`: the To do and "Needs you" list (one store; the app and the agent share it).
  - `reminders.js`: reminders, quick to-dos and scheduled background jobs.
  - `brief.js`, `calendar.js`: the daily brief (weather, calendar, news).
  - `push.js`: Web Push (and optional FCM) notifications, `POST /api/notify`.
  - `server-stats.js`: the Servers page. `live-voice.js`, `live-dictation.js`: voice (OpenAI key).
  - `comms-stub.js`: the empty Chat inbox until a messaging connector exists
    (`docs/connectors/messaging-api.md`).
- `public/`: the app UI (no build step). `docs/UI.md` describes it.
- `workspace/`: the chat agent's home folder. `workspace/CLAUDE.md` is the chat
  persona, rules and the app API it may call. `workspace/MEMORY.md` is its long-term
  memory (git-ignored).
- `scripts/`: `setup.mjs` (first `.env`), `morning-brief.mjs` (an optional brief written by Claude).
- `systemd/`: user service and timer templates.
- `docs/connectors/`: one guide per outside service (email, WhatsApp, calendar,
  push, health, and so on). Each guide says what to ask the owner, what to build,
  and how to test it.
- `mobile/`: how to wrap the web app as an Android app with Capacitor.

## First run (do this in order)
1. Check Node 20 or newer: `node -v`.
2. `npm install`
3. `npm run setup` (writes `.env` with a new `APP_TOKEN` and push keys).
4. Ask the owner for: their first name, the assistant's name, their time zone,
   and their city (for weather). Write them into `.env`.
5. Claude sign-in for the chat agent: either the owner runs `claude` once and signs in
   (uses their Claude plan), or they put an `ANTHROPIC_API_KEY` in `.env`. Ask which.
6. `npm start`, then open `http://127.0.0.1:3000` and sign in with `APP_TOKEN`.
7. Send "hello" in the chat and check that a reply comes back.
8. `npm test`
9. To use it from the phone, follow `docs/DEPLOY.md` (tunnel plus HTTPS).
10. To keep it running, install the systemd units: `docs/DEPLOY.md`, section "Run as a service".

## How to add a connector
1. Open the guide in `docs/connectors/` for that service. If there is no guide,
   follow `docs/connectors/_pattern.md`.
2. Ask the owner only for what the guide lists (an account choice, a sign-in, an
   app password). Never ask them to paste a secret into the chat log if a file or
   a sign-in page works. Put secrets in `.env` or a file under `connectors/<name>/state/`
   (git-ignored), with mode 600.
3. Build the connector as a small script or module under `connectors/<name>/`.
   Read-only commands first. Commands that send or change things come second and
   always need the owner's "send" in chat.
4. Add one line for it in `workspace/CLAUDE.md` under "Connectors", so the chat agent
   knows the command.
5. If it has data worth seeing, add a For You topic (`docs/TOPICS.md`). If it is a
   messaging account, plug it into the Chat inbox (`docs/connectors/messaging-api.md`).
6. Test with real data, and check the result in the app at phone width.
7. Restart the server after `server.js` or `lib/` changes.

## Rules for you
- Never commit `.env`, `data/`, `workspace/MEMORY.md`, sessions, tokens or keystores.
  `.gitignore` covers them; check `git status` before each commit.
- Never put the owner's personal data (names of family, phone numbers, addresses,
  messages) in code, tests or docs. Tests use made-up data.
- No invented sample values in the For You pages. Missing data shows as missing.
- Messages to other people always wait for the owner's approval.
- Keep `server.js` small. Put new features in `lib/` and connectors in `connectors/`.
- Run `npm test` after server changes. Tests boot the app with a fake Agent SDK.
