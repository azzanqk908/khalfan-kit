const CACHE = "khalfan-v111";

importScripts("/notification-route.js?v=20261115-1");

self.addEventListener("push", e => {
 let payload = {};
 try {
  payload = e.data.json();
 } catch {
  payload = {
   title: "Khalfan",
   body: e.data ? e.data.text() : ""
  };
 }
 e.waitUntil(self.registration.showNotification(payload.title || "Khalfan", {
  body: payload.body || "",
  icon: "/icons/icon-192.png",
  badge: "/icons/badge-96.png",
  data: payload.data || {},
  vibrate: [ 200, 100, 200 ]
 }).then(() => fetch("/api/push/ack", {
  method: "POST",
  headers: {
   "Content-Type": "application/json"
  },
  body: JSON.stringify({
   notifId: payload.data?.notifId || null
  })
 }).catch(() => {})));
});

self.addEventListener("notificationclick", e => {
 e.notification.close();
 const data = e.notification.data || {};
 e.waitUntil(clients.matchAll({
  type: "window",
  includeUncontrolled: true
 }).then(async list => {
  const client = list.find(c => new URL(c.url).origin === location.origin && new URL(c.url).pathname === "/");
  if (client) {
   try {
    await client.focus();
   } catch {}
   const acknowledged = await new Promise(resolve => {
    const channel = new MessageChannel;
    const finish = ok => {
     clearTimeout(timer);
     channel.port1.close();
     resolve(ok);
    };
    const timer = setTimeout(() => finish(false), 1200);
    channel.port1.onmessage = () => finish(true);
    client.postMessage({
     type: "open-notification",
     data: data
    }, [ channel.port2 ]);
   });
   if (!acknowledged) {
    const url = KhalfanNotificationRoute.url(data);
    await client.navigate(url).catch(() => clients.openWindow(url));
   }
   return;
  }
  return clients.openWindow(KhalfanNotificationRoute.url(data));
 }));
});

self.addEventListener("pushsubscriptionchange", e => {
 e.waitUntil((async () => {
  try {
   const {key: key} = await (await fetch("/api/push/key")).json();
   if (!key) return;
   const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
   const bytes = new Uint8Array([ ...raw ].map(c => c.charCodeAt(0)));
   const sub = await self.registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytes
   });
   await fetch("/api/push/subscribe", {
    method: "POST",
    headers: {
     "Content-Type": "application/json"
    },
    body: JSON.stringify(sub)
   });
  } catch (err) {}
 })());
});

self.addEventListener("install", e => {
 self.skipWaiting();
});

self.addEventListener("activate", e => {
 e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
 const url = new URL(e.request.url);
 if (e.request.method === "POST" && url.pathname === "/share") {
  e.respondWith((async () => {
   try {
    const form = await e.request.formData();
    await fetch("/api/share", {
     method: "POST",
     body: form,
     credentials: "include"
    });
   } catch (err) {
    return Response.redirect("/?shared=error", 303);
   }
   return Response.redirect("/?shared=1", 303);
  })());
  return;
 }
 if (e.request.method !== "GET" || url.origin !== location.origin) return;
 e.respondWith(fetch(e.request).then(res => {
  if (e.request.mode === "navigate" && res.ok) {
   const copy = res.clone();
   e.waitUntil(caches.open(CACHE).then(c => c.put("/", copy)).catch(() => {}));
  }
  return res;
 }).catch(() => e.request.mode === "navigate" ? caches.match("/").then(m => m || Response.error()) : Response.error()));
});
