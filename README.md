# Khalfan Kit

A self-hosted personal assistant that lives on your own server and in your phone.

- **Chat** with an assistant that runs on the [Claude Agent SDK](https://docs.claude.com/en/api/agent-sdk/overview).
  It can use the shell, read and write files, keep a memory file, and use the
  connectors you add (email, WhatsApp, calendar, health data, and more).
- **For You**: one page per topic (to-do, calendar, weather, server, and any you add),
  with charts and tables from real data.
- **To do**: one task list that you and the assistant share.
- **Push notifications** and a **morning brief**.
- **A polished phone UI**: Material 3 style chat, live "thought bubbles" that show each
  step while the assistant works, photo landing cards and charts on the For You pages,
  a morning card in the chat, reply suggestions, voice notes, dictation and a voice call
  (with an OpenAI key), and a side rail and two-pane layout on fold phones and tablets.
- **A Chats inbox** ready for WhatsApp, email and Teams: plug in a connector that follows
  `docs/connectors/messaging-api.md`.
- Works as a web app (installable PWA, share target) and can be wrapped as an Android app.

It is a starting point, not a finished product. The idea: you clone it, open it in
[Claude Code](https://claude.com/claude-code), and let Claude connect it to your own
accounts with the guides in `docs/connectors/`.

## Quick start

```bash
git clone <this repo> my-assistant
cd my-assistant
npm install
npm run setup     # writes .env with an app token and push keys
claude            # sign in once (or set ANTHROPIC_API_KEY in .env)
npm start         # http://127.0.0.1:3000
```

Then open the folder in Claude Code and say:

> Read CLAUDE.md and set this up for me. Then connect my email and calendar.

## Docs

| File | What it covers |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | Instructions for Claude Code: first run and how to add connectors |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts fit together |
| [docs/UI.md](docs/UI.md) | The app UI: files, layout and rules |
| [docs/TOPICS.md](docs/TOPICS.md) | How to write a For You page |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Reach it from your phone; run it as a service |
| [docs/SECURITY.md](docs/SECURITY.md) | What the agent can do, and how to limit it |
| [docs/connectors/](docs/connectors/) | One guide per service |
| [mobile/README.md](mobile/README.md) | Android app wrapper |

## Requirements
- A Linux or macOS machine that stays on (a home server, a mini PC or a small VPS).
- Node.js 20 or newer.
- A Claude plan or an Anthropic API key.

## Licence
MIT. See [LICENSE](LICENSE). Third-party parts keep their own licences:
- Weather icons by Bas Milius (MIT): `public/icons/weather/LICENSE`.
- Marked (MIT), DOMPurify (Apache 2.0 or MPL 2.0), Mediabunny (MPL 2.0): `public/vendor/`.
- Brand logos from Simple Icons (CC0; the logos are trademarks of their owners): `public/tool-logos.js`.
- Fonts Plus Jakarta Sans and JetBrains Mono (SIL OFL 1.1): `public/fonts/`.
