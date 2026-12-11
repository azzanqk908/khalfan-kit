// Private process-local snapshots. Writes and send status must never use this cache.
export class ReadCache {
  constructor({maxEntries=128,maxBytes=12*1024*1024,maxEntryBytes=1024*1024,now=Date.now}={}) {
    Object.assign(this,{maxEntries,maxBytes,maxEntryBytes,now});
    this.entries=new Map();this.bytes=0;
  }
  invalidate(matches=()=>true) {
    for(const [key,e] of this.entries) if(matches(key)) {
      e.invalidated=true;this.bytes-=e.bytes||0;this.entries.delete(key);
    }
  }
  clearErrors(matches) {for(const [key,e] of this.entries)if(matches(key)){e.error=null;e.retryAt=0}}
  trim() {
    for(const [key,e] of this.entries) {
      if(this.bytes<=this.maxBytes&&this.entries.size<=this.maxEntries)break;
      if(!e.promise){this.entries.delete(key);this.bytes-=e.bytes||0}
    }
  }
  snapshot(e,stale=false) {
    return {json:e.json,meta:{at:e.at,ageMs:Math.max(0,this.now()-e.at),stale,refreshing:!!e.promise,...(e.error?{error:e.error.message}:{})}};
  }
  read(key,loader,options={}) {
    const {ttl=20000,maxAge=600000,force=false,allowStale=true}=options;
    let e=this.entries.get(key);
    if(!e){
      // Even distinct concurrent reads are bounded; pending entries cannot be evicted.
      if([...this.entries.values()].filter(x=>x.promise).length>=this.maxEntries)return Promise.reject(new Error('Connections are busy. Try again shortly.'));
      e={json:null,bytes:0,at:0,ttl:0};this.entries.set(key,e);
    }else{this.entries.delete(key);this.entries.set(key,e)}
    const age=this.now()-e.at;
    if(!force&&e.json&&!e.error&&age<Math.min(e.ttl,maxAge))return Promise.resolve(this.snapshot(e));
    if(!force&&allowStale&&e.json&&age<maxAge){
      if(!e.promise&&!(e.retryAt>this.now()))this.load(key,e,loader,options).catch(()=>{});
      return Promise.resolve(this.snapshot(e,true));
    }
    if(e.promise)return e.promise;
    if(!force&&e.retryAt>this.now())return Promise.reject(e.error);
    return this.load(key,e,loader,{...options,ttl});
  }
  load(key,e,loader,options) {
    e.promise=Promise.resolve().then(loader).then(data=>{
      // A result started before a mutation cannot be returned or repopulate the cache.
      if(e.invalidated)return this.read(key,loader,{...options,force:true});
      const json=JSON.stringify(data),bytes=Buffer.byteLength(json);
      e.error=null;e.retryAt=0;e.at=this.now();e.ttl=typeof options.ttl==='function'?options.ttl(data):(options.ttl??20000);
      if(bytes<=this.maxEntryBytes){this.bytes+=bytes-e.bytes;e.bytes=bytes;e.json=json}
      else {this.bytes-=e.bytes;this.entries.delete(key);e.bytes=0;e.json=null}
      return {json,meta:{at:e.at,ageMs:0,stale:false,refreshing:false}};
    },error=>{
      if(e.invalidated)return this.read(key,loader,{...options,force:true});
      e.error=error;e.retryAt=this.now()+15000;throw error;
    }).finally(()=>{e.promise=null;this.trim()});
    return e.promise;
  }
}

// Different pages and threads still share an account's connection budget.
export function accountLimiter(limit=2) {
  const queues=new Map();
  return (account,fn)=>new Promise((resolve,reject)=>{
    let q=queues.get(account);if(!q){q={active:0,pending:[]};queues.set(account,q)}
    if(q.pending.length>=32){reject(new Error('Connections are busy. Try again shortly.'));return}
    const start=()=>{q.active++;Promise.resolve().then(fn).then(resolve,reject).finally(()=>{
      q.active--;const next=q.pending.shift();if(next)next();else if(!q.active)queues.delete(account);
    })};
    if(q.active<limit)start();else q.pending.push(start);
  });
}
