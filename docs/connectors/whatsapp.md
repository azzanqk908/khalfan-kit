# WhatsApp

WhatsApp has no personal API. The common way is a bridge that runs WhatsApp Web in
a headless browser and links to the phone as a "linked device".

**Warning:** this is not an official API. WhatsApp can ban numbers that act like bots.
Read and reply like a person; never send bulk messages. Tell the owner this before
you start.

## Build a bridge
Use [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) (Node, Puppeteer)
or [Baileys](https://github.com/WhiskeySockets/Baileys) (no browser, lighter).

`connectors/whatsapp/bridge.mjs`, a small always-on service on `127.0.0.1:3001`:
- `LocalAuth` (or Baileys auth state) saved in `connectors/whatsapp/state/`.
- On first start it prints a QR code. Ask the owner to scan it: WhatsApp on the
  phone, Settings, Linked devices, Link a device.
- HTTP routes (localhost only, with a shared token from `.env`):
  - `GET /chats?limit=30`: recent chats with unread counts.
  - `GET /messages?chat=<id>&limit=50`: messages of one chat (text, sender, time,
    media type, quoted message).
  - `GET /search?q=TEXT`: search recent messages.
  - `POST /send { chat, text }`: send (the agent uses it only after the owner's "send").
  - `GET /media/<messageId>`: download a photo, document or voice note.
- Keep reading from marking messages as read (do not call `sendSeen`).
- Run it as `systemd/whatsapp-bridge.service` (copy the assistant service and change
  `ExecStart`).

`connectors/whatsapp/wa.py` (or `.mjs`): a CLI over those routes for the agent:
`wa chats`, `wa read --chat NAME`, `wa search --q TEXT`, `wa send --chat NAME --text-file F`.
Resolve names to chat ids inside the CLI so the agent can use names.

## Persona line
```
- WhatsApp: python3 ../connectors/whatsapp/wa.py chats|read|search (read). send only after the owner says "send", and show the exact text first.
```

## Voice notes
Download the audio with `/media/<id>` and pass it to the transcriber in voice.md.

## WhatsApp in the app's Chat tab
The app already has a full WhatsApp-style inbox (bubbles, replies, reactions, photos,
voice notes, link cards, scheduled sends). It reads `/api/comms/*`. Once the CLI works,
write `connectors/messaging/index.js` that maps those routes to the bridge:
[messaging-api.md](messaging-api.md) has the exact routes and shapes. For live updates,
have the bridge tell the router about new messages and send `event: wa` on `/api/comms/events`.

## Test
1. `wa chats` lists the owner's real recent chats.
2. Ask in chat: "What did <a real contact> say today?" and compare with the phone.
3. Test sending only to the owner's own number ("Message yourself").
