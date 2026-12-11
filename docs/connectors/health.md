# Health and running data

## Garmin
Garmin Connect has no free personal API. The
[garminconnect](https://github.com/cyberjunky/python-garminconnect) Python library
signs in like the website.
1. Ask the owner for their Garmin sign-in. They type it into `.env`
   (`GARMIN_EMAIL`, `GARMIN_PASSWORD`) or sign in once with a script that saves
   tokens in `connectors/garmin/state/` (preferred; then remove the password).
2. `connectors/garmin/garmin.py`:
   `activities --days 30`, `activity --id N` (splits, heart rate), `sleep --days 14`,
   `hrv --days 14`, `stats --date YYYY-MM-DD`.
3. A timer (every hour) writes `data/health.json` with daily rows: steps, sleep
   hours, resting heart rate, HRV, training load.
4. A Health topic (docs/TOPICS.md): line charts for the last 30 days, a stats row for today.

## Strava
Official API with OAuth. Make an app at https://www.strava.com/settings/api, do the
OAuth code flow once, save the refresh token in `connectors/strava/state/`.

## Apple Health
No server API. Options: the "Health Auto Export" iOS app posting JSON to a route you
add (for example `POST /api/health/import`, token protected), or a manual export zip.

## Coaching
The agent can act as a running coach with this data. Put the coaching rules (goal
race, paces, rest days) in a file the persona points to, for example
`workspace/notes/coaching.md`, and keep the plan in one JSON file that both the chat
and the topic page read.
