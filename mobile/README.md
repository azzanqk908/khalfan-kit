# Android app (Capacitor)

The web app already installs as a PWA. A real Android app adds: the share sheet
("Share to assistant"), home screen widgets, native pushes and SMS access.

The simplest wrapper loads your HTTPS site in a WebView, so web changes reach the
phone at once with no new APK.

## Steps (for Claude Code)
1. Install a JDK 21 and the Android SDK (Android Studio, or the command-line tools).
2. In `mobile/`:
   ```bash
   npm init -y
   npm i @capacitor/core @capacitor/cli @capacitor/android
   mkdir -p www && echo '<!doctype html><title>Loading</title>' > www/index.html
   cp capacitor.config.example.json capacitor.config.json
   # edit appId, appName and server.url in capacitor.config.json
   npx cap add android
   npx cap sync android
   cd android && ./gradlew assembleDebug
   ```
3. The APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to the
   phone and install it (allow "install unknown apps").
4. For a release build, make a keystore with `keytool`, keep it out of git (the
   `.gitignore` covers `*.keystore` and `*.jks`), and store its password in a password
   manager.

## Sign-in in the app
The app stores `APP_TOKEN` in a cookie after the first sign-in, so the WebView stays
signed in. If you put Cloudflare Access in front of the site, use a second hostname
without Access for the app (see docs/DEPLOY.md).

## Next steps
- Share sheet: an `ACTION_SEND` intent filter in `AndroidManifest.xml` and a small
  plugin that passes the shared text or file to the web app, which uploads it.
- Native pushes: Firebase Cloud Messaging with `@capacitor/push-notifications`; the
  server sends with the Firebase Admin SDK.
- Widget: an `AppWidgetProvider` that fetches a small JSON from the server (for
  example `/api/topics/tasks`) every 30 minutes.

## Memory warning
Gradle builds and the Android emulator use a lot of RAM. Do not run both at once on
a small server. Run `./gradlew --stop` after a build.
