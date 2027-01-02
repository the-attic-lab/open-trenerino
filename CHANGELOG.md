# What is new

## Unreleased

- First version: training plans with a calendar, the workout log with a timer, the exercise library, running and health data from Garmin, Strava and Withings, accounts for everyone at home and an MCP server for any AI model.
- The year in running: Activities, Years lists every year; a year's page has the distance by month, the records and personal bests (the fastest 5 km, 10 km and half marathon inside any run), lifetime firsts, the longest streak of weeks with a run, the gym, health, and a few lines to paste under a run.
- The MCP server on a port of its own (4501, `MCP_PUBLIC_URL`) for AI apps on the web, while the app stays private.
- Tailscale in Docker (`compose.tailscale.yml`): the app as its own machine, only in the tailnet or open to the internet with Funnel.
- System settings for administrators: whether anyone may sign up (off once the first account exists); `opentrenerino admin <e-mail>` makes an administrator.
- Sign-in attempts limited per visitor and per account.
- Pull to refresh in the app opened from the home screen of a phone: at the top of any page, pull down and let go to load its data again. A running timer and sets not saved yet stay.
- A set is ticked and unticked with a tap on the right end of its row, without opening it; the rest of the row still opens the set.
- The rest after a set can also be none, 15, 30 or 45 seconds; with none, ticking a set starts no rest.
