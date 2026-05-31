"""Sign-ins from the app, on the internal network of the stack (never published).

The app posts what the person typed on its Connections page; passwords and client secrets pass through here once
and are never stored or logged, only the resulting tokens, encrypted. Every request carries the token this
service writes to app.internal at its start, so nothing else on the network can call it.

  POST /garmin/login       {user, email, password, mfa?}        -> {status: connected | mfa | invalid | error}
  POST /garmin/disconnect  {user}
  POST /oauth/start        {user, provider, client_id?, client_secret?, redirect_uri} -> {url} | {status: error}
  POST /oauth/finish       {user, state, code?, error?}          -> {status: connected | refused | unknown | error}
  POST /oauth/disconnect   {user, provider}
"""
from __future__ import annotations

import json
import logging
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import psycopg

from garmin_core.auth import GarminAuth
from garmin_core.errors import InvalidCredentials, MfaRequired

from . import oauth
from .cstore import ConnectorStore
from .oauth import OAuthStore
from .store import Store

log = logging.getLogger("sync.web")

PENDING_S = 15 * 60


class Service:
    def __init__(self, dsn: str, auth: GarminAuth, store: Store, oauth_store: OAuthStore, cstore: ConnectorStore) -> None:
        self.dsn, self.auth, self.store, self.oauth_store, self.cstore = dsn, auth, store, oauth_store, cstore
        # state -> (user, provider, client, redirect_uri, created): the client secret stays in memory only.
        self.pending: dict[str, tuple[str, str, dict[str, str], str, float]] = {}
        self.lock = threading.Lock()

    def publish_token(self) -> str:
        token = secrets.token_urlsafe(32)
        with psycopg.connect(self.dsn, autocommit=True) as c:
            c.execute(
                """INSERT INTO app.internal (key, value) VALUES ('sync_token', %s)
                   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()""",
                (token,),
            )
        return token

    # -- Garmin ------------------------------------------------------------------
    def garmin_login(self, b: dict[str, Any]) -> dict[str, Any]:
        user, email, password = str(b.get("user") or ""), str(b.get("email") or "").strip(), str(b.get("password") or "")
        if not self.store.profile_exists(user) or not email or not password:
            return {"status": "error", "message": "missing fields"}
        try:
            self.auth.login(user, email, password, mfa_code=str(b.get("mfa") or "").strip() or None)
        except MfaRequired:
            return {"status": "mfa"}
        except InvalidCredentials:
            return {"status": "invalid"}
        except Exception as e:  # noqa: BLE001 - Garmin down, rate limited, changed: say so, keep nothing
            log.warning("garmin login failed: %s", type(e).__name__)
            return {"status": "error", "message": str(getattr(e, "reason", "")) or type(e).__name__}
        finally:
            password = ""  # noqa: F841
        self.store.account_status(user, "connected", fresh_login=True)
        return {"status": "connected"}

    def garmin_disconnect(self, b: dict[str, Any]) -> dict[str, Any]:
        user = str(b.get("user") or "")
        self.auth._store.clear(user)  # noqa: SLF001 - the token store is the auth's
        self.store.account_status(user, "disconnected")
        return {"status": "disconnected"}

    # -- Strava and Withings -----------------------------------------------------
    def oauth_start(self, b: dict[str, Any]) -> dict[str, Any]:
        user, provider, redirect = str(b.get("user") or ""), str(b.get("provider") or ""), str(b.get("redirect_uri") or "")
        if provider not in oauth.PROVIDERS or not self.store.profile_exists(user) or not redirect.startswith(("https://", "http://")):
            return {"status": "error", "message": "bad request"}
        old = self.oauth_store.load(user, provider) or {}
        client = {
            "client_id": str(b.get("client_id") or "").strip() or old.get("client_id", ""),
            "client_secret": str(b.get("client_secret") or "").strip() or old.get("client_secret", ""),
        }
        if not client["client_id"] or not client["client_secret"]:
            return {"status": "error", "message": "client id and secret are needed"}
        state = oauth.new_state()
        with self.lock:
            now = time.time()
            self.pending = {k: v for k, v in self.pending.items() if now - v[4] < PENDING_S}
            self.pending[state] = (user, provider, client, redirect, now)
        self.cstore.add_pending(state, user, provider, redirect)
        return {"url": oauth.authorize_url(provider, client["client_id"], redirect, state)}

    def oauth_finish(self, b: dict[str, Any]) -> dict[str, Any]:
        state, user = str(b.get("state") or ""), str(b.get("user") or "")
        with self.lock:
            p = self.pending.pop(state, None)
        self.cstore.drop_pending(state)
        if not p or p[0] != user or time.time() - p[4] > PENDING_S:
            return {"status": "unknown"}
        _, provider, client, redirect, _ = p
        if b.get("error") or not b.get("code"):
            return {"status": "refused", "provider": provider}
        try:
            tokens = oauth.exchange(provider, client, str(b["code"]), redirect)
        except Exception as e:  # noqa: BLE001
            log.warning("%s sign-in failed: %s", provider, type(e).__name__)
            return {"status": "error", "provider": provider, "message": str(e)[:200]}
        self.oauth_store.save(user, provider, {**client, "redirect_uri": redirect, **tokens})
        self.cstore.account(user, provider, "connected", fresh=True)
        return {"status": "connected", "provider": provider, "account": tokens.get("account") or ""}

    def oauth_disconnect(self, b: dict[str, Any]) -> dict[str, Any]:
        user, provider = str(b.get("user") or ""), str(b.get("provider") or "")
        if provider not in oauth.PROVIDERS:
            return {"status": "error"}
        self.oauth_store.clear(user, provider)
        self.cstore.account(user, provider, "disconnected")
        return {"status": "disconnected"}


ROUTES = {
    "/garmin/login": Service.garmin_login,
    "/garmin/disconnect": Service.garmin_disconnect,
    "/oauth/start": Service.oauth_start,
    "/oauth/finish": Service.oauth_finish,
    "/oauth/disconnect": Service.oauth_disconnect,
}


def serve(service: Service, port: int) -> ThreadingHTTPServer:
    token = service.publish_token()

    class Handler(BaseHTTPRequestHandler):
        def _answer(self, code: int, body: dict[str, Any]) -> None:
            data = json.dumps(body).encode()
            self.send_response(code)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:  # noqa: N802
            self._answer(200 if self.path == "/health" else 404, {"ok": self.path == "/health"})

        def do_POST(self) -> None:  # noqa: N802
            if not secrets.compare_digest(self.headers.get("x-sync-token", ""), token):
                return self._answer(401, {"status": "error", "message": "unauthorized"})
            route = ROUTES.get(self.path)
            if not route:
                return self._answer(404, {"status": "error"})
            try:
                n = min(int(self.headers.get("content-length") or 0), 64 * 1024)
                body = json.loads(self.rfile.read(n) or b"{}")
                self._answer(200, route(service, body if isinstance(body, dict) else {}))
            except Exception as e:  # noqa: BLE001
                log.error("%s failed: %s", self.path, type(e).__name__)
                self._answer(500, {"status": "error"})

        def log_message(self, *_: Any) -> None:  # requests carry passwords: log nothing of them
            pass

    httpd = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    log.info("sign-in service on :%s", port)
    return httpd
