# Security

Report a weakness privately through GitHub's "Report a vulnerability" on this repository, not in an issue.

## What depends on you

- Keep the app on your home network, or behind a proxy with HTTPS or a VPN. Do not publish its port straight to the internet.
- An AI app on the web needs the app reachable from the internet over `https`: publish only through a proxy or Tailscale Funnel, keep the app updated, and use long passwords.
- Keep a copy of the database and of the volume `sync` on another disk.

## What the app does

- Passwords are hashed with scrypt; sessions, tokens and OAuth codes are stored only as hashes.
- The Garmin password and the client secrets of Strava and Withings pass once through the sync service and are never stored. The login tokens are encrypted with a key that lives in the volume `sync`, not in the database.
- An AI connection acts as its person, sees only that person's data and writes only when allowed. Every call is logged without its arguments.

## What leaves the server

- To Garmin, Strava and Withings: only what a connected person asked for, with their own sign-in.
- To the AI app a person connected: what its tools read for that person.
- Photos of exercises come once from the public-domain Free Exercise DB on GitHub when a person picks one.
- Nothing else: no telemetry.
