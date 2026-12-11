# Deploy

The server listens on `127.0.0.1` only. To reach it from a phone, put HTTPS in
front of it. Push notifications and the service worker need HTTPS.

## Option A: Cloudflare Tunnel (no open ports)
Needs a domain on Cloudflare (free plan is fine).

1. Install `cloudflared` and run `cloudflared tunnel login`.
2. `cloudflared tunnel create assistant`
3. Write `~/.cloudflared/config.yml`:
   ```yaml
   tunnel: assistant
   credentials-file: /home/<user>/.cloudflared/<tunnel-id>.json
   ingress:
     - hostname: assistant.example.com
       service: http://127.0.0.1:3000
     - service: http_status:404
   ```
4. `cloudflared tunnel route dns assistant assistant.example.com`
5. Run it as a service: `sudo cloudflared service install`.
6. Optional extra lock: a Cloudflare Access application on the hostname (email
   one-time PIN or Google sign-in). Note: the Android wrapper cannot pass Access
   easily, so many people use Access for the browser host and a second hostname
   with only the `APP_TOKEN` for the app.

## Option B: Tailscale (private network)
1. Install Tailscale on the server and the phone, same account.
2. `tailscale serve --bg --https=443 http://127.0.0.1:3000`
3. Open `https://<machine>.<tailnet>.ts.net` on the phone.

## Option C: a reverse proxy (Caddy)
On a VPS with a public IP and a domain:
```
assistant.example.com {
  reverse_proxy 127.0.0.1:3000
}
```

## Run as a service (systemd, user units)
```bash
mkdir -p ~/.config/systemd/user
cp systemd/*.service systemd/*.timer ~/.config/systemd/user/
# Edit WorkingDirectory in the files if the repo is not at ~/khalfan-kit
systemctl --user daemon-reload
systemctl --user enable --now assistant.service
# Optional: the Claude-written brief instead of the built-in one (set DAILY_BRIEF=off in .env)
# systemctl --user enable --now assistant-brief.timer
loginctl enable-linger "$USER"   # keep user services running after logout
journalctl --user -u assistant -f
```

After changes to `server.js` or `lib/`: `systemctl --user restart assistant`.
Files in `public/` are served from disk; a reload in the browser is enough.

## Install on the phone
- Android Chrome: open the site, menu, "Add to Home screen" (or "Install app").
- iPhone Safari: Share, "Add to Home Screen". Web Push works on iOS 16.4+ only
  from the home screen app.
- For a real Android app (share sheet, widgets, native pushes): `mobile/README.md`.
