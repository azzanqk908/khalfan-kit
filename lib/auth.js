import crypto from 'node:crypto';

// Access control. Every /api route needs the app token: a header "Authorization: Bearer <token>"
// or the cookie "kk_token" that the sign-in page sets. Without APP_TOKEN in .env, only direct
// requests from this machine pass (a tunnel or proxy adds forwarding headers, so those fail).
const directLocal = req => {
  const ip = req.socket.remoteAddress || '';
  const local = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  return local && !req.headers['x-forwarded-for'] && !req.headers['cf-connecting-ip'] && !req.headers.forwarded;
};
const cookieToken = req => {
  const raw = /(?:^|;\s*)kk_token=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '';
  try { return decodeURIComponent(raw); } catch { return ''; }
};
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export function isAuthorized(req, token) {
  if (!token) return directLocal(req);
  const header = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return same(header || cookieToken(req), token);
}

export function requireToken(token) {
  return (req, res, next) => {
    if (isAuthorized(req, token)) return next();
    res.status(401).json({ error: token ? 'unauthorized' : 'Set APP_TOKEN in .env to use the app from another device.' });
  };
}

// The app page itself redirects to the sign-in page until the cookie is set.
export function requirePageToken(token) {
  return (req, res, next) => {
    if (req.method !== 'GET' || !['/', '/index.html'].includes(req.path) || isAuthorized(req, token)) return next();
    res.redirect(302, '/login');
  };
}

const secure = req => req.secure || req.headers['x-forwarded-proto'] === 'https' || !!req.headers['cf-connecting-ip'];
export function loginRoutes(app, token, assistant = 'Assistant') {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  app.get('/login', (req, res) => {
    res.set('Cache-Control', 'no-store').type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#0e1113;color:#e9edf0;display:grid;place-items:center;min-height:100vh;margin:0;padding:0 16px}
form{width:min(360px,100%);display:grid;gap:12px;text-align:center}input,button{font:inherit;padding:12px;border-radius:12px;border:1px solid #2a3237;background:#171b1e;color:inherit}
button{background:#2dd4bf;color:#062b27;border:0;font-weight:600}p{color:#98a3ad}.e{color:#f87171;min-height:1.5em}</style>
<form method="POST" action="/api/login"><h1>${esc(assistant)}</h1><p>Enter the app token from the server's <code>.env</code> file (<code>APP_TOKEN</code>).</p>
<input name="token" type="password" autocomplete="current-password" placeholder="App token" required autofocus><button>Open</button>
<p class="e">${req.query.error ? 'That token did not work.' : ''}</p></form></html>`);
  });
  app.post('/api/login', (req, res) => {
    const given = String(req.body?.token || '');
    if (!token || !same(given, token)) return req.is('json') ? res.status(401).json({ error: 'unauthorized' }) : res.redirect(303, '/login?error=1');
    res.set('Set-Cookie', `kk_token=${encodeURIComponent(token)}; Path=/; Max-Age=63072000; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}`);
    req.is('json') ? res.json({ ok: true }) : res.redirect(303, '/');
  });
  app.post('/api/logout', (req, res) => {
    res.set('Set-Cookie', 'kk_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
    res.json({ ok: true });
  });
}
