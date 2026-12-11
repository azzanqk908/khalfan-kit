// FCM v1 push payloads for a native Android wrapper (see mobile/README.md). A build at or above
// NATIVE_PUSH_BUILD builds its own notifications from a data-only message; older builds get the
// plain notification payload.
export const NATIVE_PUSH_BUILD = Number(process.env.NATIVE_PUSH_BUILD || 42);
const CHAT_KINDS = new Set(['message', 'brain']);
const REMINDER_KINDS = new Set(['reminder', 'task']);
const ALERT_KINDS = new Set(['security', 'alert']);

// Where a notification lives on the phone: its channel, and the conversation or group it joins.
export function pushPlan(title, data = {}) {
  const kind = String(data.kind || 'activity');
  if (CHAT_KINDS.has(kind)) return { channel: 'kh_chat', style: 'conversation', thread: 'assistant', group: '' };
  if (REMINDER_KINDS.has(kind)) return { channel: 'kh_reminders', style: 'text', thread: '', group: 'kh.reminders' };
  if (ALERT_KINDS.has(kind)) return { channel: 'kh_alerts', style: 'text', thread: '', group: 'kh.alerts' };
  return { channel: 'kh_updates', style: 'text', thread: '', group: 'kh.updates' };
}

const strings = data => Object.fromEntries(Object.entries(data || {})
  .filter(([, v]) => v !== undefined && v !== null)
  .map(([k, v]) => [k, String(v)]));

export function fcmMessage(token, title, body, data = {}, { native = false, now = Date.now() } = {}) {
  if (!native) {
    return {
      token,
      notification: { title, body },
      // channel_id must match a channel the app created, or Android drops the notification.
      android: {
        priority: 'HIGH',
        notification: { channel_id: 'assistant_default', default_sound: true, notification_priority: 'PRIORITY_HIGH' },
      },
      data: strings(data),
    };
  }
  const plan = pushPlan(title, data);
  return {
    token,
    android: { priority: 'HIGH', ttl: '86400s' },
    data: { ...strings(data), kh: '2', title: String(title || process.env.ASSISTANT_NAME || 'Assistant'), body: String(body || ''), when: String(now), ...plan },
  };
}
