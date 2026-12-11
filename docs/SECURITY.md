# Security

The chat agent is Claude with a shell on your server. Treat the app like an SSH login.

## Access
- Every `/api` route needs `APP_TOKEN` (header or cookie). Keep it long and secret.
  `npm run setup` makes a random one.
- Without `APP_TOKEN`, only direct requests from the same machine work.
- Put HTTPS in front (docs/DEPLOY.md). Add Cloudflare Access or Tailscale for a
  second lock if you can.

## What the agent may do
`PERMISSION_MODE` in `.env` is passed to the Agent SDK:
- `auto` (default): the agent runs tools without asking. Good for a personal server
  that only you use. The SDK still blocks some risky actions.
- `acceptEdits`: file edits are allowed; other tools need a rule.
- `default`: tools need rules in `workspace/.claude/settings.json`.

To allow or deny specific tools, add `workspace/.claude/settings.json`, for example:
```json
{ "permissions": {
    "deny": ["Bash(rm -rf:*)", "Bash(sudo:*)", "Read(../.env)"],
    "allow": ["Bash(curl:*)", "Bash(python3 ../connectors/*)"] } }
```

## Run it as its own user (stronger)
Make a Linux user just for the assistant, give it only the folders it needs, and run
the service as that user. Then a mistake by the agent cannot touch your other files.

## Secrets
- `.env`, `data/` and `connectors/*/state/` are git-ignored. Check `git status`
  before each commit.
- The agent sees the environment of the server (including `APP_TOKEN`, so it can
  call the task API). Do not keep secrets the agent should not use in that environment.
- Messages to other people always need your "send" in the chat (rule in
  `workspace/CLAUDE.md`). Keep that rule.

## Prompt injection
Emails, web pages and messages can contain text that tries to give the agent orders.
Keep the "draft first, send on approval" rule, and keep read and send commands
separate in each connector.
