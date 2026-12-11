# Bank and service SMS (Android)

Bank card alerts by SMS make a good spending page.

## Options
1. **An SMS forwarder app** (several exist on F-Droid and Play) that posts each SMS to a
   URL. Point it at a route you add, `POST /api/sms` (token protected), and filter to
   the bank senders the owner names.
2. **The Capacitor app** (mobile/README.md) with an SMS plugin and the `RECEIVE_SMS`
   permission. Play Store rules limit this permission; a side-loaded APK is fine for
   personal use.

## Build
- `POST /api/sms { from, body, at }` saves to `data/sms.json`.
- A parser per bank: amount, currency, merchant, card, balance. Keep the raw text too.
  Write tests with made-up messages in the bank's format, never real ones.
- A Spending topic (docs/TOPICS.md): spend per day (bars), top merchants (list), this month vs
  last month (stats).

## Privacy
SMS can contain one-time codes. Drop messages that look like codes, and never put
codes in the chat, the memory or a push.
