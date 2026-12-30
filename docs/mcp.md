# AI coach (MCP)

OpenTrenerino has an MCP server at `/mcp` (Streamable HTTP). Any model that speaks MCP is the coach: it reads the training and health of the person who connected it, writes plans and workouts, and puts workouts on the Garmin watch. Each person at home connects their own; a connection sees only that person's data.

## Connecting

Settings, AI coach shows the address of the server, for example `https://coach.example.org/mcp`.

**An AI app on the web** (claude.ai, ChatGPT): add the address as a custom connector. The app sends you to OpenTrenerino, where you sign in and allow it, read only or also to change plans and workouts. Return addresses of other apps on the web go to `MCP_REDIRECT_HOSTS`.

The AI app's servers must reach the MCP server over `https` on port 443. The app itself need not be on the internet: port 4501 answers only the MCP server and the OAuth endpoints those servers call (register, token, revoke), never a page. Put that port behind Tailscale Funnel or a proxy, and set `MCP_PUBLIC_URL` to its address. The page where you allow the connection stays at `PUBLIC_URL`, opened in your own browser, so it can stay private (in your tailnet or home network). With Tailscale:

```bash
echo "MCP_PUBLIC_URL=https://<your machine>.<tailnet>.ts.net" >> .env
docker compose up -d
tailscale funnel --bg --https=443 http://127.0.0.1:4501
```

The connector's address is then `https://<your machine>.<tailnet>.ts.net/mcp` (Settings, AI coach, shows it).

**A program on a computer** (Claude Code, Gemini CLI, Codex): create a token in Settings, AI coach, then for example:

```bash
claude mcp add --transport http opentrenerino http://localhost:4500/mcp --header "Authorization: Bearer otk_..."
```

Gemini CLI, `~/.gemini/settings.json`:

```json
{ "mcpServers": { "opentrenerino": { "httpUrl": "http://localhost:4500/mcp", "headers": { "Authorization": "Bearer otk_..." } } } }
```

A token is shown once; Settings, AI coach lists the connections, when each was last used and what the AI did, and removes any of them at once.

## Tools

`about` says who the connection acts for, whether it may write, the language and the time zone. Then:

- `training__*`: `overview`, plans (`create_plan`, `update_plan`, `set_active_plan`, `delete_plan`), workouts (`list_sessions`, `get_session`, `add_sessions`, `update_session`, `move_sessions`, `log_session`, `delete_sessions`, `link_entries` to join or separate a workout and a Garmin entry of its day), templates, the exercise library and photos, and `garmin_workout` / `mark_sent` to put a workout on the watch.
- `health__*`: `overview`, `activities`, `activity` (laps, zones, streams), the Garmin profile and zones, the journal, weight, and writes back to the sources (`send_workout`, `remove_workout`, `edit_activity`, `add_weight`, `copy_weights_to_garmin`, `sync_now`, `writes`).

A read-only connection sees only the reading tools. Every call is logged without its arguments or results.
