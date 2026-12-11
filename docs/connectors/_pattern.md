# The connector pattern

Follow this for any service, including ones without a guide.

## Folder
```
connectors/<name>/
  README.md        what it does, commands, how it signs in
  <name>.py|.mjs   the command-line tool the agent calls
  state/           tokens, sessions, cursors (git-ignored, mode 700)
```

## Rules
1. **A command-line tool first.** The chat agent runs shell commands, so a small CLI
   with clear subcommands is the easiest thing for it to use:
   `mail.py search --query "invoice" --limit 10`, `mail.py read --id 123`.
2. **JSON output.** Print JSON to stdout, errors to stderr, and exit non-zero on failure.
3. **Read and act are separate subcommands.** `send`, `reply`, `delete`, `post` are
   their own subcommands. The persona in `workspace/CLAUDE.md` says to show a draft
   and wait for "send".
4. **Secrets stay out of code and chat.** Read them from `.env` or `state/`.
   If a sign-in needs a browser, run the sign-in once on the server and save the
   session in `state/`.
5. **Small output.** Cut long bodies (for example 2,000 characters) and give an id to
   read the rest. The agent's context is limited.
6. **One line in the persona.** Add the commands under "Connectors" in
   `workspace/CLAUDE.md`:
   `- Email: python3 ../connectors/mail/mail.py search|read (read); send needs the owner's OK.`
7. **Optional topic page.** If the data is worth a glance, add a topic: sources in `lib/sources.js` and a layout entry in `lib/topics.js` (docs/TOPICS.md).
   If the source is slow, a timer writes `data/<name>.json` and the topic reads it.
8. **Optional push.** For new important items, a timer script calls
   `POST /api/notify` (see docs/ARCHITECTURE.md). Push only what needs the owner.

## What to ask the owner
Ask only for decisions and things only they can do:
- Which account to use.
- To sign in on a page, or to make an app password, and where to put it.
- Which items deserve a push.

Do the rest yourself.

## Test
1. Run each read subcommand by hand and check the JSON.
2. Ask the chat agent a real question that needs the connector ("What did my bank
   email me this week?") and check the answer against the source.
3. For send commands, test only to the owner's own account.
