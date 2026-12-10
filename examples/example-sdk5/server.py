"""Server part of example-sdk5: a route, per-player saved values, and events sent to the client.

- GET /mods/example-sdk5/today: today's catches for this player (m.server.get('today')).
- After each CATCH_POKEMON answer: count it in the player's values (the same store the client
  reads with m.cloud) and send the client a "caught" event (m.server.on('caught', fn)).
"""
from __future__ import annotations

import time


def _today() -> str:
    return time.strftime("%Y-%m-%d")


def register(api):
    def counts(player_id):
        data = api.player_data(player_id)
        day = data.get("day")
        return data, (data.get("today", 0) if day == _today() else 0)

    def today(req):
        _, n = counts(req.player_id)
        return {"day": _today(), "catches": n}

    api.route("GET", "today", today)

    def on_catch(ctx):
        # The response is the server's CatchPokemonOutProto: count successful catches only.
        status = getattr(ctx.response, "status", None)
        if status is not None and int(status) != 1:  # 1 = CATCH_SUCCESS
            return None
        data, n = counts(ctx.player_id)
        n += 1
        data.set("day", _today())
        data.set("today", n)
        api.notify(ctx.player_id, "caught", {"today": n, "cheer": api.settings().get("cheer", "Nice")})
        return None  # keep the response as it is

    api.on_rpc("CATCH_POKEMON", on_catch)
