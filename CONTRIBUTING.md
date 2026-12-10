# Contributing a mod

## Steps

1. Fork this repository.
2. Copy `templates/my-first-mod/` to a folder at the root named after your mod's id
   (`my-mod/`), and set the same `"id"` in `mod.json`.
3. Write `client.js`, `README.md` and `CHANGELOG.md`.
4. Run `python tools/check_mod.py my-mod` (Python 3.9+; with Node.js installed it also checks
   the syntax of `client.js`).
5. Open a pull request. The same check runs on it automatically.

To try a mod on your phone before publishing it, turn on **Allow local mods** in the
launcher's Mods tab and put your mod folder (or a `.zip` of it) in the folder you choose there.
Local mods are unsigned and run only on your device.

## Rules

The server enforces the first four; the review checks the rest.

- **Client code only.** A community mod has no `server` part. If your idea needs the server,
  describe it in an issue.
- **One mod, one folder at the root**, with `"id"` equal to the folder name: lowercase letters,
  digits and dashes, 2 to 48 characters. It cannot reuse the id of a mod in `official/` or
  `examples/`.
- **Store mods.** Community mods are always offered in the mod store; players install them
  themselves (`store.default` is `false` unless the team agrees otherwise).
- **Assets**: `.png .jpg .jpeg .wav .json .txt .csv .bin`, 512 KB per file, 1 MB per mod.
- **Bump `version`** and add a `CHANGELOG.md` entry for every change: players see an
  **Update** button and read the changelog before updating.
- **Name targets, not addresses.** Hook game methods by name (`{class, method, args}`), not by a
  bare address like `0xac0d06c`: addresses change with each game update.
- **Use the `m` API** (`m.hook`, `m.on`, `m.ui`…), not the raw runtime: it switches your hooks
  off with the toggle and cleans up when the mod is removed.
- **Respect players.** No collecting personal data, no requests to other servers, no hidden
  behaviour, nothing that could get an account banned or lose a player's Pokémon or items.
- **Readable code.** No minified or obfuscated code, no code downloaded at run time.

## Review

The team reads every line. Expect questions on what each hook does. A mod can be removed later
if it breaks after a game update or turns out to harm players; you can always send a fix.

## Licence

By opening a pull request you agree that your mod is published under the GNU AGPL v3 or later
with the [additional permission](LICENSE-EXCEPTION.md) that lets Project Haunter run it, and you
confirm the code is yours to give (no code copied from a source whose licence does not allow
it). Set `"license": "AGPL-3.0-or-later"` in `mod.json`. Another licence is possible only if it
allows the same use; ask in the pull request.
