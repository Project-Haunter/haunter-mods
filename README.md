# Project Haunter mods

Mods for Project Haunter: small JavaScript programs that run inside the game and add switches,
screens, information or new looks. Players install them from the **Mods** tab of the launcher.
Every mod is reviewed here before the server offers it.

- **Write a mod**: copy `templates/my-first-mod/`, read [docs/GUIDE.md](docs/GUIDE.md) (step by
  step), [docs/REFERENCE.md](docs/REFERENCE.md) (every function) and the mods in `examples/`.
- **Publish it**: open a pull request, see [CONTRIBUTING.md](CONTRIBUTING.md).
- **Autocompletion**: `types/haunter-sdk.d.ts` describes the whole `m` API (VS Code picks it up
  through `jsconfig.json`).

## What is in this repository

| Folder | What it holds |
|--------|---------------|
| `<mod-id>/` (at the root) | **Community mods.** Each folder is one mod; the game server loads them from here once merged. |
| `official/` | The project's gameplay mods, the ones players install. Changes to them are made by the team. |
| `examples/` | Example mods written to teach one feature each (widgets, textures, server routes, events…). Read them before writing your own. |
| `templates/` | A starting point for a new mod. |
| `docs/` | The guide and the API reference. |
| `types/` | TypeScript declarations of the mod API, for your editor. |
| `tools/check_mod.py` | Checks your mod the way the server does (run it before opening a pull request). |

## A mod in one minute

```
my-mod/
  mod.json       id, name, version, the switch shown in the in-game menu
  client.js      the code: the body of function (m, Haunter) { ... }
  README.md      shown on the mod's details page in the launcher
  CHANGELOG.md   shown there too, under "Changes"
  assets/        optional: images, JSON, sounds (1 MB in total)
```

```js
// client.js
m.on('encounter.start', () => {
  m.ui.encounterToast('Good luck!', false);
});
```

```
python tools/check_mod.py my-mod
```

## How a mod reaches players

1. You open a pull request; the team reads the code.
2. Once merged, the game server signs the mod and lists it in the mod store.
3. Players install it from the launcher. When you publish a new version (bump `version`), they
   see an **Update** button.

The game only runs mods signed by its server, so nothing from outside this review reaches
players. Mods run with the player's game: they must never collect personal data, send data
anywhere but the game server, or harm the player's account.

## Licence

The mods in this repository are under the **GNU AGPL v3 or later** (see [LICENSE](LICENSE)),
with an [additional permission](LICENSE-EXCEPTION.md) to run them inside Project Haunter, unless
a mod's `mod.json` names another licence. In short: you may reuse and change the code, but a
mod you build on it and share (or run for others on a server) must be published under the same
licence, with its source. The game engine the mods run on (the HDK) is not part of this
repository and is not covered.
