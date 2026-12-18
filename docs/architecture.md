# Architecture

```
browser ── SvelteKit (pages, form actions) ──┐
AI app ─── MCP over HTTP (/mcp, OAuth) ──────┤
                                             ▼
                                   app (Node) ── Postgres
                                             │       ▲
                    internal network: sign-ins       │
                                             ▼       │
                                   sync (Python) ────┘ ── Garmin, Strava, Withings
```

- `apps/web`: one Node process serves the pages, the MCP server and its OAuth. Migrations (`apps/web/migrations`) run at start, after a copy of the database. Daily copies go to the volume `backups`.
- `apps/sync`: the Garmin loop (`python -m sync loop`), the connectors and the outbox of writes (`python -m sync connectors`) and the sign-in service for the app (`sync/web.py`), all started by `python -m sync serve`.

| Schema | What |
|---|---|
| `app` | accounts, sessions, invitations, settings of a person, MCP tokens, OAuth clients and grants, the log of tool calls |
| `training` | plans, workouts (`sessions`, with their items), templates, own exercises and their photos |
| `health` | synced days of each metric, activities and their streams, weight, planned events, the journal, sync state and requests, the outbox of writes, encrypted sign-ins (`secret_*`, opened only by the sync service) |

Every row of `training` and `health` has a `user_id`; every query is filtered by the person signed in or the owner of the AI connection (`lib/server/ctx.ts`).

| Where in `apps/web/src` | What |
|---|---|
| `lib/training`, `lib/health` | the logic of each part, pure files with tests, `*.server.ts` for the database |
| `lib/server/tools` | the tools of the AI coach |
| `lib/mcp` | the MCP protocol, OAuth, who a token acts for |
| `lib/ui`, `lib/shell`, `app.css`, `lib/ui.css` | shared pieces of the screens and the menu |
| `lib/i18n/locales/pl.json` | every text, by its English original |
| `routes/(app)` | screens of a signed-in person; `routes/(auth)` signing in |
