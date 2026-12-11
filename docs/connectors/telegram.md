# Telegram bot (second chat channel)

Lets the owner talk to the assistant from Telegram as well as the app.

## Ask the owner
1. To open @BotFather in Telegram, send `/newbot`, and put the token in `.env` as
   `TELEGRAM_BOT_TOKEN`.
2. To send any message to the new bot, so you can read their chat id.

## Build
`connectors/telegram/bot.mjs`, a service that long-polls `getUpdates`:
- Accept messages only from `TELEGRAM_OWNER_ID` (set after step 2). Ignore all others.
- For each message, call the local app: `POST /api/chat` with the text, then read
  `GET /api/chat/<runId>/events` until `message`, and reply with `sendMessage`.
- So the app and Telegram share one thread and one memory.

## Test
Send "what is on my list?" in Telegram. The answer must match the app's To do page.
