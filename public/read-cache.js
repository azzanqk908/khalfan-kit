globalThis.KhalfanReadCache = class {
 constructor(fetcher, {maxEntries: maxEntries = 64, maxBytes: maxBytes = 8 * 1024 * 1024, maxAge: maxAge = 6e5, now: now = Date.now} = {}) {
  Object.assign(this, {
   fetcher: fetcher,
   maxEntries: maxEntries,
   maxBytes: maxBytes,
   maxAge: maxAge,
   now: now
  });
  this.entries = new Map;
  this.bytes = 0;
 }
 entry(key) {
  let e = this.entries.get(key);
  if (!e) {
   if (this.entries.size >= this.maxEntries) {
    const old = [ ...this.entries ].find(([, v]) => !v.promise);
    if (!old) throw new Error("Conversations are still loading. Try again shortly.");
    this.bytes -= old[1].bytes;
    this.entries.delete(old[0]);
   }
   e = {
    at: 0,
    bytes: 0,
    listeners: new Set
   };
   this.entries.set(key, e);
  } else {
   this.entries.delete(key);
   this.entries.set(key, e);
  }
  return e;
 }
 peek(key) {
  const e = this.entries.get(key);
  return e?.value && this.now() - e.at < this.maxAge ? e.value : null;
 }
 invalidate(matches = () => true) {
  for (const [key, e] of this.entries) if (matches(key)) {
   e.invalid = true;
   this.bytes -= e.bytes;
   this.entries.delete(key);
  }
 }
 trim() {
  for (const [key, e] of this.entries) {
   if (this.entries.size <= this.maxEntries && this.bytes <= this.maxBytes) break;
   if (!e.promise) {
    this.bytes -= e.bytes;
    this.entries.delete(key);
   } else if (e.value && this.bytes > this.maxBytes) {
    this.bytes -= e.bytes;
    e.bytes = 0;
    e.value = null;
   }
  }
 }
 async read(key, {force: force = false, ttl: ttl = 2e4, onValue: onValue} = {}) {
  const e = this.entry(key), value = this.peek(key);
  if (value && onValue) onValue(value);
  if (!force && value && !e.error && !value._cache?.stale && this.now() - e.at < ttl) return value;
  if (onValue) e.listeners.add(onValue);
  if (!e.promise) {
   const freshUrl = key + (key.includes("?") ? "&" : "?") + "fresh=1";
   const put = value => {
    if (e.invalid) return;
    const size = JSON.stringify(value).length * 2;
    this.bytes -= e.bytes;
    e.bytes = size <= 1024 * 1024 ? size : 0;
    this.bytes += e.bytes;
    e.value = e.bytes ? value : null;
    e.at = this.now() - Math.min(this.maxAge, Math.max(0, value._cache?.ageMs || 0));
    e.error = null;
    this.trim();
    for (const listener of e.listeners) listener(value);
   };
   e.promise = (async () => {
    const retry = () => this.read(key, {
     force: true,
     ttl: ttl,
     onValue: value => {
      for (const listener of e.listeners) listener(value);
     }
    });
    const fetchValue = async url => {
     try {
      return await this.fetcher(url, {
       signal: AbortSignal.timeout(8e4)
      });
     } catch (error) {
      if (!e.invalid) throw error;
     }
    };
    let value = await fetchValue(force ? freshUrl : key);
    if (e.invalid) return retry();
    put(value);
    if (value._cache?.stale) {
     if (!force && value._cache.error && !value._cache.refreshing) throw new Error(value._cache.error);
     value = await fetchValue(freshUrl);
     if (e.invalid) return retry();
     put(value);
    }
    return value;
   })().catch(error => {
    e.error = error;
    throw error;
   }).finally(() => {
    e.promise = null;
    this.trim();
   });
  }
  try {
   return await e.promise;
  } finally {
   if (onValue) e.listeners.delete(onValue);
  }
 }
};
