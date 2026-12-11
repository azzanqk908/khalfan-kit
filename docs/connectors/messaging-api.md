# Messaging API: plug WhatsApp, email or Teams into the Chat inbox

The app's **Chat** tab has a full inbox: a conversation list with unread counts, threads with
bubbles, replies, reactions, photos, voice notes, link previews, "Needs you" groups and AI help.
It reads everything from `/api/comms/*`.

The kit ships **no** messaging backend. Until you add one, `lib/comms-stub.js` answers every
route with a valid empty result, so the inbox shows nothing instead of errors.

## How to plug in a backend

Create `connectors/messaging/index.js`. Its default export receives a context and returns an
Express router. The server mounts it at `/api/comms` instead of the stub (restart after adding it).

```js
// connectors/messaging/index.js
import express from 'express';
export default async function messaging({ root, notify, actions, postToThread }) {
  const router = express.Router();
  router.get('/accounts', (req, res) => res.json({ whatsapp: { read: true, send: true } }));
  router.get('/threads', async (req, res) => { /* see below */ });
  // ...the other routes below
  return router;
}
```

Context: `root` (repo folder), `notify(title, body, data)` (push), `actions` (the To do store:
`actions.items()`), `postToThread(text)` (a message from the assistant in its own chat).

Every route sits behind the app token already. Keep secrets and sessions in
`connectors/messaging/state/` (git-ignored). Build the bridge itself as described in
[whatsapp.md](whatsapp.md), [email.md](email.md) or [microsoft-365.md](microsoft-365.md);
this router only translates between that bridge and the app.

## Accounts

The app knows four account ids: `whatsapp`, `work` (work email), `gmail` (personal email) and
`teams`. WhatsApp and Teams show as chats (bubbles); the two email ids show as mail.
An account you do not support should answer `threads` with an empty list.

## Routes the app calls

Shapes below are what the app reads. Extra fields are ignored.

### Reading
| Route | Answer |
| --- | --- |
| `GET /accounts` | `{ "<account>": { read: bool, send: bool } }` for each connected account. |
| `GET /threads?account=A[&offset=N&cursor=C]` | `{ threads: [Thread], nextCursor: string\|null }` newest first. |
| `GET /message?account=A&id=ID[&before=TS&cursor=C]` | Chats: `{ messages: [Message], hasMore, nextCursor, thread }`. Mail: `{ body, attachments: [{ name, part }], thread }` plus the mail fields you have (from, to, cc, subject, date). |
| `GET /flags` / `POST /flags {id, flags}` | Per-thread flags the app sets, at least `{ readAt }`. Return the whole map `{ "<thread id>": { readAt, ... } }`. |
| `GET /attachment?account=A&id=ID&part=P` | The file bytes of one mail attachment. |
| `GET /wa-media?id=MESSAGE_ID` | The bytes of one photo, video, voice note or document. |
| `GET /avatar?account=whatsapp&id=CHAT_ID` | A profile picture (image), or 404. |
| `GET /wa-transcript?id=MESSAGE_ID` | `{ text }` for a voice note (see voice.md), or 404. |
| `GET /wa-members?id=CHAT_ID` | `{ members: [{ id, name }] }` for `@` mentions in groups. |
| `GET /wa-link-preview?url=U` / `GET /wa-link-thumb?id=ID` | A link card `{ title, description, url, thumb }` / its image. |
| `GET /teams/contacts` | `{ contacts: [{ name, email }] }`. |
| `GET /events` | Server-sent events. Send `event: wa` with `data: {"chats":[ids],"touched":[ids]}` when chats change, so the open list and thread reload at once. |

**Thread**: `{ account, id, name, subject?, preview, timestamp (ms), unread (number), muted?, archived?, pinned?, isGroup?, chatType?, avatar?, webUrl?, mention? }`

