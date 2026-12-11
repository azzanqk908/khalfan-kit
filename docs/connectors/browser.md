# Sites with no API (a signed-in browser)

Some services (school parent apps, utility bills, banks with no export) have no API.
A browser on the server that stays signed in can read them.

**Warning:** check the site's terms. Read only. Never automate payments or form
submissions without the owner watching and approving each one.

## Build
1. Install Playwright: `npm i -D playwright && npx playwright install chromium`.
2. Keep one persistent profile in `connectors/browser/state/profile/`
   (`chromium.launchPersistentContext`).
3. First sign-in: run the browser with a visible window (or over VNC or a remote
   desktop) and let the owner sign in once. Most sites keep the session for weeks.
4. Write one script per site: `connectors/<site>/watch.mjs` opens the page, reads the
   data from the page (or from the JSON calls the page makes, which is more stable),
   and writes `data/<site>.json`.
5. A timer runs it (for example every 30 minutes). On "signed out", push one note to
   the owner, not one per run.
6. A topic page reads `data/<site>.json`.

## Tips
- Prefer the site's own JSON calls (watch the Network tab) over clicking through pages.
- Use a lock file so two scripts do not drive the same profile at once.
- Save files (PDFs, images) the site offers into `data/<site>/files/` and show them in
  the topic page.
