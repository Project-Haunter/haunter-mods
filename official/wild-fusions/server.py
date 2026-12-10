"""Server part of wild-fusions.

- api.on_spawn: now and then a wild spawn becomes a fused Pokémon (Necrozma Dusk Mane / Dawn
  Wings, Kyurem Black / White), at the rate of the "spawn_rate" setting.
- CATCH_POKEMON: a caught fused Pokémon splits back to its normal form (stats and moves of that
  form); the game shows its "Oh?" reveal (client.js) and the player gets bonus candy.
"""
from __future__ import annotations

import secrets
from typing import Any

import game_pb2 as p

from haunter.progression.ht_species import apply_stats, choose_gender, make_pokemon

FUSIONS: dict[str, tuple[int, int]] = {   # form name -> (species, form id)
    "NECROZMA_DUSK_MANE": (800, p.PokemonDisplayProto.Form.Value("Form_NECROZMA_DUSK_MANE")),
    "NECROZMA_DAWN_WINGS": (800, p.PokemonDisplayProto.Form.Value("Form_NECROZMA_DAWN_WINGS")),
    "KYUREM_BLACK": (646, p.PokemonDisplayProto.Form.Value("Form_KYUREM_BLACK")),
    "KYUREM_WHITE": (646, p.PokemonDisplayProto.Form.Value("Form_KYUREM_WHITE")),
}
FUSED_FORMS: frozenset[int] = frozenset(form for _, form in FUSIONS.values())


def _name(form: int) -> str:
    return next((n for n, (_, f) in FUSIONS.items() if f == form), str(form))


def _pool(game: Any, cfg: dict[str, Any]) -> list[tuple[int, int]]:
    wanted = cfg.get("forms") or list(FUSIONS)
    return [FUSIONS[n] for n in wanted if n in FUSIONS and FUSIONS[n] in game.forms]


def fused_pokemon(game: Any, species: int, form: int, level: int, ivs: list[int], rng: Any) -> Any:
    """A wild fused Pokémon (the form's own stats, types and moves)."""
    rules = game.forms[species, form]
    shiny_rate = float(getattr(game, "spawn_shiny_rate", 0) or 0)
    shiny = rng.random() < shiny_rate and (species, form) in getattr(game, "shiny_eligible", ())
    mon = make_pokemon(p, rules, species, level, ivs, shiny, choose_gender(game, species, rng))
    mon.pokemon_display.form = form
    return mon


def split(game: Any, mon: Any, level: float) -> int:
    """Turn a fused Pokémon back into its normal form, in place. Returns the normal form."""
    base = game.species[int(mon.pokemon_id)]
    mon.pokemon_display.form = int(base["form"])
    fast = base.get("fast_moves") or [base["moves"][0]]
    charged = base.get("charged_moves") or [base["moves"][-1]]
    if mon.move1 not in fast:
        mon.move1 = secrets.choice(fast)
    if mon.move2 not in charged:
        mon.move2 = secrets.choice(charged)
    if mon.move3 and mon.move3 not in charged:
        mon.move3 = 0
    apply_stats(mon, base, level, heal=True)
    return int(base["form"])


def register(api):
    def on_spawn(spawn):
        cfg = api.settings()
        rate = float(cfg.get("spawn_rate", 0.001))
        if rate <= 0 or spawn.rng.random() >= rate:
            return None
        pool = _pool(spawn.game, cfg)
        if not pool:
            return None
        species, form = spawn.rng.choice(pool)
        lo, hi = int(cfg.get("level_min", 25)), int(cfg.get("level_max", 35))
        level = spawn.rng.randint(min(lo, hi), max(lo, hi))
        floor = max(0, min(15, int(cfg.get("iv_min", 10))))
        ivs = [spawn.rng.randint(floor, 15) for _ in range(3)]
        mon = fused_pokemon(spawn.game, species, form, level, ivs, spawn.rng)
        mon.creation_time_ms = spawn.pokemon.creation_time_ms
        mon.pokemon_display.weather_boosted_condition = spawn.pokemon.pokemon_display.weather_boosted_condition
        mon.pokemon_display.location_card.CopyFrom(spawn.pokemon.pokemon_display.location_card)
        spawn.level = level
        api.log.info("fused %s placed at %.5f,%.5f", _name(form), spawn.lat, spawn.lng)
        return mon

    api.on_spawn(on_spawn)

    def on_catch(ctx):
        out = ctx.response
        if getattr(out, "status", 0) != 1 or int(out.pokemon_display.form) not in FUSED_FORMS:
            return None
        row = ctx.db.execute("SELECT data FROM pokemon WHERE id=? AND player_id=?",
                             (out.captured_pokemon_id, ctx.player_id)).fetchone()
        if not row:
            return None
        mon = p.PokemonProto.FromString(row[0])
        fused = int(mon.pokemon_display.form)
        lvl = ctx.db.execute("SELECT level FROM pokemon_levels WHERE pokemon_id=?",
                             (out.captured_pokemon_id,)).fetchone()
        split(ctx.game, mon, float(lvl[0]) if lvl else 25.0)
        ctx.db.execute("UPDATE pokemon SET data=? WHERE id=?", (mon.SerializeToString(), out.captured_pokemon_id))
        # The response: the caught Pokémon in its normal form, the encounter one stays fused, so
        # the client plays its "Oh?" reveal (client.js).
        out.pokemon_display.CopyFrom(mon.pokemon_display)
        bonus = max(0, int(api.settings().get("bonus_candy", 10)))
        if bonus:
            family = ctx.game.species[int(mon.pokemon_id)]["family"]
            ctx.db.execute("INSERT INTO candy VALUES(?,?,?) ON CONFLICT(player_id,family) DO UPDATE SET"
                           " count=count+excluded.count", (ctx.player_id, family, bonus))
            if len(out.scores.candy):
                out.scores.candy[0] += bonus
        api.notify(ctx.player_id, "split", {"species": int(mon.pokemon_id), "fused": fused,
                                            "name": _name(fused), "candy": bonus})
        return out

    api.on_rpc("CATCH_POKEMON", on_catch)
