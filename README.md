<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.svg">
    <img src="docs/readme/logo-light.svg" alt="OpenTrenerino" width="420">
  </picture>
</p>

<p align="center">
  <b>Your training, your plan and your health data in one place, on your own computer.</b><br>
  Plans, a workout log with a timer, exercises, running and health data from Garmin, Strava and Withings. In Polish and English.
</p>

<p align="center">
  <a href="#installation">Install</a> ·
  <a href="CHANGELOG.md">What is new</a> ·
  <a href="docs">Documentation</a> ·
  <a href="docs/mcp.md">AI coach</a>
</p>

![Today: what is planned, readiness, sleep and HRV from the watch, and the week of an invented runner](docs/readme/today.png)

The coach is the AI you already use: Claude, ChatGPT, Gemini or another model connects to OpenTrenerino over MCP, reads your training and health, writes the plan and puts the workouts on your Garmin watch. The app itself has no chat.

- **Yours.** It runs at home, on a computer or a NAS. No account with us, no telemetry. The code is open.
- **Any AI.** One MCP server for every model; each person at home connects their own.
- **Your watch.** Workouts go to Garmin; sleep, HRV, readiness and activities come back.

## What it does

### Plans the week

![The calendar of an invented week: workouts of the plan, done ones filled](docs/readme/calendar.png)

- One active plan at a time, workouts on days, the week at a glance and a calendar.
- A workout is made of anything: a run with steps for the watch, exercises with sets, the sauna.

### Logs the workout

![A set opens with its values and the timer; ending the work ticks it and starts the rest, then the next set](docs/changes/workout.webp)

- Sets with reps and weight, what you did last time and your records.
- A timer for work and rest: one tap ends the work, ticks the set and starts the rest.
- The plates for the bar, the muscles that worked.

### Sums up the year

![Activities, Years: every year in a row, then one year on a page: every day, week by week, the best efforts, for one kind of training or all of them](docs/changes/year.webp)

- Running, cycling, the gym or everything at once, chosen at the top.
- Every day of the year, week by week, the longest streak of weeks.
- Best efforts from 400 m to the marathon with personal bests, the firsts.
- "In a nutshell": a few lines to paste under a run.

### Shows running and health

![Activities: kilometres a week and every run in one table](docs/readme/activities.png)

![Health: readiness, sleep, HRV, Body Battery and the trend of one of them](docs/readme/health.png)

- Activities with the route, laps, heart rate, pace, power and cadence.
- Sleep, HRV, Body Battery, readiness, resting heart rate and weight, day by day.
- Your Garmin profile and zones, changed from here.

## Try it

