# Instructions for Claude Code

You are helping the owner of this copy set up and extend a self-hosted personal
assistant. Read this file first, then `docs/ARCHITECTURE.md`. Work step by step,
and check each step before you start the next one.

## What this repo is
- `server.js`: one Express server. It serves the web app in `public/`, the API
  under `/api`, and runs each chat turn on the Claude Agent SDK (`runAgent`).
- `workspace/`: the chat agent's home folder. `workspace/CLAUDE.md` is the chat
  persona and rules. `workspace/MEMORY.md` is its long-term memory (git-ignored).
- `lib/topics/`: one file per For You page. `docs/TOPICS.md` explains the format.
- `lib/tasks.js`: the to-do list store (one store; the app and the agent share it).
- `scripts/`: `setup.mjs` (first `.env`), `morning-brief.mjs` (daily push).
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
5. If it has data worth seeing, add a topic file in `lib/topics/`.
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
