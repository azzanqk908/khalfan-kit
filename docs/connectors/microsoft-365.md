# Microsoft 365 (Outlook mail, calendar, Teams)

Uses Microsoft Graph with a device-code sign-in. Work accounts may need an admin
to approve the app.

## Ask the owner
1. Which account. If it is a work account, whether their IT allows third-party apps.
2. To register an app (or let you guide them) at https://entra.microsoft.com:
   App registrations, New registration, "Accounts in any organizational directory and
   personal Microsoft accounts", then Authentication, "Allow public client flows" = Yes.
   Copy the Application (client) ID into `.env` as `MS_CLIENT_ID`.
3. To sign in once with the device code you show them.

## Build
`connectors/microsoft/ms.py` with [MSAL for Python](https://github.com/AzureAD/microsoft-authentication-library-for-python):
- `PublicClientApplication` with a `SerializableTokenCache` saved in
  `connectors/microsoft/state/token-cache.json` (mode 600).
- `login`: device code flow; print the code and URL for the owner.
- Scopes (ask only for what is used): `Mail.Read`, `Mail.Send`, `Calendars.Read`,
  `Chat.Read`, `ChannelMessage.Read.All` (needs admin), `User.Read`, `offline_access`.
- Subcommands: `mail search|read|send`, `calendar list --from --to`,
  `teams chats`, `teams read --chat ID`.
- Refresh tokens silently with `acquire_token_silent`. If it fails, push one note to
  the owner: "Microsoft sign-in expired, run ms.py login".

## Persona line
```
- Work mail and Teams: python3 ../connectors/microsoft/ms.py mail search|read, teams chats|read. Work replies go from the work account, draft first, send on "send".
```

## Test
1. `ms.py calendar list --from today --to +7d` matches Outlook.
2. Send a test mail only to the owner's own address.
