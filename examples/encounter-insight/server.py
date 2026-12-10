"""Server part of encounter-insight: what only the server knows about the Pokémon in front of you.

GET /mods/encounter-insight/insight?species=147&iv=93&shiny=0 answers, for the calling player:
  - whether the species is missing from their Pokédex (never caught);
  - how many they own and the best IV among them, and whether this one beats it;
  - how many trainers of this server own one (a live rarity, server-wide).
The client shows it as an in-game toast during the encounter.
"""
from __future__ import annotations

import contextlib
from typing import Any

MAX_SPECIES = 1100


def _iv_pct(mon: Any) -> int:
    return round((mon.individual_attack + mon.individual_defense + mon.individual_stamina) / 45 * 100)


def collection(db: Any, player_id: str, species: int) -> dict[str, Any]:
    """The player's own Pokémon of one species, plus the server-wide owner count."""
    import game_pb2 as p  # on sys.path once the haunter package is imported

    owned = best = shinies = 0
    for row in db.execute("SELECT data FROM pokemon WHERE player_id=? AND species=?", (player_id, species)):
        mon = p.PokemonProto.FromString(row[0])
        if mon.is_egg:
            continue
        owned += 1
        best = max(best, _iv_pct(mon))
        shinies += 1 if mon.pokemon_display.shiny else 0
    caught = owned > 0
    if not caught:
        try:
            row = db.execute("SELECT MAX(caught) FROM pokedex_observations WHERE player_id=? AND species=?",
                             (player_id, species)).fetchone()
            caught = bool(row and row[0])
        except Exception:  # older database without the Pokédex table
            pass
    owners = db.execute("SELECT COUNT(DISTINCT player_id) FROM pokemon WHERE species=?", (species,)).fetchone()[0]
    trainers = db.execute("SELECT COUNT(*) FROM players").fetchone()[0]
    return {"owned": owned, "best_iv": best, "shinies": shinies, "caught": caught,
            "owners": int(owners), "trainers": int(trainers)}


def message(info: dict[str, Any], iv: int | None, shiny: bool) -> tuple[str, str]:
    """(text, tone) for the toast; tone is "new", "upgrade" or "info"."""
    if not info["caught"]:
        first, tone = "NEW! Not in your Pokédex yet", "new"
    elif info["owned"] == 0:
        first, tone = "You don't own one anymore", "new"
    elif iv is not None and iv > info["best_iv"]:
        first, tone = f"Upgrade! {iv}% beats your best {info['best_iv']}% (you own {info['owned']})", "upgrade"
    else:
        first, tone = f"You own {info['owned']} · best {info['best_iv']}%", "info"
    if shiny and info["shinies"] == 0:
        first += " · your first shiny!"
    others = info["owners"] - (1 if info["owned"] else 0)
    if others <= 0:
        second = "No other trainer on the server has one"
    else:
        second = f"{others} other trainer{'s' if others > 1 else ''} of {max(info['trainers'] - 1, others)} own{'' if others > 1 else 's'} one"
    return first + "\n" + second, tone


def register(api):
    def insight(req):
        try:
            species = int(req.query.get("species", ["0"])[0])
            iv_raw = req.query.get("iv", [""])[0]
            iv = int(iv_raw) if iv_raw != "" else None
        except ValueError:
            return 400, {"error": "species and iv must be integers"}
        if not 0 < species <= MAX_SPECIES or (iv is not None and not 0 <= iv <= 100):
            return 400, {"error": "species or iv out of range"}
        shiny = req.query.get("shiny", ["0"])[0] == "1"
        with contextlib.closing(api.connect()) as db:
            info = collection(db, req.player_id, species)
        text, tone = message(info, iv, shiny)
        return {"species": species, "message": text, "tone": tone, **info}

    api.route("GET", "insight", insight)
