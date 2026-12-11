globalThis.KhalfanNotificationRoute = {
 topics: {
  security: "security",
  alert: "servers"
 },
 from(data = {}) {
  const id = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : "";
  const slug = value => typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(value) ? value : "";
  const messageId = id(data.messageId), conversationId = id(data.conversationId), notifId = id(data.notifId);
  const topic = messageId || conversationId ? "" : slug(data.topic) || this.topics[data.kind] || "";
  const tab = messageId || conversationId ? "chat" : topic || [ "brief", "topics" ].includes(data.kind) ? "you" : "chat";
  return {
   tab: tab,
   conversationId: conversationId || "main",
   messageId: messageId,
   topic: topic,
   notifId: notifId
  };
 },
 url(data) {
  const target = this.from(data);
  const query = new URLSearchParams({
   notification: "1",
   tab: target.tab
  });
  if (target.tab === "chat") query.set("conversationId", target.conversationId);
  if (target.messageId) query.set("messageId", target.messageId);
  if (target.topic) query.set("topic", target.topic);
  if (target.notifId) query.set("notifId", target.notifId);
  return "/?" + query;
 },
 parse(search) {
  const q = new URLSearchParams(search);
  if (!q.has("notification") && !q.has("activity") && !q.has("messageId") && !q.has("conversationId")) return null;
  return this.from({
   kind: [ "brief", "you" ].includes(q.get("tab")) ? "topics" : "message",
   topic: q.get("topic") || (q.get("tab") === "dash" ? "servers" : null),
   conversationId: q.get("conversationId"),
   messageId: q.get("messageId"),
   notifId: q.get("notifId")
  });
 }
};