**Message** (chats): `{ id, timestamp (ms), fromMe, author?, authorName?, body, type ("chat", "image", "video", "ptt", "audio", "document", "sticker", ...), hasMedia?, ack? (0 to 3, ticks), reactions? [{ emoji, fromMe, count }], quote? { quoteId, quoteType, quoteAuthor, quoteMe, body, quoteThumb? }, transcript?, edited?, fwd?, mentions?, system?, dur?, w?, h? }`.
Several photos sent together may come as one message with `album: true` and `items: [Message]`.

### Acting (only on the owner's tap)
The app sends the header `X-Khalfan-Send: user` on every send-type request. **Refuse any of these
requests without it**, so the chat agent or a page script can never send by accident.

| Route | Body | Answer |
| --- | --- | --- |
| `POST /prepare` | `{ account, threadId, body, mode, quoteId?, attachments? }` | The draft as it will go out. Mail: `{ to: [], cc: [] }`. |
| `POST /send` | the same plus `intentId` | `{ status: "sent" \| "pending" \| "failed", id?, error? }`. Use `intentId` so a retry never sends twice. |
| `GET /send/:id[?reconcile=1]` | | The status of an earlier send. |
| `POST /react` | `{ account, id, emoji }` | `{ ok: true }` |
| `POST /forward` | `{ account, id, to: [chat ids] }` | `{ ok: true }` |
| `POST /delete` | `{ account, id, everyone }` | `{ ok: true }` |
| `POST /edit` | `{ account, id, body }` | `{ ok: true }` |
| `POST /can-delete` | `{ ids: [] }` | `{ "<id>": { me: bool, everyone: bool } }` |
| `POST /media/chunk`, `POST /media/send`, `GET /media/send/:id`, `GET /media/sends` | chunked photo and video upload and send (see `public/wa-media.js`) | send status |
| `POST /upload` | multipart `file` | `{ stored, name, size, mime }` for use in `attachments`. |
| `POST /voice` | multipart `file` (a recorded voice note) | `{ stored }`; `GET /voice/:stored` plays it, `DELETE /voice/:stored` drops it. |
| `POST /teams/chat` | `{ recipient }` (an email address) | `{ thread: Thread }` |
| `POST /schedule` | `{ account, threadId, body, at }` (send later, even with the phone off) | the scheduled item |
| `GET /scheduled?threadId=ID` / `DELETE /scheduled/:id` | | `{ items: [{ id, body, at, status: "scheduled" \| "sent" \| "failed" }] }` |
| `GET /stickers` | | `{ recents: [], favourites: [], more: [] }` sticker lists |
| `POST /sticker` / `POST /sticker-fav` | `{ account, id, msgId, intentId }` / `{ account, msgId, on }` | `{ status }` / `{ fav }` |

### AI help (optional)
| Route | Answer |
| --- | --- |
| `GET /suggest?account=A&id=ID` | `{ replies: ["short reply", ...] }` reply chips for that conversation. |
| `GET /catchup?id=ID&count=N` | `{ forYou: [{ who, text }], rest: [...] }` a summary of unread messages. |
| `GET /help?id=ACCOUNT:ID` / `POST /help { account, id, text }` | Past questions about a thread / `{ message, draft? }`. |

A simple way to build these: call the assistant's quick model (see `quickClaude` in
`lib/chat.js`) with the last 50 messages of the thread.

## Tasks from messages ("Needs you")
To turn messages into tasks, write items into the To do store with `POST /api/action-items`:
`{ title, account, thread: { id, name }, sourceId, sourceAt, quote, importance, addedBy: "assistant" }`.
They appear under **Needs you** in the inbox, grouped by conversation. A timer that reads new
messages every 15 minutes and asks Claude which ones need the owner works well. Never close a
task because a message was read; close it only on proof (a sent reply, a file sent).

## Testing
1. `curl -H "Authorization: Bearer $APP_TOKEN" localhost:3000/api/comms/threads?account=whatsapp`
   lists real chats.
2. Open the Chat tab: the list fills, a thread opens, photos load.
3. Test sending only in a chat with the owner's own number or address.
