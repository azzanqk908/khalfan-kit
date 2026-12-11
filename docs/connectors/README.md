# Connectors

A connector lets the chat agent read from (and sometimes act in) an outside service.
Each guide here is written for Claude Code: it lists what to ask the owner, what to
build, and how to test.

| Guide | Service | Difficulty |
| --- | --- | --- |
| [_pattern.md](_pattern.md) | How every connector is built (read this first) | |
| [messaging-api.md](messaging-api.md) | The routes behind the app's Chat inbox (WhatsApp, email, Teams) | reference |
| [calendar.md](calendar.md) | Google, Outlook or iCloud calendar | easy |
| [push.md](push.md) | Web Push notifications | easy |
| [email.md](email.md) | Gmail or any IMAP/SMTP mailbox | easy |
| [microsoft-365.md](microsoft-365.md) | Outlook mail, calendar and Teams (Microsoft Graph) | medium |
| [whatsapp.md](whatsapp.md) | WhatsApp through a WhatsApp Web bridge | medium |
| [telegram.md](telegram.md) | A Telegram bot as a second chat channel | easy |
| [health.md](health.md) | Garmin, Strava or Apple Health data | medium |
| [voice.md](voice.md) | Voice notes to text, and text to speech | medium |
| [browser.md](browser.md) | Sites with no API, through a signed-in browser | hard |
| [sms-forward.md](sms-forward.md) | Bank and service SMS from an Android phone | medium |

Start with calendar, push and email. They give the most value for the least work.
