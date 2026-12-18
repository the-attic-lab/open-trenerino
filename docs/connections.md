# Garmin, Strava and Withings

The `sync` service talks to them; the app never does. It syncs every `SYNC_INTERVAL_MINUTES` (30), runs the writes the app and the AI queue (workouts to the watch, titles, weigh-ins) within seconds, and does the sign-ins asked for on Settings, Connections.

- **Garmin Connect**: sign in with your Garmin e-mail and password (and the code, if Garmin asks). The password passes once through the sync service on the internal network and is never stored; only the login tokens are kept, encrypted. The first sync fetches up to five years back; Connections fetches older data on request. Garmin offers no public API for this: the service uses the same calls as Garmin's app, which Garmin may change.
- **Strava** and **Withings**: each person uses their own free API app (Strava: <https://www.strava.com/settings/api>, callback domain = the host of `PUBLIC_URL`; Withings: <https://developer.withings.com/dashboard/>, callback URL = `PUBLIC_URL` + `/connect/oauth`). Give its client ID and secret on Connections and allow access.

The tokens are encrypted with a key the sync service makes at its first start and keeps in the volume `sync` (or `TOKEN_ENCRYPTION_KEY`). The database alone cannot open them.

Without the web page, from a terminal on the server: `docker compose exec -it sync python -m sync login --profile <user id>`.
