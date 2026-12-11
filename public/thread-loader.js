globalThis.KhalfanThreadLoader = class {
 constructor({fetchPage: fetchPage, apply: apply, blocked: blocked, onError: onError}) {
  Object.assign(this, {
   fetchPage: fetchPage,
   apply: apply,
   blocked: blocked,
   onError: onError
  });
  this.key = "";
  this.generation = 0;
  this.promise = null;
  this.value = null;
 }
 invalidate() {
  this.generation++;
 }
 request(key = this.key) {
  if (key !== this.key) {
   this.key = key;
   this.invalidate();
  }
  if (this.promise) return this.promise;
  if (this.blocked()) return Promise.resolve(this.value);
  this.promise = this.load().finally(() => {
   this.promise = null;
  });
  return this.promise;
 }
 async load() {
  while (!this.blocked()) {
   const generation = this.generation, key = this.key;
   let value;
   try {
    value = await this.fetchPage(key);
   } catch (error) {
    if (generation !== this.generation) continue;
    this.onError(error);
    return null;
   }
   if (generation !== this.generation) continue;
   if (this.blocked()) return this.value;
   this.value = value;
   this.apply(value);
   return value;
  }
  return this.value;
 }
};
