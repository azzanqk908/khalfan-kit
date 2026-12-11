# Push notifications

Built in. `npm run setup` makes the VAPID keys in `.env`.

## Steps
1. HTTPS is required (docs/DEPLOY.md). `localhost` also works for a test.
2. In the app: Settings, "Turn on notifications", allow.
3. Test from the server:
   ```bash
   source .env
   curl -s -X POST http://127.0.0.1:$PORT/api/notify \
     -H "Authorization: Bearer $APP_TOKEN" -H 'Content-Type: application/json' \
     -d '{"title":"Test","body":"Hello from the server","urgent":true}'
   ```
   The answer shows `{"sent":1}` when one device got it.

## Payload
`{ title, body, url, urgent, toChat }`
- `url`: the page the tap opens, for example `/#tasks`. Each push should open the
  thing it is about, not a random page.
- `urgent: true` ignores quiet hours.
- `toChat: true` also puts the text in the chat thread.

## iPhone
Web Push works on iOS 16.4 and newer, only from the home screen app (Share, Add to
Home Screen), and the owner must tap "Turn on notifications" there.

## Native Android pushes
The Capacitor wrapper can use Firebase Cloud Messaging for richer notifications
(grouped conversations, actions). See mobile/README.md. Web Push is enough to start.
