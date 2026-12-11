import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIcs, eventsBetween } from '../lib/ics.js';

const ICS = [
  'BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Team meeting', 'DTSTART:20260105T090000Z', 'DTEND:20260105T100000Z',
  'RRULE:FREQ=WEEKLY;COUNT=3', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:Holiday', 'DTSTART;VALUE=DATE:20260107',
  'DTEND;VALUE=DATE:20260108', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:Cancelled thing', 'STATUS:CANCELLED',
  'DTSTART:20260106T090000Z', 'END:VEVENT', 'END:VCALENDAR',
].join('\r\n');

test('reads events, skips cancelled ones', () => {
  const events = parseIcs(ICS);
  assert.deepEqual(events.map(e => e.title), ['Team meeting', 'Holiday']);
  assert.equal(events[1].allDay, true);
});

test('expands weekly repeats inside the window only', () => {
  const all = eventsBetween(parseIcs(ICS), new Date('2026-01-01T00:00:00Z'), new Date('2026-02-01T00:00:00Z'));
  assert.equal(all.filter(e => e.title === 'Team meeting').length, 3);
  const later = eventsBetween(parseIcs(ICS), new Date('2026-01-10T00:00:00Z'), new Date('2026-01-14T00:00:00Z'));
  assert.deepEqual(later.map(e => e.start.toISOString()), ['2026-01-12T09:00:00.000Z']);
});
