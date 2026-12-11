# The app UI

The front-end is plain HTML, CSS and JavaScript in `public/`. There is no build step:
the server serves the files from disk, so a browser reload shows a change.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The app shell: header, screens, composer, bottom bar, sheets, and the main script (chat, settings, reminders, the daily card screen) |
| `config.js` | Names, currency and time zone for the browser. The server serves it from `.env` |
| `field-notes.js/.css` | For You topic pages, the Chats list (inbox) and the chat threads, tasks ("Needs you") |
| `m3-kit.js` | Material 3 Expressive helpers: overlays, swipe actions, media, `keepScroll` (chats never jump) |
| `thought-bubbles.js/.css` | While the assistant works: glass step tiles around a light orb, notes as thought clouds, a step line that changes at least every 8 seconds |
| `thought-space.js/.css` | The same idea, floating mid-screen, for the voice call |
| `tool-logos.js` | Brand logos (Simple Icons, CC0) that the step tiles show for known tools |
| `topic-landing.js/.css` | The photo landing card at the top of each For You topic, with the main figure in large type |
| `viz-kit.js/.css` | Chart kit for topic pages: line, bars, tables, readouts; every chart has a table twin |
| `tasks-topic.js`, `calendar-topic.js`, `servers-topic.js` | Topic plugins on top of `viz-kit` (`window.KhalfanTopicPlugins`) |
| `topic-widgets.js/.css` | Weather, news and other small widgets in topic pages |
| `topic-swipe.js` | Swipe left and right between topics |
| `daily-card.js/.css` | The morning card that the brief job posts in the chat |
| `wa-media.js`, `wa-voice.js`, `wa-schedule.js` | Messaging extras: photo and video send (videos made small on the phone), voice notes, scheduled sends |
| `live-dictation.js` + worklets | Mic button: live dictation into the message field (needs `OPENAI_API_KEY`) |
| `live-voice.js` + `live-*.js` | Voice call with the assistant (needs `OPENAI_API_KEY`) |
| `read-cache.js` | Shows the last copy at once, then refreshes |
| `notification-route.js`, `sw.js` | Push notifications open the page they are about |
| `platform-compat.js` | Small fixes for Android WebView and iOS |

## Layout
- Phone: one screen at a time, bottom navigation bar.
- 600 px and wider (a fold phone open, a tablet): a navigation rail on the side.
- 840 px and wider: the chat list and the open chat side by side.
- Light and dark themes (the header button or Settings).

## The Chats list (inbox)
The list shows the assistant chat and every connected messaging account. With no
account connected, only the assistant chat shows. To connect WhatsApp, email or
Teams, implement the routes in `docs/connectors/messaging-api.md`; the UI then works
without changes (bubbles, replies, reactions, photos, voice notes, scheduled sends,
link previews, mentions).

## Rules that keep the UI good
- Charts lead with real history, and each chart has a table twin. No invented values.
- Never use colour alone for meaning; put the meaning in words too.
- A chat opens at the first unread message and never jumps while you read
  (`M3Kit.keepScroll`).
- Every push opens the thing it is about.
- Test at phone width (about 390 px), and at 840 px, in light and dark.

## Change the look
Colours, radii and fonts are CSS variables at the top of the `<style>` block in
`index.html` and in `field-notes.css`. The landing photos are in `public/hero/`
(`<topic>.webp` and a `<topic>-cut.webp` subject layer). Add a topic photo by adding
an entry to `PHOTOS` in `topic-landing.js`.
