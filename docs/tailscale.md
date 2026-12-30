# Tailscale in Docker

OpenTrenerino can bring Tailscale along, so that it becomes its own machine in your tailnet instead of a port on the computer it runs on. Nothing changes for an install without it.

Two machines join your tailnet, both inside the app's network:

| Machine | Address | Who reaches it |
|---|---|---|
| `trenerino` | `https://trenerino.<tailnet>.ts.net` | the app, only your devices in the tailnet |
| `trenerino-mcp` | `https://trenerino-mcp.<tailnet>.ts.net` | the MCP server alone (no page), public through Funnel, for AI apps on the web |

Two machines, because Funnel opens a whole port to the internet, and claude.ai connects only on port 443: one name cannot be private for the app and public for the MCP server on the same port. The names can be changed with `TS_HOSTNAME` and `TS_MCP_HOSTNAME` in `.env`.

## Before: the Tailscale admin console

In <https://login.tailscale.com/admin>:

1. **DNS**: MagicDNS on, and **HTTPS Certificates** enabled.
2. **Access controls**: the policy has a `funnel` attribute for your devices (Tailscale adds it the first time you run `tailscale funnel` anywhere):

   ```json
   "nodeAttrs": [{ "target": ["autogroup:member"], "attr": ["funnel"] }]
   ```

## Start

In the app's folder, put the addresses in `.env` (with your tailnet's name, from the admin console's DNS page):

```bash
PUBLIC_URL=https://trenerino.<tailnet>.ts.net
MCP_PUBLIC_URL=https://trenerino-mcp.<tailnet>.ts.net
```

Then start with both Compose files:

```bash
docker compose -f compose.yml -f compose.tailscale.yml up -d --build
docker compose -f compose.yml -f compose.tailscale.yml logs tailscale tailscale-mcp | grep login.tailscale.com
```

Open each of the two links and add the machine to your tailnet (they wait for it). Their keys stay in the volumes `tailscale` and `tailscale-mcp`, so an update or a restart keeps them. Instead of the links, `TS_AUTHKEY` in `.env` can hold an auth key from the admin console (Settings, Keys); never put it in a file of the repository.

Every later update uses the same two files:

```bash
git pull
docker compose -f compose.yml -f compose.tailscale.yml up -d --build
```

## After

- **claude.ai**: the connector's address is `https://trenerino-mcp.<tailnet>.ts.net/mcp` (Settings, AI coach shows it).
- **Strava**: in strava.com/settings/api, Authorization Callback Domain `trenerino.<tailnet>.ts.net`.
- **Withings**: in the developer dashboard, Callback URL `https://trenerino.<tailnet>.ts.net/connect/oauth`.
- **Garmin**: nothing to change.

## From Tailscale on the host

If the app was reached through `tailscale serve` and `tailscale funnel` on the host, remove those once the new addresses work:

```bash
sudo tailscale serve status
sudo tailscale serve --https=<port of the app, e.g. 8449> off
sudo tailscale funnel --https=443 off
```

Only the entries that point at the app (`127.0.0.1:4500` and `127.0.0.1:4501`): `tailscale serve status` lists what else is there.
