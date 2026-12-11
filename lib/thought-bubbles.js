// Thought bubbles: while the agent works, the chat shows one bubble per step with a short detail
// line, and short notes between steps. This file turns tool inputs and the agent's own text into
// those short words. A shell command is never shown as text: only what it does.

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, '') + '…' : t;
};
const base = p => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// Fields an MCP tool is likely to carry, best first.
const GENERIC = ['description', 'query', 'q', 'search', 'subject', 'title', 'summary', 'name', 'prompt'];

const dayWord = c => /tomorrow/.test(c) ? "tomorrow's" : /today/.test(c) ? "today's" : /week/.test(c) ? "this week's" : 'the';
const IMG = /\.(png|jpe?g|webp|gif|heic|svg)\b/;
const isLocal = h => !h || /^(127\.|localhost|0\.0\.0\.0|\[?::1)/.test(h);
const urls = raw => (raw.match(/https?:\/\/[^\s'"\\)]+/g) || []).map(host).filter(h => !isLocal(h));

// Known tools by name. The word is also the key for the tool's logo in public/thought-bubbles.js.
const TOOLS = [
  ['Grafana', /grafana/, () => 'Checking dashboards'],
  ['Postgres', /\bpsql\b|postgres|pg_dump/, c => /\\d|information_schema|\\dt/.test(c) ? 'Reading the tables' : 'Querying the database'],
  ['Plex', /\bplex/, () => 'Checking the media library'],
  ['Sonarr', /sonarr/, () => 'Looking for episodes'],
  ['Radarr', /radarr/, () => 'Looking for movies'],
  ['qBittorrent', /qbittorrent/, () => 'Checking downloads'],
  ['Jellyfin', /jellyfin/, () => 'Checking the media library'],
  ['Portainer', /portainer/, () => 'Checking containers'],
  ['Nginx', /\bnginx\b/, () => 'Checking the web server'],
  ['Redis', /redis/, () => 'Reading the cache'],
  ['Cloudflare', /cloudflare|cloudflared|wrangler/, c => /dns/.test(c) ? 'Checking DNS' : /ingress|tunnel/.test(c) ? 'Checking the tunnel' : 'Checking Cloudflare'],
  ['GitHub', /(^|[\s;&|(])gh\s|github/, () => 'Checking GitHub'],
  ['Git', /\bgit\s+(log|diff|status|show|commit|push|pull|add|blame)\b/, c => /commit|push/.test(c) ? 'Saving changes' : 'Reading the history'],
  ['Firebase', /firebase/, () => 'Checking Firebase'],
  ['Google Cloud', /gcloud|googleapis\.com/, () => 'Calling Google Cloud'],
  ['Chrome', /chromium|google-chrome/, (c, raw, x) => /screenshot/.test(x.c) ? 'Taking a screenshot' : 'Using the browser'],
  ['Puppeteer', /puppeteer/, () => 'Driving a browser'],
  ['Garmin', /garmin/, () => 'Checking your activities'],
  ['Strava', /strava/, () => 'Checking Strava'],
  ['1Password', /(^|[\s;&|(])op\s+(item|read|run|inject|signin|whoami|vault)\b/, () => 'Getting a secret'],
  ['n8n', /\bn8n\b/, () => 'Running a workflow'],
  ['YouTube', /youtube|yt-dlp/, () => 'Checking YouTube'],
  ['Speedtest', /speedtest/, () => 'Testing the internet speed'],
  ['OpenAI', /openai|chatgpt/, () => 'Asking OpenAI'],
  ['Claude', /\bclaude\s+-p\b|anthropic/, () => 'Asking Claude'],
  ['Gemini', /gemini/, () => 'Asking Gemini'],
  ['Android', /\badb\b|gradlew?\b/, () => 'Working on the Android app'],
  ['SQLite', /sqlite3?/, () => 'Querying a database'],
  ['Telegram', /telegram/, () => 'Checking Telegram'],
  // Docker only when no tool above is in the command (docker exec <db> psql is Postgres).
  ['Docker', /\bdocker\b|docker-compose/, c => /logs/.test(c) ? 'Reading container logs' : /restart|up\s+-d|compose/.test(c) ? 'Restarting a container' : 'Checking containers'],
];
const TOOL_WORDS = new Set(TOOLS.map(t => t[0]));

// [word, signal, detail(c, raw, ctx)]. The connector paths follow docs/connectors/_pattern.md.
const SIGNALS = [
  ['WhatsApp', /@c\.us|@g\.us|connectors\/whatsapp|whatsapp|\bwa\.py\b/,
    (c, raw, x) => !x.inspect && /\bsend\b/.test(c) ? (x.picture ? 'Sending a picture' : 'Sending a message') : x.inspect || /grep|search|find/.test(c) ? 'Looking through WhatsApp' : 'Reading your chats'],
  ['Outlook', /connectors\/microsoft|\bms\.py\b|outlook|graph\.microsoft/,
    (c, raw, x) => /calendar/.test(c) ? 'Reading your work calendar' : !x.inspect && /\bsend\b|reply/.test(c) ? 'Sending a work email' : /search|grep|find/.test(c) ? 'Searching work mail' : 'Reading work mail'],
  ['Gmail', /connectors\/mail|\bmail\.py\b|himalaya|gmail|\bimap\b|smtp/,
    (c, raw, x) => !x.inspect && /send|smtp/.test(c) ? 'Sending an email' : /search|grep|find/.test(c) ? 'Searching your mail' : 'Reading your mail'],
  ['Teams', /\bteams\b/, () => 'Reading Teams'],
  ['Calendar', /calendar|\bcal\.mjs\b/, c => 'Reading ' + dayWord(c) + ' calendar'],
  ['Memory', /memory\.md/, () => 'Checking what I know'],
  ['Browser', /chromium|playwright|puppeteer|screenshot/, (c, raw, x) => /screenshot/.test(x.c) ? 'Taking a screenshot' : 'Opening a web page'],
  ['Picture', /\bpil\b|from pil|image\.open|imagemagick|\bmagick\b|\bconvert\s+\S+\.(png|jpe?g)|ffmpeg|\.crop\(|\.resize\(/,
    (c, raw, x) => /ffmpeg/.test(x.c) ? 'Working on a video' : /crop|resize|new\(/.test(x.c) ? 'Editing a picture' : 'Preparing a picture'],
  ['Drive', /\bgdrive\b|rclone/, () => 'Looking in Drive'],
  ['Server', /systemctl|journalctl/, () => 'Checking the server'],
  ['Download', /\b(curl|wget)\b[^|;&\n]*(\s-o\s|\s-O\b|--output)|\bwget\b/, (c, raw, x) => 'Downloading from ' + (x.sites[0] || 'the web')],
  ['Web', /\b(curl|wget)\b|urlopen|requests\.(get|post)|fetch\(/, (c, raw, x) => x.sites.length ? 'Calling ' + x.sites[0] : null],
];
const PLAIN = [
  ['Edit', /sed\s+-i|\bcat\s+>|\btee\s|>\s*[\w~.\/-]+\.(c?js|py|md|json|html|css|txt)\b/,
    (c, raw) => { const f = base((/(?:>\s*|tee\s+|sed\s+-i\s+'[^']*'\s+)([\w~.\/-]+\.[a-z]{1,5})\b/i.exec(raw) || [])[1] || ''); return 'Writing ' + (f || 'a file'); }],
];

export function bashSteps(command, description) {
  // Long quoted text is a message being sent, not what the command does: leave it out.
  const raw = String(command || '').replace(/\$?'(?:[^'\\]|\\.){40,}'|"(?:[^"\\]|\\.){40,}"/g, "''"), c = raw.toLowerCase();
  const dir = base((/^\s*cd\s+([^\s&;|]+)/.exec(raw) || [])[1] || '').replace(/^~$/, 'home');
  const body = c.replace(/^\s*cd\s+[^&;|]+(&&|;)\s*/, '').trim();
  const first = base((/^\(?\s*([a-z0-9_.\/-]+)/.exec(body) || [])[1] || '');
  const where = dir && !['home', 'workspace', 'tmp'].includes(dir) ? ' in ' + dir : '';
  // inspect: the command only searches or reads (grep for "send" in code is not a send).
  const x = { sites: urls(raw), picture: IMG.test(c) || /\bpil\b|image\.open|base64/.test(c), c,
    inspect: /^(grep|rg|find|fd|ls|sed|cat|head|tail|less|wc)$/.test(first) && !/sed\s+-i/.test(body) };
  const found = [];
  for (const [word, re, fn] of [...TOOLS, ...SIGNALS, ...PLAIN]) {
    const m = re.exec(c); if (!m) continue;
    // The detail reads only the part of the command the signal is in.
    const from = Math.max(...[';', '&&', '||', '\n'].map(t => c.lastIndexOf(t, m.index)));
    const cut = [';', '&&', '||', '\n'].map(t => c.indexOf(t, m.index)).filter(i => i >= 0);
    const seg = c.slice(from + 1, cut.length ? Math.min(...cut) : c.length);
    const detail = fn(seg, raw, x); if (detail === null) continue;
    if (word === 'Web' && found.some(f => f.word === 'Download')) continue;
    found.push({ word, detail, at: m.index });
  }
  if (found.some(f => f.word === 'Docker') && found.some(f => TOOL_WORDS.has(f.word) && f.word !== 'Docker')) found.splice(found.findIndex(f => f.word === 'Docker'), 1);
  if (found.some(f => TOOL_WORDS.has(f.word))) { const i = found.findIndex(f => f.word === 'Server'); if (i >= 0) found.splice(i, 1); }
  if (found.some(f => f.word === 'Chrome')) { const i = found.findIndex(f => f.word === 'Browser'); if (i >= 0) found.splice(i, 1); }
  let steps = found.sort((a, b) => a.at - b.at).slice(0, 3).map(({ word, detail }) => ({ word, detail }));
  if (!steps.length) {
    if (/^(find|ls|grep|rg|fd)$/.test(first)) steps = [{ word: 'Files', detail: 'Searching' + (where || ' files') }];
    else if (/^(sed|cat|head|tail|less|wc|jq)$/.test(first)) {
      const f = base((/\s([~\w.\/-]+\.[a-z0-9]{1,5})\b/i.exec(body) || [])[1] || '');
      steps = [{ word: 'Files', detail: 'Reading ' + (f || 'a file') + (f ? '' : where) }];
    } else if (/^python3?$|^node$/.test(first)) {
      const script = base((/^\S+\s+(?:-\S+\s+)*([\w.\/-]+\.(py|js|mjs))/.exec(body) || [])[1] || '').replace(/\.(py|js|mjs)$/, '');
      steps = [{ word: 'Check', detail: script ? 'Running ' + script.replace(/[-_]/g, ' ') : 'Running a script' + where }];
    } else steps = [{ word: 'Check', detail: 'Running a command' + where }];
  }
  if (description && String(description).trim()) steps[steps.length - 1].detail = description;
  return steps.map(s => ({ word: s.word, detail: clip(s.detail, 80) }));
}
export const bashStep = (command, description) => bashSteps(command, description)[0];

export function readStep(file) {
  const f = base(file), p = String(file || '').toLowerCase();
  if (IMG.test(p)) return { word: 'Picture', detail: 'Looking at ' + clip(f, 50) };
  if (/memory\.md/.test(p)) return { word: 'Memory', detail: 'Checking what I know' };
  return { word: 'Files', detail: 'Reading ' + clip(f, 50) };
}

export function webStep(url) {
  const h = host(url), tool = h && TOOLS.find(([w, re]) => w !== 'Docker' && re.test(h.toLowerCase()));
  return { word: tool ? tool[0] : 'Web', detail: h ? 'Opening ' + h : 'Opening a web page' };
}

// Tools whose step is sent once the input is known.
export const DEFERRED = new Set(['Bash', 'Read', 'WebFetch']);

export function toolDetail(name, input, timeZone = process.env.TZ || undefined) {
  const n = String(name || ''), i = input && typeof input === 'object' ? input : {};
  if (n === 'ToolSearch') return '';
  if (n === 'Bash') return bashStep(i.command, i.description).detail;
  if (n === 'WebSearch') return clip(i.query, 80);
  if (n === 'WebFetch') return host(i.url);
  if (n === 'Read' || n === 'Write' || n === 'Edit' || n === 'NotebookEdit') return clip(base(i.file_path || i.notebook_path), 60);
  if (n === 'Grep' || n === 'Glob') return clip(i.pattern, 50);
  if (n === 'Agent' || n === 'Task') return clip(i.description, 80);
  if (n === 'Skill') return clip(i.skill, 50);
  if (/Calendar/i.test(n) && (i.timeMin || i.startTime)) {
    const d = new Date(i.timeMin || i.startTime);
    if (!isNaN(d)) return 'From ' + d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone });
  }
  for (const k of GENERIC) if (typeof i[k] === 'string' && i[k].trim()) return clip(i[k], 80);
  return '';
}

// A note is the agent's own text before a tool call, or the start of its thinking: one or two
// short sentences, written to the owner ("you"), not about "the user".
export function noteText(text) {
  let t = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  t = t.replace(/\bthe user's\b/gi, 'your').replace(/\bthe user\b/gi, 'you');
  const parts = t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [t];
  let out = '';
  for (const p of parts) { if ((out + p).length > 160) break; out += p; if (out.length > 70) break; }
  return clip(out || parts[0], 160);
}

// Follows the stream events of one assistant message. feed(ev) returns [event, data] pairs for the client.
export function bubbleTracker() {
  const tools = new Map(); let text = '', thought = '', thinkIdx = -1;
  return {
    feed(ev) {
      const out = [];
      if (!ev || typeof ev !== 'object') return out;
      if (ev.type === 'message_start') { text = ''; thought = ''; tools.clear(); thinkIdx = -1; }
      else if (ev.type === 'content_block_start') {
        const b = ev.content_block || {};
        if (b.type === 'tool_use') {
          const note = noteText(text); text = '';
          if (note) out.push(['note', { text: note }]);
          tools.set(ev.index, { name: b.name, json: '' });
        } else if (b.type === 'thinking') { thinkIdx = ev.index; thought = ''; }
      } else if (ev.type === 'content_block_delta') {
        const d = ev.delta || {};
        if (d.type === 'text_delta') text += d.text || '';
        else if (d.type === 'thinking_delta' && ev.index === thinkIdx) thought += d.thinking || '';
        else if (d.type === 'input_json_delta' && tools.has(ev.index)) tools.get(ev.index).json += d.partial_json || '';
      } else if (ev.type === 'content_block_stop') {
        if (tools.has(ev.index)) {
          const t = tools.get(ev.index); tools.delete(ev.index);
          let input = {}; try { input = JSON.parse(t.json || '{}'); } catch {}
          if (DEFERRED.has(t.name)) {
            const steps = t.name === 'Bash' ? bashSteps(input.command, input.description) : t.name === 'Read' ? [readStep(input.file_path)] : [webStep(input.url)];
            for (const st of steps) { out.push(['tool', { name: t.name, word: st.word }]); if (st.detail) out.push(['tool-detail', { name: t.name, detail: st.detail }]); }
          } else {
            const detail = toolDetail(t.name, input);
            if (detail) out.push(['tool-detail', { name: t.name, detail }]);
          }
        } else if (ev.index === thinkIdx) {
          const note = noteText(thought); thought = ''; thinkIdx = -1;
          if (note) out.push(['note', { text: note, kind: 'thinking' }]);
        }
      }
      return out;
    },
  };
}
