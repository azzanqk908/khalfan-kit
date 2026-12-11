export class LiveTranscript {
 constructor() {
  this.fragments = [];
  this.rows = [];
  this.seen = new Set;
 }
 add(event) {
  const role = event.type === "session.input_transcript.delta" ? "user" : event.type === "session.output_transcript.delta" ? "assistant" : null;
  if (!role || typeof event.delta !== "string" || !event.delta || !Number.isFinite(event.start_ms) || !Number.isFinite(event.end_ms) || event.end_ms < event.start_ms) return null;
  if (event.event_id && this.seen.has(event.event_id)) return null;
  if (event.event_id) this.seen.add(event.event_id);
  const fragment = {
   role: role,
   delta: event.delta,
   start_ms: event.start_ms,
   end_ms: event.end_ms
  };
  this.fragments.push(fragment);
  let row = this.rows.findLast(r => r.role === role && fragment.start_ms <= r.end_ms + 1600 && fragment.end_ms >= r.start_ms - 1600);
  if (!row) {
   row = {
    id: this.rows.length,
    role: role,
    start_ms: fragment.start_ms,
    end_ms: fragment.end_ms,
    fragments: []
   };
   this.rows.push(row);
  }
  row.fragments.push(fragment);
  row.start_ms = Math.min(row.start_ms, fragment.start_ms);
  row.end_ms = Math.max(row.end_ms, fragment.end_ms);
  row.text = row.fragments.map(f => f.delta).join("");
  return row;
 }
 context(limit = 12e3) {
  return this.rows.map(r => `${r.role === "user" ? (window.KK_CONFIG?.owner || "Owner") : "Voice assistant"}: ${r.text}`).join("\n").slice(-limit);
 }
}
