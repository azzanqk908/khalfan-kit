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
     -d '{"title":"Test","body":"Hello from the server","critical":true}'
   ```
   The answer shows `{"sent":1}` when one device got it.

## Payload
`POST /api/notify { title, body, kind?, topic?, critical? }`
- Every push opens on what it is about. With `topic` (for example `"servers"`) the tap opens
  that For You topic. Without one, the notice is also posted in the chat and the tap opens it there.
- `kind`: `alert` opens the Servers topic; `reminder` and `message` always go through.
- `critical: true` passes quiet hours and the Proactive switch (use it for real alarms only).
- For a message from the assistant in the chat with a push, use `POST /api/thread/message { text }`.
- The answer is `{ ok, sent, web, fcm, suppressed }`. `suppressed` says why nothing was sent.

## iPhone
Web Push works on iOS 16.4 and newer, only from the home screen app (Share, Add to
Home Screen), and the owner must tap "Turn on notifications" there.

## Native Android pushes
The Capacitor wrapper can use Firebase Cloud Messaging for richer notifications
(grouped conversations, actions). The app registers its token with `POST /api/device/fcm`;
the server sends when `FCM_SERVICE_ACCOUNT` points to a Firebase service account JSON file.
See mobile/README.md. Web Push is enough to start.
