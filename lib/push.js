// Notifications: Web Push to browsers and the installed PWA, and optional FCM to a native
// Android wrapper. Every notification is logged in data/notifications.json and opens on
// something that shows it (lib/notices.js).
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import webpush from 'web-push';
import { atomicWriteFileSync, readJsonStore } from './storage.js';
import { NATIVE_PUSH_BUILD, fcmMessage } from './push-payload.js';
import { noticeTarget, noticeText } from './notices.js';
import { asyncRoute } from './runtime-safety.js';

export function createPush({ data, settings, inQuietHours, postToThread, assistant = 'Assistant' }) {
  const router = express.Router();
  const SUBS_FILE = path.join(data, 'push-subs.json');
  const NOTIF_FILE = path.join(data, 'notifications.json');
  const FCM_TOKENS_FILE = path.join(data, 'fcm-tokens.json');
  const FCM_SA_FILE = process.env.FCM_SERVICE_ACCOUNT || path.join(data, 'fcm-service-account.json');
  let subs = readJsonStore(SUBS_FILE, []);
  let notifs = readJsonStore(NOTIF_FILE, []);
  let fcmTokens = readJsonStore(FCM_TOKENS_FILE, []);
  let fcmSa = null;
  try { fcmSa = JSON.parse(fs.readFileSync(FCM_SA_FILE, 'utf8')); } catch {}
  const saveSubs = () => atomicWriteFileSync(SUBS_FILE, JSON.stringify(subs, null, 2));
  const saveNotifs = () => atomicWriteFileSync(NOTIF_FILE, JSON.stringify(notifs, null, 2));
  const saveFcmTokens = () => atomicWriteFileSync(FCM_TOKENS_FILE, JSON.stringify(fcmTokens, null, 2));

  const pushReady = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

  let fcmAccess = { token: null, exp: 0 };
  async function fcmAccessToken() {
    if (fcmAccess.token && Date.now() < fcmAccess.exp - 60000) return fcmAccess.token;
    const now = Math.floor(Date.now() / 1000);
    const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({
      iss: fcmSa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    });
    const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), fcmSa.private_key).toString('base64url');
    const r = await fetch('https://oauth2.googleapis.com/token', {
      signal: AbortSignal.timeout(10000), method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${unsigned}.${sig}`,
    });
    if (!r.ok) throw new Error(`fcm token exchange failed: ${r.status}`);
    const d = await r.json();
    fcmAccess = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
    return fcmAccess.token;
  }

  async function sendFcm(title, body, payload) {
    if (!fcmSa || !fcmTokens.length) return 0;
    const at = await fcmAccessToken();
    let sent = 0;
    const dead = [];
    await Promise.all(fcmTokens.map(async t => {
      const native = (Number(t.build) || 0) >= NATIVE_PUSH_BUILD;
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${fcmSa.project_id}/messages:send`, {
        signal: AbortSignal.timeout(10000), method: 'POST',
        headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: fcmMessage(t.token, title, body, payload, { native }) }),
      });
      if (r.ok) { sent++; return; }
      const err = await r.text();
      // Only a token FCM rejects is dropped; a payload error must never cost the phone its pushes.
      if (r.status === 404 || err.includes('UNREGISTERED') || (err.includes('INVALID_ARGUMENT') && /registration token/i.test(err))) dead.push(t.token);
      else console.error('fcm error', r.status, err.slice(0, 200));
    }));
    if (dead.length) { fcmTokens = fcmTokens.filter(t => !dead.includes(t.token)); saveFcmTokens(); }
    return sent;
  }

  async function notifyAll(title, body, payload = {}) {
    if (payload.messageId && !payload.conversationId) payload = { ...payload, conversationId: 'main' };
    const target = noticeTarget(payload);
    if (target.route === 'topic') payload = { ...payload, topic: target.topic };
    else if (target.route === 'post') {
      try {
        const m = postToThread(noticeText(title, body, null, payload, assistant), null, { notice: { kind: payload.kind || 'activity', title: String(title || '') } });
        payload = { ...payload, messageId: m.id, conversationId: 'main' };
      } catch (error) { console.warn('notice not saved to chat:', error.message); }
    }
    const notifId = crypto.randomUUID();
    notifs.push({ id: notifId, title, body, data: payload, ts: Date.now() });
    notifs = notifs.slice(-500);
    saveNotifs();
    // Replies and reminders always go through: the owner asked for those. Anything the
    // assistant starts itself follows the proactive switch and quiet hours, unless critical.
    const kind = payload.kind || 'activity';
    const askedFor = kind === 'message' || kind === 'reminder';
    if (!askedFor && !payload.critical) {
      if (!settings().proactive) return { suppressed: 'proactive off', web: 0, fcm: 0 };
      if (inQuietHours()) return { suppressed: 'quiet hours', web: 0, fcm: 0 };
    }
    const fcmSent = await sendFcm(title, body, { ...payload, notifId }).catch(e => { console.error('fcm send failed:', e.message); return 0; });
    const dead = [];
    let sent = 0;
    if (pushReady && subs.length) {
      await Promise.all(subs.map(async sub => {
        try {
          await webpush.sendNotification(sub, JSON.stringify({ title, body, data: { ...payload, notifId } }), { timeout: 10000 });
          sent++;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) dead.push(sub.endpoint);
          else console.error('push error', e.statusCode, e.message);
        }
      }));
    }
    if (dead.length) { subs = subs.filter(s => !dead.includes(s.endpoint)); saveSubs(); }
    return { suppressed: null, web: sent, fcm: fcmSent };
  }

  router.get('/push/key', (req, res) => res.json({ key: process.env.VAPID_PUBLIC_KEY || null }));
  router.post('/push/subscribe', (req, res) => {
    const sub = req.body;
    if (!sub || !sub.endpoint) return res.status(400).json({ error: 'bad subscription' });
    subs = subs.filter(s => s.endpoint !== sub.endpoint);
    subs.push(sub);
    saveSubs();
    res.json({ ok: true, count: subs.length });
  });
  router.post('/push/test', asyncRoute(async (req, res) => {
    await notifyAll(assistant, 'Notifications are working.', { kind: 'test', critical: true });
    res.json({ ok: true, webSubs: subs.length, fcmTokens: fcmTokens.length });
  }));
  // The service worker calls this when it shows a notification.
  router.post('/push/ack', (req, res) => {
    const n = notifs.find(x => x.id === req.body?.notifId);
    if (n) { n.displayed = Date.now(); saveNotifs(); }
    res.json({ ok: true });
  });
  router.post('/device/fcm', (req, res) => {
    const { token } = req.body || {};
    if (!token || typeof token !== 'string' || token.length > 4096) return res.status(400).json({ error: 'token required' });
    const build = Number.isInteger(Number(req.body?.build)) ? Math.max(0, Math.min(100000, Number(req.body.build))) : 0;
    fcmTokens = fcmTokens.filter(t => t.token !== token).concat({ token, added: Date.now(), build }).slice(-10);
    saveFcmTokens();
    res.json({ ok: true });
  });
  // Opening a notification that has nowhere to land yet: its topic, or its text posted now, once.
  router.post('/notifications/:id/open', (req, res) => {
    if (!/^[0-9a-f-]{36}$/.test(req.params.id)) return res.status(404).json({ error: 'Notification not found' });
    const n = notifs.find(x => x.id === req.params.id);
    if (!n) return res.status(404).json({ error: 'Notification not found' });
    const target = noticeTarget(n.data || {});
    if (target.route === 'topic') return res.json({ tab: 'you', topic: target.topic });
    if (target.route === 'you') return res.json({ tab: 'you', topic: '' });
    if (target.route === 'chat') return res.json({ tab: 'chat', conversationId: n.data.conversationId || 'main', messageId: n.data.messageId });
    let m;
    try { m = postToThread(noticeText(n.title, n.body, n.ts, n.data, assistant), null, { notice: { kind: n.data?.kind || 'activity', title: String(n.title || '') } }); }
    catch { return res.status(500).json({ error: 'Could not open that notification' }); }
    n.data = { ...(n.data || {}), messageId: m.id, conversationId: 'main' };
    try { saveNotifs(); } catch {}
    res.json({ tab: 'chat', conversationId: 'main', messageId: m.id });
  });
  // Push from timers and other programs on this machine.
  router.post('/notify', asyncRoute(async (req, res) => {
    const { title, body } = req.body || {};
    if (!body) return res.status(400).json({ error: 'need body (and optional title)' });
    const result = await notifyAll(title || assistant, String(body).slice(0, 1500), {
      kind: req.body?.kind || 'activity', critical: req.body?.critical === true,
      ...(typeof req.body?.topic === 'string' ? { topic: req.body.topic } : {}),
    });
    res.json({ ok: true, ...result, sent: result.web + result.fcm });
  }));

  return { router, notifyAll, notifs: () => notifs, counts: () => ({ web: subs.length, fcm: fcmTokens.length }) };
}
