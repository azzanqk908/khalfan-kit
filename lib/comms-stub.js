// The app's Chat inbox (WhatsApp, email, Teams) reads /api/comms/*. This kit ships no messaging
// backend. If connectors/messaging/index.js exists, its default export (a function that returns an
// Express router) is mounted at /api/comms instead. Without it, every route answers with a valid
// empty result, so the inbox shows "nothing connected" instead of errors.
// The full contract is in docs/connectors/messaging-api.md.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const NOT_CONNECTED = 'No messaging account is connected yet. See docs/connectors/messaging-api.md.';

export function commsStub() {
  const router = express.Router();
  const none = (req, res) => res.status(503).json({ error: NOT_CONNECTED });
  const missing = (req, res) => res.status(404).json({ error: NOT_CONNECTED });
  router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.get('/accounts', (req, res) => res.json({}));
  router.get('/threads', (req, res) => res.json({ threads: [], nextCursor: null, connected: false }));
  router.get('/message', missing);
  router.get('/flags', (req, res) => res.json({}));
  router.post('/flags', (req, res) => res.json({}));
  router.get('/help', (req, res) => res.json([]));
  router.post('/help', none);
  router.get('/suggest', (req, res) => res.json({ replies: [] }));
  router.get('/catchup', none);
  router.get('/teams/contacts', (req, res) => res.json({ contacts: [] }));
  router.get('/wa-members', (req, res) => res.json({ members: [] }));
  router.get('/wa-link-preview', (req, res) => res.json({}));
  router.post('/can-delete', (req, res) => res.json({}));
  router.get('/scheduled', (req, res) => res.json({ items: [] }));
  router.delete('/scheduled/:id', missing);
  router.get('/stickers', (req, res) => res.json({ recents: [], favourites: [], more: [] }));
  router.get('/send/:id', (req, res) => res.json({ status: 'unknown', error: NOT_CONNECTED }));
  for (const p of ['/attachment', '/wa-media', '/wa-link-thumb', '/wa-transcript', '/avatar', '/sticker', '/voice/:stored', '/media/send/:id', '/media/sends']) router.get(p, missing);
  for (const p of ['/send', '/prepare', '/react', '/forward', '/delete', '/edit', '/upload', '/voice', '/voice/transcribe', '/sticker', '/sticker-fav', '/teams/chat', '/media/chunk', '/media/send', '/schedule']) router.post(p, none);
  router.delete('/voice/:stored', (req, res) => res.json({ ok: true }));
  // Live change events: a connector sends "event: wa" with {chats, touched}. The stub only keeps the line open.
  router.get('/events', (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(': no connector\n\n');
    const keepalive = setInterval(() => res.write(': ping\n\n'), 25000);
    res.on('close', () => clearInterval(keepalive));
  });
  router.use(none);
  return router;
}

// Returns { router, connected } for /api/comms.
export async function createComms(root, context = {}) {
  const file = path.join(root, 'connectors', 'messaging', 'index.js');
  if (fs.existsSync(file)) {
    try {
      const mod = await import(pathToFileURL(file).href);
      const router = await mod.default({ root, ...context });
      if (router) return { router, connected: true };
    } catch (e) { console.error('The messaging connector failed to load; using the empty inbox:', e.message); }
  }
  return { router: commsStub(), connected: false };
}
