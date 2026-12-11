// Express 4 does not forward rejected async handlers to its error middleware.
export const asyncRoute = handler => (req, res, next) =>
  Promise.resolve().then(() => handler(req, res, next)).catch(next);

export function writeEvent(res, chunk, maxBytes = 1024 * 1024) {
  if (res.destroyed || res.writableEnded) return false;
  if (res.writableLength + Buffer.byteLength(chunk) > maxBytes) { res.destroy(); return false; }
  try { res.write(chunk); return true; }
  catch { res.destroy(); return false; }
}

export function replayCursor(value, count) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(count, Math.max(0, Math.trunc(n))) : 0;
}

export function messagePage(messages, { limit, before, around } = {}) {
  const size = Math.min(200, Math.max(1, Math.trunc(Number(limit)) || 100));
  let end = before == null ? messages.length : replayCursor(before, messages.length);
  const target = typeof around === 'string' ? messages.findIndex(m => m.id === around) : -1;
  if (target >= 0) end = Math.min(messages.length, Math.max(size, target + Math.ceil(size / 2)));
  const start = Math.max(0, end - size);
  return { messages: messages.slice(start, end), page: { start, end, total: messages.length } };
}
