# Instructions for AI agents

OpenTrenerino is a self-hosted training coach's notebook: SvelteKit (pages, MCP server) and a Python sync service for Garmin, Strava and Withings, on Postgres. One household installs one copy. Screens are in Polish and English (the browser picks, the account's choice wins); code and documents are in English.

- A person wants to **use** it: [README.md](README.md#installation). Never change `POSTGRES_PASSWORD` after the first start, never run `docker compose down -v` or `opentrenerino restore` unless asked, let the person type their own passwords.
- You are the person's **coach**: connect over MCP ([docs/mcp.md](docs/mcp.md)), call `about`, then each part's `overview`.
- You **change the code**: read [docs/architecture.md](docs/architecture.md) and [docs/design.md](docs/design.md).

## Working on the code

| Command | What it does |
|---|---|
| `npm install --prefix apps/web` | libraries; Node 24 or newer |
| `npm run dev` | database and the app with reload at <http://localhost:4501> |
| `npm run check` | types, unit tests, translations; must pass before a commit |
| `npm run test:sync` | tests of the sync service, in its image |

Rules:

- Every query of `training` and `health` is filtered by `ctx.userId`. A new table has a `user_id` with `ON DELETE CASCADE`.
- A change to the database is a new numbered file in `apps/web/migrations`; never edit one that shipped.
- Every text on a screen goes through `t('English text')` and has its Polish translation in `apps/web/src/lib/i18n/locales/pl.json` (`npm run i18n --prefix apps/web` lists what is missing).
- Screens are built only from the shared pieces (`lib/ui`, `ui.css`) and the tokens of `app.css`; no colours typed by hand.
- A tool for the AI says in its description what it does and returns, declares `readOnly`, and checks its arguments.
- Only invented data in tests, examples and pictures. No names, addresses or tokens of real people.
