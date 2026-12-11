import crypto from 'node:crypto';

// Every /api route needs the app token: a header "Authorization: Bearer <token>"
// or a cookie "kk_token". Without APP_TOKEN set, only direct requests from this machine pass.
export function requireToken(token) {
  const expected = token ? Buffer.from(token) : null;
  return (req, res, next) => {
    if (!expected) {
      const ip = req.socket.remoteAddress || '';
      const local = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
      // Behind a tunnel or proxy every request looks local, so a token is required there.
      if (local && !req.headers['x-forwarded-for'] && !req.headers['cf-connecting-ip']) return next();
      return res.status(401).json({ error: 'Set APP_TOKEN in .env to use the app from another device.' });
    }
    const header = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const cookie = /(?:^|;\s*)kk_token=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '';
    const given = Buffer.from(header || decodeURIComponent(cookie));
    if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) return next();
    res.status(401).json({ error: 'unauthorized' });
  };
}
