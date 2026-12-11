// App settings for the browser. The server replaces this file with values from
// .env (ASSISTANT_NAME, OWNER_NAME, CURRENCY, TZ) when it serves /config.js.
// This static copy is the fallback.
(function () {
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const cfg = Object.assign({
    assistant: 'Khalfan',
    owner: 'You',
    currency: '',        // for example "USD" or "EUR"; empty hides the unit
    timeZone: browserZone,
    banks: {},           // short bank codes to names, for a spending connector
  }, window.KK_CONFIG || {});
  // Offset of the browser's zone, for code that builds local date strings.
  cfg.tzOffsetMs = (at = Date.now()) => -new Date(at).getTimezoneOffset() * 60000;
  cfg.offsetStr = (at = Date.now()) => {
    const m = -new Date(at).getTimezoneOffset(), a = Math.abs(m);
    return (m >= 0 ? '+' : '-') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
  };
  window.KK_CONFIG = cfg;
})();
