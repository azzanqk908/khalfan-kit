// Small chart and card renderers for the For You pages. Each chart also has a
// hidden table twin for screen readers. Card types: docs/TOPICS.md.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tone = t => t ? ` tone-${esc(t)}` : '';

  function table(series) {
    return `<table><tr><th>Label</th><th>Value</th></tr>${series.map(p => `<tr><td>${esc(p.label)}</td><td>${esc(p.value)}</td></tr>`).join('')}</table>`;
  }

  function bars(series) {
    const W = 320, H = 140, pad = 18;
    const max = Math.max(1, ...series.map(p => Number(p.value) || 0));
    const bw = (W - pad) / Math.max(1, series.length);
    const marks = series.map((p, i) => {
      const h = (Number(p.value) || 0) / max * (H - pad - 10);
      return `<rect class="mark" x="${pad + i * bw + 2}" y="${H - pad - h}" width="${Math.max(1, bw - 4)}" height="${h}" rx="3"><title>${esc(p.label)}: ${esc(p.value)}</title></rect>`;
    }).join('');
    const every = Math.ceil(series.length / 7);
    const labels = series.map((p, i) => i % every ? '' : `<text class="axis" x="${pad + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${esc(p.label)}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-hidden="true"><text class="axis" x="0" y="10">${max}</text>${marks}${labels}</svg>`;
  }

  function line(series) {
    const W = 320, H = 140, pad = 22;
    const vals = series.map(p => Number(p.value)).filter(Number.isFinite);
    if (vals.length < 2) return '<p class="empty">Not enough history yet.</p>';
    const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    const x = i => pad + i * (W - pad - 4) / (series.length - 1);
    const y = v => 8 + (1 - (v - min) / span) * (H - pad - 12);
    const d = series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(Number(p.value)).toFixed(1)}`).join('');
    const every = Math.ceil(series.length / 6);
    const labels = series.map((p, i) => i % every ? '' : `<text class="axis" x="${x(i)}" y="${H - 4}" text-anchor="middle">${esc(p.label)}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><text class="axis" x="0" y="12">${Math.round(max)}</text><text class="axis" x="0" y="${H - pad}">${Math.round(min)}</text><path class="stroke" d="${d}"/>${labels}</svg>`;
  }

  function card(c) {
    const h = c.title ? `<h3>${esc(c.title)}</h3>` : '';
    switch (c.type) {
      case 'hero':
        return `<div class="card hero">${c.icon ? `<img src="${esc(c.icon)}" alt="">` : ''}<div><b>${esc(c.value)}</b><div>${esc(c.title)}</div><small class="hint">${esc(c.meta)}</small></div></div>`;
      case 'stats':
        return `<div class="card">${h}<div class="stats">${(c.items || []).map(s => `<div class="stat${tone(s.tone)}"><b>${esc(s.value)}</b><small>${esc(s.label)}</small></div>`).join('')}</div></div>`;
      case 'list':
        return `<div class="card">${h}${(c.items || []).length ? `<ul class="rows">${c.items.map(r => `<li class="${tone(r.tone).trim()}"><span>${esc(r.title)}</span>${r.meta ? `<small>${esc(r.meta)}</small>` : ''}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</li>`).join('')}</ul>` : `<p class="empty">${esc(c.empty || 'Nothing here.')}</p>`}</div>`;
      case 'bars':
      case 'line': {
        const s = c.series || [];
        return `<div class="card chart" style="position:relative">${h}${s.length ? (c.type === 'bars' ? bars(s) : line(s)) + table(s) : '<p class="empty">No data from the source yet.</p>'}</div>`;
      }
      case 'note':
        return `<div class="card">${h}<p>${esc(c.text)}</p></div>`;
      default:
        return '';
    }
  }

  window.Viz = { esc, card };
})();
