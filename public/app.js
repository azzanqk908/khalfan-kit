(function () {
  const $ = id => document.getElementById(id);
  const { esc, card } = window.Viz;
  const TOKEN_KEY = 'kk_token';
  let config = { assistant: 'Assistant' };
  let currentRun = null;
  let pending = []; // attachments for the next message

  // ---------- API ----------
  const token = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
  function setToken(t) {
    try { localStorage.setItem(TOKEN_KEY, t); } catch {}
    document.cookie = `kk_token=${encodeURIComponent(t)}; path=/; max-age=31536000; SameSite=Strict; Secure`;
  }
  async function api(path, opts = {}) {
    const headers = { ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token() ? { Authorization: `Bearer ${token()}` } : {}) };
    const r = await fetch(path, { ...opts, headers: { ...headers, ...opts.headers },
      body: opts.body && !(opts.body instanceof FormData) ? JSON.stringify(opts.body) : opts.body });
    if (r.status === 401) { showLogin(); throw new Error('unauthorized'); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
    return r.json();
  }

  // ---------- login ----------
  function showLogin() { $('app').hidden = true; $('login').hidden = false; }
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    setToken($('login-token').value.trim());
    try { await start(); } catch { $('login-error').textContent = 'That token did not work.'; }
  });

  // ---------- navigation ----------
  const titles = { chat: () => config.assistant, foryou: () => 'For You', tasks: () => 'To do', settings: () => 'Settings' };
  function show(view) {
    for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('active', b.dataset.view === view);
    for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${view}`;
    $('title').textContent = titles[view]();
    $('back').hidden = true;
    if (view === 'foryou') loadTopics();
    if (view === 'tasks') loadTasks();
    if (view === 'settings') loadSettings();
    history.replaceState(null, '', view === 'chat' ? '/' : `/#${view}`);
  }
  for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => show(b.dataset.view));

  // ---------- chat ----------
  const md = text => DOMPurify.sanitize(marked.parse(String(text || '')));
  const time = at => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  function bubble(m) {
    const el = document.createElement('div');
    el.className = `msg ${m.role}`;
    const files = (m.attachments || []).map(a => esc(a.name)).join(', ');
    el.innerHTML = (m.role === 'assistant' ? md(m.text) : esc(m.text))
      + (files ? `<div class="files">&#128206; ${files}</div>` : '') + `<time>${time(m.at)}</time>`;
    return el;
  }
  const scrollEnd = () => { const box = $('messages'); box.scrollTop = box.scrollHeight; };
  async function loadMessages() {
    const { messages } = await api('/api/messages?limit=100');
    $('messages').replaceChildren(...messages.map(bubble));
    scrollEnd();
  }

  function follow(runId) {
    currentRun = runId;
    const work = document.createElement('div');
    work.className = 'working';
    work.innerHTML = '<span class="step live">Thinking</span><button class="stop" type="button">Stop</button>';
    work.querySelector('.stop').onclick = () => api(`/api/chat/${runId}/stop`, { method: 'POST' });
    $('messages').append(work);
    scrollEnd();
    const steps = [];
    const es = new EventSource(`/api/chat/${runId}/events`);
    es.addEventListener('tool', e => {
      const name = JSON.parse(e.data).name;
      if (steps.at(-1) === name) return;
      steps.push(name);
      const live = work.querySelector('.step.live');
      if (live) live.classList.remove('live');
      const s = document.createElement('span');
      s.className = 'step live';
      s.textContent = name;
      work.insertBefore(s, work.querySelector('.stop'));
    });
    es.addEventListener('message', e => { $('messages').insertBefore(bubble(JSON.parse(e.data)), work); scrollEnd(); });
    es.addEventListener('error', e => {
      if (e.data) { const m = JSON.parse(e.data); $('status').textContent = m.message; }
    });
    es.addEventListener('done', () => { es.close(); work.remove(); currentRun = null; $('send').disabled = false; });
  }

  $('composer').addEventListener('submit', async e => {
    e.preventDefault();
    const text = $('input').value.trim();
    if ((!text && !pending.length) || currentRun) return;
    $('send').disabled = true;
    $('status').textContent = '';
    try {
      const out = await api('/api/chat', { method: 'POST', body: { text, attachments: pending } });
      $('input').value = '';
      pending = [];
      $('chips').replaceChildren();
      $('messages').append(bubble(out.message));
      follow(out.runId);
    } catch (err) {
      $('status').textContent = err.message === 'busy' ? 'Still working on the last message.' : err.message;
      $('send').disabled = false;
    }
  });
  $('input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) { e.preventDefault(); $('composer').requestSubmit(); }
  });
  $('input').addEventListener('input', () => { const t = $('input'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; });
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    $('status').textContent = 'Uploading...';
    try {
      const out = await api('/api/upload', { method: 'POST', body: fd });
      pending.push(out);
      const chip = document.createElement('span');
      chip.textContent = out.name;
      $('chips').append(chip);
      $('status').textContent = '';
    } catch (err) { $('status').textContent = err.message; }
    $('file').value = '';
  });

  // ---------- For You ----------
  async function loadTopics() {
    $('topic').hidden = true;
    $('topics').hidden = false;
    $('topics').innerHTML = '<p class="hint">Loading...</p>';
    const list = await api('/api/topics');
    if (!list.length) { $('topics').innerHTML = '<p class="hint">No topics are set up yet. See docs/TOPICS.md.</p>'; return; }
    $('topics').replaceChildren(...list.map(t => {
      const b = document.createElement('button');
      b.className = 'topic-card' + (t.error ? ' err' : '');
      b.innerHTML = `<strong>${esc(t.title)}</strong><span>${esc(t.error ? 'Could not load' : t.summary || '')}</span>`;
      b.onclick = () => openTopic(t.id);
      return b;
    }));
  }
  async function openTopic(id) {
    const t = await api(`/api/topics/${encodeURIComponent(id)}`);
    $('title').textContent = t.title;
    $('back').hidden = false;
    $('topics').hidden = true;
    $('topic').hidden = false;
    const updated = `<p class="hint">Updated ${time(t.updatedAt)}</p>`;
    $('topic').innerHTML = (t.error ? `<div class="card tone-bad">Could not load: ${esc(t.error)}</div>` : '')
      + (t.cards || []).map(card).join('') + updated;
  }
  $('back').addEventListener('click', () => show('foryou'));

  // ---------- tasks ----------
  async function loadTasks() {
    const all = await api('/api/tasks');
    const today = new Date().toISOString().slice(0, 10);
    const row = t => {
      const li = document.createElement('li');
      if (!t.done && t.due && t.due < today) li.className = 'overdue';
      li.innerHTML = `<input type="checkbox" ${t.done ? 'checked' : ''} aria-label="Done"><span>${esc(t.title)}</span>${t.due ? `<small>${esc(t.due)}</small>` : ''}`;
      li.querySelector('input').onchange = async e => { await api(`/api/tasks/${t.id}`, { method: 'PATCH', body: { done: e.target.checked } }); loadTasks(); };
      return li;
    };
    $('task-list').replaceChildren(...all.filter(t => !t.done).map(row));
    $('task-done').replaceChildren(...all.filter(t => t.done).slice(-30).reverse().map(row));
  }
  $('task-form').addEventListener('submit', async e => {
    e.preventDefault();
    await api('/api/tasks', { method: 'POST', body: { title: $('task-title').value, due: $('task-due').value || null } });
    $('task-title').value = ''; $('task-due').value = '';
    loadTasks();
  });

  // ---------- settings ----------
  function applyTheme(t) { if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }
  async function loadSettings() {
    const s = await api('/api/settings');
    $('set-theme').value = s.theme; $('set-quiet').checked = s.quietHours;
    $('set-quiet-from').value = s.quietFrom; $('set-quiet-to').value = s.quietTo;
  }
  for (const id of ['set-theme', 'set-quiet', 'set-quiet-from', 'set-quiet-to']) {
    $(id).addEventListener('change', async () => {
      const s = await api('/api/settings', { method: 'PUT', body: {
        theme: $('set-theme').value, quietHours: $('set-quiet').checked,
        quietFrom: $('set-quiet-from').value, quietTo: $('set-quiet-to').value } });
      applyTheme(s.theme);
    });
  }
  $('reset-btn').addEventListener('click', async () => { await api('/api/chat/reset', { method: 'POST' }); $('status').textContent = 'Fresh context.'; });
  $('logout-btn').addEventListener('click', () => { setToken(''); showLogin(); });
  $('push-btn').addEventListener('click', async () => {
    if (!config.vapidPublicKey) { alert('Push is not set up on the server. See docs/connectors/push.md.'); return; }
    const reg = await navigator.serviceWorker.ready;
    if (await Notification.requestPermission() !== 'granted') return;
    const key = Uint8Array.from(atob(config.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON() });
    $('push-btn').textContent = 'Notifications are on';
  });

  // ---------- start ----------
  async function start() {
    config = await api('/api/config');
    document.title = config.assistant;
    $('login').hidden = true;
    $('app').hidden = false;
    applyTheme((await api('/api/settings')).theme);
    await loadMessages();
    show((location.hash || '#chat').slice(1) in titles ? (location.hash || '#chat').slice(1) : 'chat');
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  start().catch(() => showLogin());
})();
