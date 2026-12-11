# Email (Gmail or any IMAP/SMTP mailbox)

The simplest path is IMAP and SMTP with an app password. No Google Cloud project needed.

## Ask the owner
1. Which mailbox (personal, work, or both). Work mail may need IT approval.
2. For Gmail: turn on 2-Step Verification, then make an app password at
   https://myaccount.google.com/apppasswords. Other providers have a similar page.
3. Put the values in `.env` (ask them to type them in, not into the chat):
   ```
   MAIL_ADDRESS=
   MAIL_APP_PASSWORD=
   MAIL_IMAP_HOST=imap.gmail.com
   MAIL_SMTP_HOST=smtp.gmail.com
   ```

## Build
Option 1, a ready CLI: install [Himalaya](https://github.com/pimalaya/himalaya) and
configure one account. It already has `envelope list`, `message read`, `message send`.

Option 2, a small Python tool `connectors/mail/mail.py` using only the standard
library (`imaplib`, `smtplib`, `email`):
- `search --query TEXT --since YYYY-MM-DD --limit N` (IMAP `X-GM-RAW` on Gmail,
  `SEARCH TEXT` elsewhere) prints `[{uid, from, subject, date, snippet}]`.
- `read --uid N` prints the plain text body (cut to 4,000 characters) and attachment names.
- `attachment --uid N --name FILE --out workspace/uploads/` saves one attachment.
- `draft --to A --subject S --body-file F` prints the draft only.
- `send --to A --subject S --body-file F [--reply-uid N]` sends. Reply sets
  `In-Reply-To` and `References` so the thread stays together.
- Open IMAP folders read-only (`select(..., readonly=True)`) so reading does not mark
  mail as read.

## Persona line
```
- Email: python3 ../connectors/mail/mail.py search|read|attachment (read). draft, then send only after the owner says "send".
```

## Useful extras
- A timer every 15 minutes that finds new important mail and adds tasks or a push.
  Let Claude judge importance with a short prompt, and keep a list of senders that
  always matter.
- Mail in the app's Chat tab: map `mail.py` to the `/api/comms/*` routes (account `gmail`
  or `work`) as described in [messaging-api.md](messaging-api.md).
- Tasks from mail: add the ones that need the owner with `POST /api/action-items`
  (they show under "Needs you").

## Test
1. `mail.py search --query "" --limit 3` shows the newest three.
2. Ask in chat: "What was the last email from <a real sender>?" and compare.
3. Send a test only to the owner's own address.
