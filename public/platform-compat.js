(() => {
 if (!Object.hasOwn) Object.defineProperty(Object, "hasOwn", {
  configurable: true,
  writable: true,
  value: (object, key) => Object.prototype.hasOwnProperty.call(object, key)
 });
 if (!Array.prototype.at) Object.defineProperty(Array.prototype, "at", {
  configurable: true,
  writable: true,
  value: function(index) {
   const length = this.length;
   let n = Math.trunc(Number(index) || 0);
   if (n < 0) n += length;
   return n < 0 || n >= length ? undefined : this[n];
  }
 });
 if (!AbortSignal.timeout) AbortSignal.timeout = milliseconds => {
  if (!Number.isInteger(milliseconds) || milliseconds < 0) throw new RangeError("Invalid timeout");
  const controller = new AbortController;
  setTimeout(() => controller.abort(new DOMException("The operation timed out", "TimeoutError")), milliseconds);
  return controller.signal;
 };
 if (!AbortSignal.any) AbortSignal.any = signals => {
  const controller = new AbortController, listeners = [];
  const cleanup = () => listeners.forEach(([signal, listener]) => signal.removeEventListener("abort", listener));
  for (const signal of signals) {
   if (!(signal instanceof AbortSignal)) {
    cleanup();
    throw new TypeError("Expected AbortSignal");
   }
   if (signal.aborted) {
    controller.abort(signal.reason);
    cleanup();
    break;
   }
   const listener = () => {
    controller.abort(signal.reason);
    cleanup();
   };
   listeners.push([ signal, listener ]);
   signal.addEventListener("abort", listener, {
    once: true
   });
  }
  return controller.signal;
 };
 if (!crypto.randomUUID) crypto.randomUUID = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
 };
})();