With [Docker](https://docs.docker.com/get-started/get-docker/) on your computer, in an empty folder:

```bash
curl -fsSLO https://github.com/the-attic-lab/open-trenerino/releases/latest/download/compose.yml
echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env
docker compose up -d
```

Open <http://localhost:4500> and create an account. The same step by step, for a NAS and a home network: [Installation](#installation).

## Installation

You need a computer or NAS with [Docker](https://docs.docker.com/get-started/get-docker/) and Docker Compose 2, and about 1.5 GB of disk. Running, the app takes about 200 MB of memory with its database and the sync. It works on ordinary computers (amd64) and on 64-bit ARM.

1. Make a folder for it:

   ```bash
   mkdir opentrenerino && cd opentrenerino
   ```

2. Download the Compose file of the newest version:

   ```bash
   curl -fsSLO https://github.com/the-attic-lab/open-trenerino/releases/latest/download/compose.yml
   ```

3. Give the database a password of its own. Do it once, before the first start:

   ```bash
   echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env
   ```

4. Start it:

   ```bash
   docker compose up -d
   ```

5. Open <http://localhost:4500> and create an account. It becomes the administrator and closes sign-up.
6. In Settings, Connections, sign in to Garmin (and Strava or Withings if you use them). The history comes in over the next minutes.
7. In Settings, AI coach, take the address of the server and add it to your AI app.

You invite the rest of the household with a link from Settings, Household.

On a NAS without a terminal: make a project in its Docker app (Container Manager, Portainer), paste the Compose file and add `POSTGRES_PASSWORD` to its variables.

### NAS, home network and AI apps on the web

By default the app answers only on this computer. To open it to your home network, add to `.env`:

```bash
OPENTRENERINO_BIND=0.0.0.0
PUBLIC_URL=http://<address of the server>:4500
```

then `docker compose up -d`. Every setting is described in [.env.example](.env.example).

An AI app on the web (claude.ai, ChatGPT) reaches the MCP server from the internet, over `https` on port 443. Only the MCP server needs to be there: port 4501 serves it alone, without any page, so put that port behind Tailscale Funnel or a proxy, set `MCP_PUBLIC_URL` to its address, and the app stays private ([docs/mcp.md](docs/mcp.md)). Or let the app bring Tailscale along as its own machine in your tailnet, private or open to the internet with the MCP server at `/mcp`: [docs/tailscale.md](docs/tailscale.md). A program on your computer (Claude Code, Gemini CLI, Codex) needs only the home network and a personal token: [docs/mcp.md](docs/mcp.md). Do not open the port straight to the internet; see [SECURITY.md](SECURITY.md).

### When something does not work

| What you see | What to do |
|---|---|
| The page does not open | `docker compose ps` should say `healthy` for all three services; `docker compose logs app` says why not |
| `port is already allocated` | set another `OPENTRENERINO_PORT` in `.env` and start again |
| `password authentication failed` in the log | `POSTGRES_PASSWORD` was changed after the first start: put the old one back |
| It works here, not on another device | `OPENTRENERINO_BIND` is still `127.0.0.1`, or a firewall blocks the port |
| Forms say "Cross-site POST form submissions are forbidden" | `PUBLIC_URL` is not the address in the browser |
| Garmin, Strava or Withings do not sync | Settings, Connections shows the error; `docker compose logs sync` the details |
| Somebody cannot sign in | `docker compose exec app opentrenerino password <e-mail>` prints a new password |

To remove the app: `docker compose down` in its folder. With `-v` it also deletes all your data.

### Update

```bash
docker compose pull && docker compose up -d
```

Read [CHANGELOG.md](CHANGELOG.md) first: a line that begins with **To do:** needs a step from you. The app copies its database before it changes it.

### Backup

```bash
docker compose exec -T app opentrenerino backup > opentrenerino.dump
```

The app also copies its database every day into the volume `backups` and keeps the last 14 (`BACKUPS_KEPT`); they lie on the same disk, so keep a copy elsewhere too. To restore: `docker compose stop app`, then `docker compose run --rm -T app opentrenerino restore --yes < opentrenerino.dump` and `docker compose start app`. The key of the Garmin, Strava and Withings sign-ins is in the volume `sync`; without it you sign in to them again.

Moving from the earlier Assistant: [docs/import.md](docs/import.md).

### From the code

```bash
git clone https://github.com/the-attic-lab/open-trenerino.git opentrenerino
cd opentrenerino
docker compose up -d --build
```

## Working on the code

You need Node 24 or newer and Docker.

```bash
npm install --prefix apps/web
npm run dev       # database and the app with reload: http://localhost:4501
npm run check     # types, unit tests, translations
npm run test:sync # tests of the sync service
```

| Document | About |
|---|---|
| [AGENTS.md](AGENTS.md) | instructions for AI agents: installing the app and working on the code |
| [docs/architecture.md](docs/architecture.md) | what the app is made of |
| [docs/mcp.md](docs/mcp.md) | connecting an AI coach, and its tools |
| [docs/connections.md](docs/connections.md) | Garmin, Strava and Withings |
| [docs/design.md](docs/design.md) | the look and its rules |
| [docs/import.md](docs/import.md) | moving data from the earlier Assistant |

OpenTrenerino is not connected with Garmin, Strava, Withings, Anthropic, OpenAI or Google. The people, workouts and numbers in the pictures are invented.
