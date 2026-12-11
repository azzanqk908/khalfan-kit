// Every notification opens on something that shows it: a chat message opens there, a notice that
// belongs to a For You topic opens that topic, and anything else is posted into the chat as the
// notice itself, so a tap lands on its own text.
import { timeZone } from './time.js';

export const TOPIC_FOR_KIND = { alert: 'servers' };
const TOPIC = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function noticeTarget(data = {}) {
  if (data.messageId) return { route: 'chat' };
  const topic = TOPIC.test(data.topic || '') ? data.topic : TOPIC_FOR_KIND[data.kind];
  if (topic) return { route: 'topic', topic };
  if (['brief', 'topics', 'test'].includes(data.kind)) return { route: 'you' };
  return { route: 'post' };
}

// Links in a notice are kept only when they point to a host listed in NOTICE_LINK_HOSTS
// (comma separated), so a notice cannot carry an arbitrary link into the chat.
function allowedLink(link) {
  const hosts = String(process.env.NOTICE_LINK_HOSTS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  try {
    const u = new URL(link);
    return u.protocol === 'https:' && hosts.includes(u.hostname.toLowerCase());
  } catch { return false; }
}

export function noticeText(title, body, sentAt = null, data = null, assistant = process.env.ASSISTANT_NAME || 'Assistant') {
  const link = data?.link && allowedLink(data.link) ? `\n\n[${String(data.linkLabel || 'Open').replace(/[[\]]/g, '').slice(0, 40)}](${data.link})` : '';
  const when = sentAt ? `\n\n_Sent ${new Date(sentAt).toLocaleString('en-GB', { timeZone: timeZone(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}_` : '';
  return `**${String(title || assistant).trim()}**\n\n${String(body || '').trim()}${link}${when}`;
}
