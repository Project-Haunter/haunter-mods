"""Server part of the example-hello mod. Copy this folder to start a new mod.

register(api) is called once when the game server starts (or when the mod is enabled in the
Admin Studio). Everything a mod does goes through `api`; see packages/mods/README.md.
"""
from __future__ import annotations

import threading
from collections import Counter

_LOCK = threading.Lock()
_ENCOUNTERS: Counter[str] = Counter()


def register(api):
    greeting = str(api.config.get("greeting", "Hello"))

    # GET /mods/example-hello/hello, called by client.js with the player's auth header.
    def hello(req):
        with _LOCK:
            _ENCOUNTERS[req.player_id] += 1
            count = _ENCOUNTERS[req.player_id]
        return {"message": f"{greeting}! Encounter #{count} since the server started."}

    api.route("GET", "hello", hello)

    # Observe an RPC after the core server answered it. Return None to keep the response,
    # or a new payload to replace it.
    def on_encounter(ctx):
        api.log.debug("player %s started an encounter", ctx.player_id)
        return None

    api.on_rpc("ENCOUNTER", on_encounter)
