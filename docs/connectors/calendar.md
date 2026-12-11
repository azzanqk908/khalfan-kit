# Calendar

The built-in Calendar topic (`lib/calendar.js` and `lib/calendar-sources.js`) reads private iCal addresses.
The owner can also paste one address in the app under Settings.
This is read-only and needs no OAuth.

## Ask the owner
Which calendars to show. Then guide them to copy each private address:
- **Google Calendar**: calendar.google.com on a computer, Settings, pick the calendar,
  "Integrate calendar", copy "Secret address in iCal format".
- **Outlook / Microsoft 365**: Outlook on the web, Settings, Calendar, Shared calendars,
  "Publish a calendar", choose "Can view all details", copy the ICS link.
- **iCloud**: Calendar app, share the calendar as "Public Calendar", copy the link
  (change `webcal://` to `https://`).

Ask them to paste the addresses into `.env` themselves, or into a file you then read:
```
CALENDAR_ICS_URLS=https://calendar.google.com/calendar/ical/.../basic.ics,https://...
```
These addresses are secrets: anyone with one can read the calendar.

## Let the agent read the calendar in chat
Add a tiny CLI so the agent can answer "what is on Thursday?":
`connectors/calendar/cal.mjs` that imports `lib/ics.js`, fetches the addresses and
prints events between two dates as JSON. Add to `workspace/CLAUDE.md`:
```
- Calendar: node ../connectors/calendar/cal.mjs --from 2026-01-01 --to 2026-01-07
```

## Limits
`lib/ics.js` expands simple DAILY and WEEKLY repeats. For complex rules (monthly by
weekday, exceptions), install `node-ical` and use its `expandRecurringEvent`.

## Writing events
iCal addresses are read-only. To create events, use the Google Calendar API (OAuth,
`calendar.events` scope) or Microsoft Graph (see microsoft-365.md). Always confirm
with the owner before creating or changing an event with other people in it.
