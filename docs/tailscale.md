# Tailscale in Docker

OpenTrenerino can bring Tailscale along, so that it becomes its own machine in your tailnet, `https://trenerino.<tailnet>.ts.net` (the name is `TS_HOSTNAME` in `.env`), instead of a port on the computer it runs on. Nothing changes for an install without it.

Two ways, set by `TS_SERVE` in `.env`:

| `TS_SERVE` | Who reaches the app | AI apps on the web (claude.ai) |
|---|---|---|
| `tailnet` (the default) | only your devices in the tailnet | no (programs on your devices with a token: yes) |
| `funnel` | anyone on the internet (Tailscale Funnel): the sign-in guards every page | `https://trenerino.<tailnet>.ts.net/mcp` |

With `funnel` the sign-in page faces the internet. Before you turn it on: a strong password used nowhere else; sign-up off (Settings, System; it is off once the first account exists); `opentrenerino users` shows who has an account.

## Before: the Tailscale admin console

In <https://login.tailscale.com/admin>:

1. **DNS**: MagicDNS on, and **HTTPS Certificates** enabled.
2. For `funnel`, **Access controls**: the policy gives your devices the `funnel` attribute (Tailscale adds it the first time you run `tailscale funnel` anywhere):

   ```json
   "nodeAttrs": [{ "target": ["autogroup:member"], "attr": ["funnel"] }]
   ```

## Start

In `.env` (with your tailnet's name, from the admin console's DNS page):

```bash
PUBLIC_URL=https://trenerino.<tailnet>.ts.net
TS_SERVE=funnel
```

Then start with both Compose files and open the login link it prints:

```bash
docker compose -f compose.yml -f compose.tailscale.yml up -d --build
docker compose -f compose.yml -f compose.tailscale.yml logs tailscale | grep login.tailscale.com
```

The machine waits for the link. Its key stays in the volume `tailscale`, so updates and restarts keep it. Instead of the link, `TS_AUTHKEY` in `.env` can hold an auth key from the admin console (Settings, Keys); never put it in a file of the repository.

Every later update uses the same two files:

```bash
git pull
docker compose -f compose.yml -f compose.tailscale.yml up -d --build
```

Sign-in attempts are counted per visitor: Tailscale puts the visitor's address in `X-Forwarded-For` (replacing any a visitor sent), and the app reads it there (`ADDRESS_HEADER`, set by `compose.tailscale.yml`).

## After

- **claude.ai** (with `funnel`): the connector's address is `https://trenerino.<tailnet>.ts.net/mcp` (Settings, AI coach shows it).
- **Strava**: in strava.com/settings/api, Authorization Callback Domain `trenerino.<tailnet>.ts.net`.
- **Withings**: in the developer dashboard, Callback URL `https://trenerino.<tailnet>.ts.net/connect/oauth`.
- **Garmin**: nothing to change.

## From Tailscale on the host

If the app was reached through `tailscale serve` or `tailscale funnel` on the host, remove those once the new address works. `sudo tailscale serve status` lists them; remove only the ones that point at the app (`127.0.0.1:4500`, `127.0.0.1:4501`), e.g.:

```bash
sudo tailscale serve --https=8449 off
```
