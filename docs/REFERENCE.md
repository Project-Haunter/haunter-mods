> Part of the Project Haunter mods repository. Some sections describe the project's own server
> tools (`ops/...`, the Admin Studio, building the APK): they are for the team running the
> server and are not in this repository. To check a mod, use `python tools/check_mod.py`.

# Project Haunter mods

A mod is a folder `packages/mods/<id>/` with:

| File          | Role                                                                    |
|---------------|-------------------------------------------------------------------------|
| `mod.json`    | Manifest (required)                                                     |
| `client.js`   | Client part: runs in the game, in the native runtime, through the HDK     |
| `server.py`   | Server part: Python plugin loaded by the game server                    |

Mods are built with the **HDK (Haunter Dev Kit)**: the client API (`m`, in the game) and the
server API (`api`, in the game server) below. In code and in `mod.json` it keeps its technical
name `sdk` (`"sdk": 5`, `/mods/sdk/...`, `haunter-sdk.js`).

A mod needs a client part, a server part, or both. **New to modding? Read the
[guide (GUIDE.md)](GUIDE.md) first**: it explains how mods run and walks through each feature.
This page is the reference. Start from [`example-loader/`](../examples/example-loader/) (the mod-loader
features) or [`example-hello/`](../examples/example-hello/) (pages, server route, menu button).
The Admin Studio page **System → Mods** (`/mods`) lists mods, their status and errors, and lets
admins enable or disable each one.

## mod.json

```json
{
  "id": "example-hello",            // = folder name, [a-z0-9][a-z0-9-]{1,47}
  "name": "Example: Hello Encounter",
  "version": "1.0.0",
  "description": "Shown in the Admin Studio",
  "sdk": 5,                          // HDK version the mod needs (1 to 6, see the guide)
  "enabled_by_default": false,       // until an admin changes it
  "store": { "default": true, "author": "Ash", "category": "Capture" },
                                     // optional: in the mod store, each player installs it or not
  "links": { "source": "https://github.com/…", "discord": "https://discord.gg/…" },
                                     // optional, https only (source, homepage, discord, issues, docs…)
  "license": "MIT",                  // optional, shown on the details page
  "requires": ["other-mod"],         // sdk 4: mods that must be loaded first (m.require)
  "client": {
    "file": "client.js",             // default client.js
    "delivery": "server",            // "server" (default) or "bundled", see below
    "kind": "toggle",                // "toggle" (default) or "feature"
    "section": "EXAMPLES",           // in-game Mods menu section (toggle only)
    "label": "Hello Encounter",      // in-game Mods menu label (toggle only)
    "key": "__haunterMyFlag",        // optional global the toggle drives
    "default": false,                // toggle value before the player touches it
    "settings": [                    // sdk 4: the player's settings page (m.settings)
      { "key": "loud", "label": "Loud", "type": "toggle", "default": true }
    ]
  },
  "server": { "module": "server.py" },
  "config": { "greeting": "Hello" }  // admin settings: api.settings() on the server, m.config in the client
}
```

(Comments are for this page only; `mod.json` is plain JSON.)

Files in the mod's `assets/` folder (PNG, JPG, WAV, JSON, TXT, CSV, BIN; 512 KB each, 1 MB in
all; names of letters, digits, `_ - . /`) are sent with a server-delivered mod (`m.assets`).
Player settings types: `toggle`, `number` (`min`, `max`, `step`), `choice` (`options`: values or
`{ value, label }`), `text` (shown, not edited). The ids `sdk` and `bundle` are reserved.

A toggle mod can own several switches instead of one: replace `key`/`label`/`default` with
`"toggles": [{"key": "__haunterA", "label": "A", "default": false}, ...]`. The mod is active while
any of them is on; `m.active(key)` tells one switch apart and `m.onToggle(key, fn)` reacts to it
(see [`advanced-throw/`](../official/advanced-throw/), [`skip-animations/`](../official/skip-animations/)). The menu
keeps a switch's saved value even while its mod is not installed: it comes back with the mod.
Two mods cannot own the same switch.

## Mod store

A mod with `"store"` in its `mod.json` is in the **mod store** (Project Haunter menu → *Mod
store*): each player installs or removes it, and it starts or stops at once, without a restart.
Installing also installs the store mods it `requires`; removing one stops the mods built on it.

- `store.default`: installed for a player who never chose (`true` keeps a mod everyone had).
- `store.author`, `store.category`: shown in the store (the category groups the list).
- The admin still decides what the catalog holds (enable / disable in the Admin Studio).
- Store mods are server-delivered (`"delivery": "server"`): every mod is listed in the signed
  index, and the client downloads and loads only what the player installed. The choices are saved
  on the server (`/mods/sdk/store`, table `mod_store_installs`), so they follow the account, and
  in a cache file so the right mods start before the server answers.
- Dev console: `Haunter.store.catalog()`, `Haunter.store.install(id)`, `Haunter.store.remove(id)`.

A mod's **details page** (launcher: tap a mod) shows its description, version, author,
licence, `links` (buttons that open the browser), and the `README.md` / `CHANGELOG.md` of its
folder (16 KB each; `#` headings, `**bold**` and `-` lists are rendered, as plain text).

### Community mods (third-party authors)

Third-party mods are proposed and reviewed **on GitHub**: a community mods repository where each
mod is a folder (`<id>/mod.json`, `client.js`, `assets/`, `README.md`, `CHANGELOG.md`). An author
opens a pull request; the team reads the code there and merges it. The server keeps a clone of
that repository in `data/mods-community/` (`git clone <repo> data/mods-community`, then
`git pull` to publish what was merged). The game server picks the change up at its next mod
check, lists those mods in the signed index and offers them in the mod store (run
`ops/mod_publish.py` again if the mods are hosted on the Internet).

Rules for the community folder (checked by the server, whatever the repository holds):

- **client code only**: a `server` part is refused (a server plugin runs inside the game server
  with full access, so it only comes from the project's own `packages/mods`);
- always in the mod store (`store.default` false unless the mod says otherwise), delivered and
  signed by the server;
- a community mod cannot take the id of a project mod.

They show a *Community* chip in the Admin Studio, where they are enabled or disabled like any
mod. The launcher shows *New* / *Updated* badges on store mods the player has not opened yet.

### The official mod repository (on the Internet)

`python ops/mod_publish.py` writes to `dist/mods/`:

- `mods-index.json`: the signed index (the same document as `GET /mods/index`);
- `packages/<sha512>.json`: one file per mod version (old ones are kept);
- `mods-bundle.json`: the old all-in-one bundle, for older APKs.

Host the folder anywhere (a GitHub release or Pages, a CDN), then give the bundle's address in
the server config (the index and packages are found next to it):

```json
"mods": { "repository_url": "https://example.org/project-haunter/mods-bundle.json" }
```

The server announces it in `/health` (`mods_url`), so it can change without a new APK. The
launcher downloads the index from there (with `If-None-Match`: nothing is downloaded when it
did not change) and only the packages that changed, and uses the game server only when the
repository is unreachable. The game checks the index signature and each package's SHA-512
whatever the source, so the host needs no trust and a modified file is refused. Publish again
after every mod change, from the server's own data so both give the same index. `mod_publish`
refuses to run while dev mode is on.

### Versions and updates (per mod)

The server signs an **index** (`GET /mods/index`): each mod with its version and the SHA-512 of
its **package** (`GET /mods/package?sha=…`: code, assets, menu entries). The admin's settings and
the store listing are in the index, so changing them downloads nothing. A client downloads only
the packages that changed and keeps them in a cache, checked against the signed index.

- **Store mods** stay at the version the player installed. When a newer one is out, the
  launcher's Mods tab shows an *Update* badge, `1.1.0 → 1.1.1` and an *Update to 1.1.1* button
  (the changelog is in the details page). The game switches at its next check or next start.
- **Store mods with a server part** (`server.py`) must match the server: the launcher's Play
  button becomes **Update & Play**, which downloads and applies the update before the game
  starts. If one changes while the game runs, it is updated at once (with a toast).
- **Mods outside the store** (installed by the admin for everyone) and **dev mode** always
  follow the server.

Files in the app's private folder: `haunter-mods-index.json` and `haunter-mods-packages.json`
(the game's verified caches), `haunter-mods-installed.json` (the version each store mod runs),
`haunter-mods-updates.json` (updates the player accepted in the launcher). The old
`GET /mods/bundle` stays for older APKs.

### The launcher's Mods tab

Players manage mods **before** the game starts, in the launcher (*Mods* tab); the in-game store
page stays as a fallback. The mods still run inside the game: the launcher only prepares files
the HDK reads at start (`packages/hdk/standalone/.../LauncherMods.java`):

- `haunter-mods-index.prefetch.json` and `haunter-mods-packages.prefetch.json`: the signed index
  and the packages the game lacks, downloaded when the player taps Play (repository first). The
  launcher does not trust them: the HDK checks the signature and each package's hash, then
  applies them. The mods run a few seconds after the game starts, even on the very first launch.
- `haunter-mods-store.json`: the player's store choices (the same `/mods/sdk/store` as in game).
- `haunter-local-mods.json`: the player's **own mods**, only while *Allow local mods* is on (off
  by default, with a warning). An own mod is a `.zip` (or a folder) holding `mod.json` +
  `client.js` (+ `assets/`, `README.md`, `CHANGELOG.md`), the same layout as
  `packages/mods/<id>/` without the server part. It comes from:
  - **the player's Mods folder**: turning *Allow local mods* on opens Android's folder picker,
    where the player creates or picks a folder (e.g. `ProjectHaunterMods`). The app gets a
    lasting grant to that folder only (no "all files" permission, any Android version). The
    folder is the source of truth: a mod deleted from it is removed, and *Delete* in the
    launcher deletes it there too. `Android/data/com.project.haunter/files/Mods/` also works
    (`adb push`);
  - **a URL** (`https://…zip`, e.g. a GitHub release): re-checked at every Play (ETag) and
    updated when it changed; a failed update keeps the copy the launcher has;
  - **a .zip file** picked with the file picker.

  Own mods are **not signed**: they run as the player's code, appear as *local (unsigned)* in
  the mod manager, never send error reports, and replace a server mod with the same id (to try
  a change before publishing it).

Rebuilding the launcher into an APK: `python ops/refresh_client_agent.py <apk> <out> --launcher`.

## Shipped mods

Four groups. Only the gameplay mods are for players; the others are off by default.

### Gameplay (for players)

In the mod store, installed by default (they used to ship inside the APK), except where noted.

| Mod | Delivery | Switches |
|-----|----------|----------|
| `iv-overlay` | store | Encounter IV Overlay |
| `storage-iv` | store | Storage IV |
| `shiny-scan` | store | Shiny Scan (Show on Map) |
| `shiny-sound` | store | Shiny Sound (Encounter) |
| `shiny-recolor` | store (not installed by default) | Shiny Recolor (sdk 8): the species the game ships without a shiny model or icon (Volcanion, Cosmog, Marshadow, Kubfu, Zarude on 0.439.0, found at start) get a hue-shifted look with `m.textures` when the server makes them shiny, on the map, in encounters and in icons. Admin config: `hue` (default 150), `hues` per species |
| `fast-catch` | store | Fast Catch |
| `skip-encounter-intro` | store | Skip Encounter Intro |
| `instant-spin` | store | Instant Spin PokéStops |
| `auto-dodge` | store | Auto Dodge (Raids & Gyms) |
| `skip-animations` | store | Skip Animations, Skip Gift Animations, Skip Team Rocket Dialogues |
| `new-catch-screen` | store | New Catch Screen |
| `new-raid-ui` | store | New Raid UI & Topper |
| `advanced-throw` | store | 100% Hit, Guaranteed Curveball, Excellent / Great / Nice Throw |
| `wild-fusions` | server + plugin, off by default | Rare wild Necrozma Dusk Mane / Dawn Wings and Kyurem Black / White (`spawn_rate`, levels, IV floor, forms in the settings). Caught, they split back to the normal form with the game's "Oh?" reveal, plus bonus candy. The admin turns it on |

### Examples (for mod makers, off by default)

| Mod | Delivery | What it shows |
|-----|----------|---------------|
| `encounter-insight` | server + plugin | A client asking its server part: in an encounter, a toast says whether the species is missing from your Pokédex, whether this one beats your best IV, and how many trainers of the server own one |
| `example-hello` | server + plugin | A menu page, a server route, an entry added to the game's own action menu of a Pokémon, a Pokéball menu button, and the search words `hundo` / `nundo` |
| `example-loader` | server | sdk 3: game classes by name, a patch on a Pokéball menu method, a button made from scratch in the menu, a badge on the layer above the game |
| `example-sdk5` | server + plugin | sdk 5: server events, cloud values, mod routes, player settings, languages, assets, core events |
| `example-texture-pack` | server | sdk 8: a pink Pikachu drawn in PNG (model and icon) and recolors, all in `assets/textures.json`; `client.js` is one line |
| `widget-gallery` | server | sdk 7: every `m.ui.kit` widget on one card (Pokéball menu > WIDGETS) and a scrolling grid of the 151 first Pokémon |

### Dev tools (off by default, never on a public server)

| Mod | Delivery | What it does |
|-----|----------|--------------|
| `ui-inspector` | server + plugin | Sends the game's screens to the server as text trees |

### Work in progress (not ready for players, off by default)

| Mod | Delivery | What it will be |
|-----|----------|-----------------|
| `player-market` | server + plugin | Player-to-player Pokémon marketplace |
| `rocket-shop` | server + plugin | Team Rocket shop: daily shadow Pokémon and admin offers, paid in Rocket coins |

The teleport switches and Wonder Trade stay in the core adapters (`haunter-teleport.js`,
`haunter-ui.js`): they are part of the menu and map UI rather than independent hooks.

### Client kinds

- **toggle**: the mod gets an entry in the in-game Mods menu. Its hooks only run while the
  global Mods switch (launcher) **and** its own toggle are on. Turning either off runs
  `onDisable` and makes every hook a no-op at once: no relaunch needed.
- **feature**: always active for every player (server-side gameplay that needs a client
  counterpart). No menu entry.

### Client delivery

- **bundled**: `build_agent.py` builds the code into `assembled-agent.js`, so it ships in the APK.
  Changing the code needs a new APK; no shipped mod uses it any more (prefer the server).
- **server**: the server signs the index and the game downloads the packages that changed
  (`GET /mods/index`, checked every few minutes; see *Versions and updates*). Enabling,
  disabling or updating such a mod in the Admin Studio reaches players without a new APK.

Server delivery is safe by construction: the index is signed with an Ed25519 key kept in
`packages/core/.private/mods-signing.json`, and `client_build.py` embeds its public half into
the agent at APK build time. A client only runs code signed by the server it was built for; it
refuses bad signatures, packages that do not match the index, older indexes (rollback) and
indexes for another client version. Keep
`.private/` secret, and build the APK on the server that serves it.

## Client API (`client.js`)

`client.js` is the body of `function (m, Haunter) { ... }`. Use `m` for everything: it gates
callbacks on the toggle, catches errors and cleans up on unload. A mod that throws 25 times is
quarantined until the next launch; it cannot crash the game.

| API | |
|-----|-|
| `m.hook(target, {enter(args), leave(retval)}, {always, name})` | Hook a function. `leave` runs only if `enter` ran; `this` is shared, `retval.replace(v)` changes the result. `always: true` runs even when off (data collection only). |
| `m.replace(target, ret, args, (original, ...args) => ...)` | Replace a function while active; the original runs when off. |
| `m.native(target, ret, args)` | Cached `native.fn`. |
| `m.resolve(target)` | Address of a target. |
| `m.tick(fn)` | Run every frame on the Unity main thread while active. |
| `m.onEnable(fn)` / `m.onDisable(fn)` | Toggle transitions, on the main thread. Restore any UI you changed in `onDisable`. |
| `m.active()` / `m.active(key)` | Is the mod active / is that one switch on (launcher switch included). |
| `m.onToggle(key, fn)` | `fn(on)` on the main thread when one switch of a multi-switch mod changes. |
| `m.on(event, fn, {always})` / `m.emit(event, payload)` | Events: `catch`, `fort.spin`, `pokemon.evolve`, `pokemon.powerup`, `pokemon.release`, `level.up` (sdk 4, the server's answer as an object), `encounter.start`, `encounter.end`, `encounter.pokemon`, `screen.open`, `screen.close`, `menu.open`, `menu.close`, `scene`, `scene.load` (sdk 4), `mods.bundle`, or your own. Returns an unsubscribe function. See [the guide](GUIDE.md#12-game-events-the-players-data-and-waiting). |
| `m.game.onResponse(protoName, fn, {always})` | `fn(data)` on the main thread each time the game reads that server answer (a class of `Holoholo.Rpc`, e.g. `'GetMapObjectsOutProto'`), as an object with the game's field names and enum values by name (sdk 4). Returns an unsubscribe function. |
| `m.game.player()`, `.items()`, `.candy()`, `.pokemon()` | The player's data from the server, as promises (or `cb(err, data)`) (sdk 4). |
| `m.wait(ms)`, `m.nextFrame()`, `m.waitUntil(test, {timeout})` | Promises resolved on the main thread (sdk 4). |
| `m.after(ms, fn)`, `m.every(ms, fn)` | Timers on the main thread, paused while the mod is off; return a cancel function (sdk 4). |
| `m.run(asyncFn)` | Runs an async function, reporting its errors like the mod's others (sdk 4). |
| `m.delegate(typeName, fn, {always})` | A game delegate (`System.Action`, `UnityAction`, `Func<...>`) running `fn` while the mod is active (sdk 4). |
| `m.assets.*` | The mod's files (sdk 4): `list()`, `has(path)`, `bytes`, `text`, `json`, `image(path)` (Sprite), `sound(path)` (WAV to AudioClip), `play(pathOrClip, {volume})`; the game's loaded assets by name: `gameSprite`, `gameSound`, `gameTexture`, `gameObject`, `gameNames(type, filter)`. |
| `m.lang`, `m.i18n(texts)`, `m.t(key, vars)` | Device language and translated texts with `{name}` placeholders; falls back to English, then the key (sdk 4). |
| `m.settings.get/set/all/onChange` | The player's settings declared in `client.settings` (sdk 4); the page is added to the menu for you. |
| `m.config` | The admin's settings for the mod (`config` of `mod.json`, edited in the Admin Studio) (sdk 4). |
| `m.export(value)` / `m.require(id)` | Share an API with mods that list this one in `requires` (sdk 4). |
| `m.game.pokemonStats(proto)` | From a `PokemonProto*`: `{species, cp, atk, def, sta, ivPct, level, cpm, shiny}` or `null`. |
| `m.game.pokemonName(species)` | Species name in the player's game language (main thread only; falls back to `"#<species>"`). |
| `m.game.pokemonFilter(word, test)` | A new word for the Pokémon list's search bar (sdk 2). `test(stats, proto)` returns `true` to show the Pokémon; `stats` is `m.game.pokemonStats(proto)` (can be `null`). The word works like the game's own ones, combined with them (`hundo&shiny`, `hundo,nundo`, `!hundo`), in any case. One word, no `& , \| ! :`; a word another mod already uses is refused. `test` only reads its arguments: it can run off the main thread. Returns an unregister function. |
| `m.pin(obj)` / `m.unpin(h)` / `m.alive(obj)` | Keep managed objects alive; check a Unity object still exists. |
| `m.storage.get(key, def)` / `.set(key, value)` | Per-mod JSON file on the device. |
| `m.cloud.get(key, def)` / `.set(key, value)` / `.delete(key)` / `.all()` | sdk 5. Promises. Per-player, per-mod values on the server (follow the player; 200 keys, 16 KB JSON each). Writable by the player's client: never trust them for anything of value. Server side: `api.player_data(player_id)`. |
| `m.server.on(event, fn, {mod, always})` | sdk 5. `fn(data, {mod, event})` when `server.py` calls `api.notify` / `api.broadcast` (within ~5 s). Returns an unsubscribe function. |
| `m.server.get(path, query)` / `m.server.post(path, body)` | sdk 5. The mod's own routes (`/mods/<id>/<path>`) as promises of the JSON; rejects on non-200 with `e.status`, `e.data`, the server's `"error"` as message. |
| `m.log` / `m.warn` / `m.error(...values)` | logcat (objects as JSON); in dev mode also `ops/mod_dev.py logs` on the server. |
| `m.http.get(path, cb)` / `m.http.post(path, body, cb)` | Request to the game server with the player's auth. `cb(err, status, text)`. |
| `m.ui.encounterToast(text, isError)` | Toast in the encounter UI (main thread). Returns `false` when no encounter screen can show it yet: retry from `m.tick`. |
| `m.ui.page(def)` | Register a custom screen in the Project Haunter menu (main thread). |
| `m.ui.open(id, params)` / `m.ui.refresh(id?)` / `m.ui.isOpen(id)` | Open a registered page, re-run its `build()`, or check if it is open. |
| `m.ui.window(def)` / `m.ui.openWindow(id, params)` / `m.ui.closeWindow(id?)` | Global overlay window that opens **anywhere** in the game (map, menus, combat). |
| `m.ui.hud(def)` / `m.ui.setHudVisible(id, visible)` | Persistent floating HUD widget/button anywhere on screen. |
| `m.ui.dialog(opts)` / `m.ui.toast(text, opts)` | Global modal dialog and floating toast notification anywhere in the game. |
| `m.ui.overlay(draw, { dim? })` | A full-screen layer above the whole game, drawn freely: `draw(c, overlay)` gets the same canvas as `ui.canvas` (`c.width` x `c.height`, about 1080 wide). Taps run `fn(overlay)`. Returns `{ close(), redraw(), isOpen() }` (or `null`); `redraw()` calls `draw` again (e.g. next line of a dialogue). `dim`: backdrop colour (default `#000000A8`), `false` for none; the backdrop blocks taps to the game. Closed when the mod unloads. |
| `m.ui.nativeModal({ title, message, image?, imageSize?, buttons?, onButton?, closeable? })` | Opens the game's own popup (the one item descriptions use). `image`: a `Sprite` shown large at the top (`imageSize` units, default 240). `buttons`: up to 6 `{ text, style? }` (`style`: `default`, `alt`, `outline`, `redOutline`), default one OK. `onButton(index)` runs on the main thread when a button is pressed (not when closed with X). `closeable` (default `true`) shows the X. Returns `false` if the popup could not open, so you can draw your own instead. Keep it short: a popup taller than the screen pushes its buttons off the bottom. |
| `m.ui.spriteFromPng(base64)` | Decode a base64 PNG into a Unity `Sprite` for custom icons/banners. |
| `m.ui.spriteFromPixels(w, h, fill, { border? })` | Draw a `Sprite` in code: `fill(px, w, h)` writes RGBA bytes, row 0 at the top (max 1024x1024; `border` = 9-slice pixels). Cache the result: each call makes a new texture. |
| `m.ui.gameSprite(name)` / `m.ui.gameSprites(filter?)` | Look up native game `Sprite` assets already loaded in memory (`Resources.FindObjectsOfTypeAll`). |
| `m.ui.onScreen(match, fn)` | React when any native `GuiController` opens/closes (`{ name, visible, controller }`). To change a screen, use `m.ui.screen` (below). |
| `m.ui.screen(match, fn)`, `m.ui.findScreen`, `m.ui.screens`, `m.ui.inspect` | Read and change the game's own screens: see [below](#the-games-own-screens-muiscreen). |
| `m.ui.mainMenuButton`, `m.ui.openGame`, `m.ui.openPage` | Pokéball menu buttons and the game's navigation: see [below](#the-games-own-screens-muiscreen). |
| `m.type(name)` | A game class by name (sdk 3): `.get/.set` (static fields and properties), `.call` (static methods), `.new(...)`, `.is(obj)`, `.values()` (enums), `.fields()`, `.methods()`, `.properties()`, `.typeObject`, `.fullName`, `.parent`. Generic classes and methods take their types between `< >`: `m.type('System.Collections.Generic.List<int>')`, `.call('GetComponent<UnityEngine.Canvas>')`; `.of(...types)` (sdk 4). See [the guide](GUIDE.md#5-reading-and-changing-the-game). |
| `m.obj(pointer)` | A game object as a wrapper (sdk 3): `.get/.set` (fields and properties), `.call(name or 'Name(int,string)', ...args)`, `.is(type)`, `.alive`, `.toArray()` / `.length` (arrays, lists), `.pin()` / `.unpin()`, `.className`, `.ptr`. Values convert both ways (numbers, booleans, strings, structs as `{ x, y }`, colors as `'#RRGGBB'`, objects as wrappers). |
| `m.patch(type, method, { before(ctx), after(ctx), always? })` | Run code before/after a game method (sdk 3). `ctx`: `self`, `args`, `arg(i)`, `setArg(i, v)`, `skip(result)` and `skipped` (sdk 4: the game's method does not run), `result`, `setResult(v)`, `state`, `method`. Every value type converts, floats and structs included (sdk 4). Several mods share one patch per method. Returns `{ detach(), method }` or `null`. See [the guide](GUIDE.md#6-reacting-to-game-methods-patches). |
| `m.unity.*` | GameObjects and components (sdk 3): `create(name, { parent, ui, active, keep })`, `addComponent`, `component`, `components`, `componentsInChildren`, `gameObject`, `transform`, `children`, `find(path)`, `findAll(type, { assets })`, `first`, `instantiate(original, parent, { keep })`, `destroy`, `alive`. What `create` / `instantiate` make is destroyed when the mod turns off (unless `keep`). See [the guide](GUIDE.md#8-unity-objects-from-scratch). |
| `m.ui.layer()` | The full-screen layer above the whole game (1080 units wide), as a node: `create(...)` your own elements there (sdk 3). |
| `m.il2cpp.*` | Raw IL2CPP access: `api`, `klass`, `method`, `call`, `getClass`, `objectNew`, `arrayNew`, `newString`, `readString`, `className`, `resolveClass`, `base`. Prefer `m.type` / `m.obj`. |
| `m.log(...)`, `m.id`, `m.meta` | |

### Custom menu pages (`m.ui.page`)

`m.ui.page({ title, label?, section?, id?, entry?, build(ui, params) })` adds a screen built from
the game's native menu widgets. All builders and button callbacks run on the Unity main thread.

- `id`: optional page id (omit for the mod's main page; sub-pages use `entry: false` and are opened via `ui.open(id, params)`).
- `entry`: `true` (default) adds an entry button at the bottom of the Project Haunter menu while the mod is active; `false` hides it.
- `back`: `true` (default) adds a `< Back` row at the top; `false` leaves it out. Back always returns to the menu's home screen: to go to another page, call `m.ui.open(id)` (`m.ui.open()` = the mod's main page).
- `theme`: `'rocket'`, `'market'`, or `{ bg, card, banner, pill, text, muted, accent, aura }`.
- `icon`: either a `species` number (`25`) or `{ species, shiny, form }`. Avoid missing font glyphs (`▸`, `▾`, `✓`); use plain ASCII or `•`.
- Inside `build(ui, params)`:
  - `ui.theme(nameOrObj)` — apply a page theme dynamically
  - `ui.headerBadge(text, { bg?, color?, width? })` — pill badge in the top-right header
  - `ui.banner(title, { subtitle?, bg?, gradient?, accent?, icon?, aura?, height? })` — hero banner
  - `ui.title(text, { color?, size? })` — centered section heading
  - `ui.tabs(items, activeId, onChange)` — horizontal tab bar
  - `ui.progress(value, max, { label?, color?, bg?, height? })` — progress bar
  - `ui.stepper(label, value, { min?, max?, step?, format?, onChange })` — `-` / value / `+` stepper row
  - `ui.image(spriteOrIcon, { height?, size? })` — centered Pokemon icon or custom `Sprite`
  - `ui.box(opts, fn)` / `ui.spacer(height)` — custom rounded container / vertical spacing
  - `ui.grid(columns, { spacing?, cellHeight? })` → `.card({ title, subtitle?, badge?, icon?, aura?, bg?, border?, onClick? })`
  - `ui.section(title)` → `.button(label, fn, { icon?, badge?, color? })`, `.text(label, { icon?, badge?, color? })`, `.toggle(label, val, fn, { icon? })`, `.spacer(height)` (chainable)
  - `ui.note(text, { color? })`
  - `ui.canvas(height, draw)` — a full-width block of `height` units where `draw(c)` places elements freely. `c.width` / `c.height`; positions are from the top-left, and a negative width/height means "up to that far from the right/bottom". Each helper returns a nested canvas of the same kind:
    - `c.rect(x, y, w, h, { color?, radius?, gradient?: [top, bottom], sprite?, sliced?, border?, borderWidth?, onClick? })`
    - `c.text(x, y, w, h, text, { size?, color?, align?: 'left'|'center'|'right'|'top'|..., bold?, wrap?, lineSpacing? })`
    - `c.icon(x, y, w, h, species | { species, shiny, form }, { fit?, aura?, auraSprite?, auraTint?, auraScale? })` — `fit` (default `0.9`) scales on the visible creature, not the padded sprite frame, so small and large Pokémon fill the box alike
    - `c.image(x, y, w, h, sprite, { color?, preserve?, sliced?, onClick? })`, `c.button(x, y, w, h, fn)` (invisible tap area)
  - `ui.header(draw, { extend? })` — draw the screen's header band yourself (the title is hidden) on a canvas over the native header. `extend: [left, bottom, right, top]` (default `[40, 10, 40, 80]`) grows it past the header rect: keep content 40 units in from the sides and 80 from the top.
  - `ui.open(id, params)`, `ui.refresh()`, `ui.back()`, `ui.close()`

### The game's own screens (`m.ui.screen`)

Needs `"sdk": 2`. Any screen of the game (a `GuiController`: Pokémon list, a Pokémon's page,
bag, profile, map HUD, menus...) can be read and changed. What a mod adds or intercepts through
a screen is undone when the screen hides, when the mod turns off and when it unloads.

```js
m.ui.screen('PokemonInfoGuiController', (s) => {        // or { onOpen(s), onClose(s) }
  const entry = s.find('FavoriteBtn').clone();          // a copy of the game's own button
  entry.setText('SELL ON THE MARKET');
  entry.onClick(() => { m.ui.open('sell'); s.find('Exit_btn').click(); });
});
```

| API | |
|-----|-|
| `m.ui.screen(match, fn \| { onOpen, onClose })` | `onOpen(screen)` once each time a matching screen is shown (also for one already shown when the mod turns on). `match`: `'*'`, a `RegExp`, or a case-insensitive part of the controller's class name. Returns an unregister function. |
| `m.ui.screens()` | Class names of the screens shown right now. |
| `m.ui.findScreen(match)` | The newest shown screen matching, or `null`; what you change through it is undone when the mod turns off. |
| `m.ui.wrap(obj)` / `m.ui.uiRoots()` | A Transform, GameObject or Component as a node / the root of every active UI canvas. |
| `m.ui.inspect(screenOrNodeOrMatch, depth?)` | Text outline of a subtree (see the UI Inspector below). |
| `m.ui.mainMenuButton({ label, icon?, page?, params?, onClick? })` | A new button in the Pokéball menu's top list (under SETTINGS), a copy of the game's own. `page`: a page id of the mod (`true` = its main page), opened in the Project Haunter menu; otherwise `onClick()` runs once the menu is closed. `icon`: a `Sprite` (default: the settings gear). |
| `m.ui.openGame(name)` | Opens a game screen as the Pokéball menu does: `pokemon`, `bag`, `pokedex`, `shop`, `battle`, `news`, `settings`, `camera`, `haunter` (the Project Haunter menu), `menu` / `closeMenu` (the Pokéball menu itself). `false` if it could not. |
| `m.ui.openPage(id?, params?)` | Opens the Project Haunter menu on a page of the mod, from anywhere (map, game screens). |

A **screen** is a node (below) for the controller's own object, plus `name`, `controller`,
`field(name \| offset)` (raw pointer of a field of the controller), `fieldNode(name \| offset)` (a
field holding a Component or GameObject, as a node) and `visible()`.

A **node** wraps one object of the game's UI:

- find: `find('A/B/C')` (children by exact name; `*` = first child, a number = index), `find('Name')` (whole subtree, breadth first), `find(fn)`, `findAll(partOfName | fn, max?)`, `child(nameOrIndex)`, `children()`, `parent()`, `path()`
- read: `name`, `text()` (first text of the subtree), `texts()` (`[{ node, text }]`), `active()`, `rect()` (`{ x, y, w, h }`), `components()` (class names), `component(className)`, `sprite()`, `button()`
- change: `setText(text)`, `setColor('#RRGGBB[AA]')`, `setSprite(sprite)`, `show()`, `hide()`, `setActive(bool)`, `setPos(x, y)`, `setSize(w, h)`
- buttons: `onClick(fn, { passThrough? })` runs `fn(node)` instead of the game's action (return `true` from `fn`, or pass `passThrough`, to run the game's action too); `click()` presses it like a tap
- add: `create(spec)` (sdk 3) makes a new element from real Unity components inside it: `{ name, anchor, x, y, w, h, margin, image, text, onClick, alpha, layout, inLayout, active }`, see [the guide](GUIDE.md#71-inside-a-game-screen-muiscreen--create); `clone(parent?)` copies the node (same look and animations as the game's); `canvas(draw, { x?, y?, w?, h? })` draws freely inside it with the same canvas as `ui.canvas`. All are removed with the screen
- `destroy()` removes an element the mod made; `gameObject` / `transform` give its objects for `m.obj` and `m.unity` (sdk 3)
- `tree(depth?)`, `alive()`

The game writes some texts again when it refreshes a screen (for example after a power-up): set
them from `onOpen`, and again from `m.tick` if they must stay. Most screens fill their content
just after they open: when an element is not found in `onOpen`, look again from `m.tick`.

**Screen data** (sdk 8). Some screens give what they show as plain data, so a mod does not
need to search the screen for it:

```js
m.ui.onScreenData('PokemonInfo', (d) => {          // on open, then each time it changes (swipe)
  m.log(d.pokemon.name + ' ' + d.pokemon.ivPct + '% level ' + d.pokemon.level);
});
const enc = m.ui.screenData('Encounter');           // or m.ui.findScreen('Encounter').data()
// enc.capture: [{ item: 1, chance: 0.15 }, { item: 2, chance: 0.22 }, ...]
```

| Screen | Data |
|--------|------|
| `PokemonInfoGuiController` (a Pokémon's page) | `pokemon` |
| `EncounterGuiController` (a wild encounter) | `pokemon` (wild: `id` null), `encounterId`, `encounterType`, `spawnPointId`, `location` `{ lat, lng }`, `capture` (the chance of each ball) |
| `PokemonInventoryGuiController` (the Pokémon storage) | `sortOrder`, `context`, `remoteTrade` |
| `ItemInventoryGuiController` (the bag) | `items` `[{ item, count, name }]`, `total` |
| `PokedexGuiController` (the Pokédex lists) | `category` (1 Pokémon, then G-Max, Mega...) |
| `PokedexInfoGuiController` (a Pokédex page) | `species`, `name`, `form`, `shiny`, `costume`, `gender`, `category` (the page shown, follows swipes) |
| `PlayerProfileGuiController` (the trainer profile) | `tab`, `player` `{ name, level, xp, prevLevelXp, nextLevelXp, kmWalked, caught, encountered, pokedex, stops, eggsHatched, evolutions, raidsWon, trades, ballsThrown, stats }` |

A `pokemon` (also `m.game.readPokemon(proto)` for any `PokemonProto`): `id` (a string, null when
wild), `species`, `name`, `nickname`, `cp`, `hp`, `maxHp`, `atk`, `def`, `sta`, `ivPct`, `cpm`,
`level`, `form`, `costume`, `gender`, `shiny`, `shadow`, `purified`, `lucky`, `favorite`, `moves`
(ids, fast move first), `moveNames` (read on first use), `heightM`, `weightKg`, `ball`,
`capturedMs`, `size`, and `proto` (the game's object, for anything else).

Names in the player's language, cached: `m.game.moveName(213)` ('Shadow Claw'),
`m.game.itemName(701)` ('Razz Berry'), `m.game.typeName(10)` ('Fire').
| `RaidApproachUIController` (a raid seen from its gym) | `gym` (name), `seed`, `level`, `pokemon` (the boss), `spawnMs`, `battleMs`, `endMs`, `serverMs`, `complete`, `free`, `scheduled`, `ball`, `megaShields`, `canJoin`, `playersInLobby`, `ticketUsed`, `remoteTicketUsed`, `freeTicket`, `lobbyJoinEndMs` |
| `RaidLobbyGuiController` (the raid lobby) | the same raid fields, plus `battleStarted`, `players`, `owner`, `private`, `joinEndMs`, `battleStartMs`, `battleEndMs` and `lobby` (the game's `LobbyProto`) |
| `GymBattleUIVNext` (a raid or gym battle) | `player` and `boss`: `{ species, pokemon, hp, energy, alive, megaShield }` (changes with every hit) |

Name raid screens in full or by a distinctive part (`'RaidApproach'`, `'RaidLobby'`): `'Raid'`
alone matches the first open screen whose name contains it, such as the pass dialog.

Other screens: `m.ui.defineScreenData('ShopGuiController', (c, h) => ({ ... }))` adds a reader
(`c`: the controller; `h`: `pokemon(proto)`, `byType(obj, typeName)` for fields whose name is
obfuscated, `list(v)`, `get(obj, name)`). Give `{ read, key }` instead, where `key` is a cheap
string that changes when the data does, and `onScreenData` will read the full data only when
that key changes. `m.ui.screenDataTypes()` lists the known screens. Never convert a
whole proto with `toJS`: a `PokemonProto` takes more than a minute and blocks the game.

**UI Inspector** (mod `ui-inspector`, section DEV TOOLS, off by default; enable it in the Admin
Studio): while it is on, each screen is sent to the server 1.5 s after it opens, and the floating
`UI` button sends every screen shown. Read them with `GET /mods/ui-inspector/dumps` and
`GET /mods/ui-inspector/dump?id=N` (your own dumps). Each line is
`name [components] "text"`, `(off)` for a hidden object:

```
PokemonInfoGui(Clone) [Canvas, ..., PokemonInfoGuiController]
  Content
    ActionMenu [Animator]
      List [Image, VerticalLayoutGroup]
        FavoriteBtn [Image, Button, Animator]
          Text [HoloText, LetterSpacing] "FAVORITE"
```

### Game widgets (`m.ui.widget`, `m.ui.kit`)

Needs `"sdk": 7`. A mod can use the game's own UI elements: buttons, cards, progress bars,
switches, sliders, text fields, candies, stars and stat bars. Each one is a **copy of a widget the
game keeps in memory** (a prefab, a pooled copy or one on a screen). The copy is injected with the
game's services (Zenject), as the game does, so it looks and behaves like the original. Copies are
removed when the mod turns off.

```js
const page = m.ui.layer();
const k = m.ui.kit;
k.button('SELL', () => m.ui.toast('sold'), { parent: page, anchor: 'bottom', y: 120, w: 500, h: 110 });
k.statsBar('ATTACK', 12, { parent: page, anchor: 'top', y: 400, w: 800, h: 90 });
k.candy(25, { parent: page, anchor: 'top-left', x: 60, y: 600, w: 120, h: 120 });
k.slider(0.5, (v) => m.log('volume ' + v), { parent: page, anchor: 'top', y: 800, w: 700, h: 80 });
```

| API | |
|-----|-|
| `m.ui.widget(cls, opts)` | A copy of a widget class (short name such as `PgoButton`, or `Ns.Class`). `opts`: `parent` (default: the overlay layer), `anchor`/`x`/`y`/`w`/`h` (as `node.create`), `template` (name or part of the name of the copy to use as model), `text`, `init` (data for `UIWidget<T>.Initialize`: a plain object becomes a `T` with those fields, an array is passed to `T`'s constructor), `onClick`, `name`, `inject: false`. Returns a node plus `comp`, `get`, `set`, `call`, `init(data)`, `on(event, fn)` (a UnityEvent such as `onClick` or `onValueChanged`), `place(opts)`. |
| `m.ui.widgets(filter?)` | The widget classes with a copy in memory now: `[{ class, count, names }]`. |
| `m.ui.widgetTemplates(cls, filter?)` | The copies of a class that can be models: `[{ name, active, asset }]`. |
| `m.ui.keepWidgets(classes)` | Keeps a hidden copy of each class as soon as it is in memory: now, or when a screen that has it opens (the Pokédex's widgets exist only while the Pokédex is open). After that, `m.ui.widget` makes it anywhere, for the rest of the session. Returns `{ kept, waiting }`; `m.ui.widgetsWaiting()` lists those still waiting. |
| `m.ui.kit` | Shortcuts. Design system: `button(text, onClick, { variant: primary/secondary/tertiary/text/alert/dark, size, icon })`, `card({ variant, layout })` (`.content`), `cardButton(text, onClick, { alt, icon })`, `progress(0..1)`, `ribbon(text, { color })`, `paginator(count, index)`, `iconToggle(on, onChange)`. Controls: `toggle(label, on, onChange)`, `slider(value, onChange, { min, max, whole })`, `input(text, onChange, { placeholder, onSubmit, limit })`, `dropdown(items, index, onChange)`, `spinner()`. Pokémon: `stars(0..4)`, `cp(current, target)`, `candy(family, { xl })`, `statsBar(label, value, { max })`, `trainer(name)`, `pokemon(species, { shiny, form, costume, gender, shadow, purified, mega, showName, silhouette, outline })` (the icon of the Pokémon list; it appears a moment later), `xpBar(current, max, { color })`, `reward(item, count)`, `loot(item)`, `filterPill(text, onClick)`. Lists: `list({ columns, cellW, cellH, spacing, padding, items, render(item, cell, i), batch, perFrame })`, the game's scroll view laid out as a grid (1 column = a list); with `items` + `render`, cells are made 40 at a time as the player scrolls, 4 per frame, so a long list never freezes the game; `.add(build)`, `.setItems(items)`, `.clear()`, `.count()`. HDK 8 adds: `tabs(count, index, onChange, { color })` (page dots with arrows), `incubator()`, `badge(type, rank, { onClick })` (a medal: `HoloBadgeType`, rank 0..4), `item(item, count, { background })` (an item in a round frame), `itemSprite(item)` (the game's sprite of an item, for `image`), `nameChip(species, { lang, onClick })`, `appraisal({ atk, def, sta } or proto, { background, animate })` (the appraisal bars). Each one takes the placement options of `m.ui.widget` (plus `scale`, HDK 8) and has setters (`setValue`, `setOn`, `setLabel`, `setIndex`, `setBadge`, `setItem`, `setIvs`...). |

Limits (0.439.0): `trainer()`'s avatar is drawn by a GPU panel that keeps its own size (72 px)
whatever `w`/`h`/`scale` say; the storage's sort button (`SortButtonWidget`) cannot be copied
(its services come from the storage's own container). `stars` and `input` placeholders follow
the asked size and text since HDK 8.

On the map, 251 of the game's 283 widget classes are in memory and can be copied at once. The
HDK loads two more itself (`ItemTipHologram`, the default catch card). The others come with
their screen: the Pokédex, Max Battles, trainer battles, Party Play, Pokémon selection, gifts.
Call `m.ui.keepWidgets([...])` when the mod starts: the first time the player opens such a
screen, a copy is kept. When a class is not available, `m.ui.widget` throws an error that says
which screen brings it.

Every class loaded on the map has been copied once (`packages/hdk/v0.439.0/widget-census.json`):
289 classes, none failed; 279 show something with no data, 10 are containers that show only
once filled with `init`. Without `w`/`h`, a widget takes the size drawn in its prefab, else its
preferred size, else 300 x 150: many widgets are sized by their screen's layout.

`encounter.pokemon` carries `m.game.pokemonStats()` plus `source` (`Wild`, `Quest`, `Rocket`,
`Lure`, `Raid`), once per encounter response. It is raised while the response is parsed, not on
the main thread: store what you need and act from `m.tick` or an HTTP callback.

A **target** (for `m.hook`, `m.replace`, `m.native`, `m.resolve`) names game code in a way that
survives a game update (HDK 6):

| Form | Use it for |
|---|---|
| `{ class: 'Ns.Class', method: 'Name', args: 1, rva: 0x… }` | a method with a real name |
| `{ class, method, params: ['int', 'Ns.Type'], rva }` | an overload (parameter types; a short name matches the end of the full one) |
| `{ class, params, returns: 'Ns.Type', static: false, rva }` | an obfuscated method (`bunh`, `kog`…): matched by signature, any name |
| `{ class: 'Ns.Outer+*', method: 'MoveNext', pattern: '0b 11 40 b9 …', at: 8, scan: 0x3f00, rva }` | a place inside a method, e.g. in a coroutine (`+*`: every nested type). `pattern` (hex bytes, `??` wildcards) must not cover the hooked instruction; `at` is the target's distance from the hit (negative: pattern after the target) |
| `'Ns.Class::Method/argc'` | short form of the first line, no rva |
| a bare number `0xac0d06c` | 0.439.0 only; `ops/mod_check.py` warns |

An `rva` is used only on the game build it was read from (0.439.0; `rvas: { '<version>': n }`
names another). There, the name / signature / pattern is still resolved and **cross-checked**:
`Haunter.targets()` (dev console) lists every target with `check: 'ok' | 'drift' | 'error'`,
and the log says `[HDK] target …: metadata resolves to …` on a mismatch. On any other build only
the metadata is used, so a mod whose targets are all `ok` keeps working after an update as long
as the game keeps those names and code shapes. A signature or pattern that matches more than one
place is refused, never guessed.

The core adapters (`packages/hdk/v0.439.0/adapters/`) use the same targets through
`haunterAt(spec, '<adapter>')` (defined in haunter-auth.js): it goes through `Haunter.target` once
the HDK is loaded, and for haunter-auth.js's own early hooks it resolves named targets itself and
leaves them to the HDK to cross-check at start. So `Haunter.targets()` covers the whole agent.

`ops/target_lookup.py` writes the target for you from the game dump: `--mod <id>` (every bare rva
in a mod), `--all`, or rvas on the command line. It picks the method's name, a signature when the
name is obfuscated, and a byte pattern (pc-relative instructions turned into `??`, unique among
every method the spec could match) for a hook inside a method. `m.methodInfo(spec)` gives the
MethodInfo of one overload for `call` (runtime_invoke).

Rules that keep emulators stable (MuMu, BlueStacks run the arm64 build through translation):
never touch Unity objects from `setTimeout`/`setInterval`, use `m.tick`, the HDK's waits
(`m.wait`, `m.after`...) or a hook on the main thread; pin managed objects you keep; check
`m.alive(obj)` before using a stored Unity object.

### Pokémon looks and texture packs (`m.textures`)

Needs `"sdk": 8`. Changes how Pokémon look, on 3D models (map, encounter, Pokémon page...), on
the game's Pokémon icon widget and on the icons of the Pokémon storage (sprites named
`pm<species>[.s][.f<FORM>...].icon`). A rule matches Pokémon and gives them a look; it follows the mod's
switch (turned off, the game's textures come back), and the newest matching rule wins.

| Call | Does |
|------|------|
| `m.textures.pokemon(match, look)` | One rule. Returns a function that removes it |
| `m.textures.pack(file)` | Every rule of a JSON file of `assets/` (or an object): `{ "pokemon": [ { ...match, ...look } ] }` |
| `m.textures.dump(address)` | Writes a Pokémon's textures and icon as PNG files to draw on (see below) |
| `m.textures.recolor(texOrSprite, look)` | A recoloured copy of any game texture or sprite |
| `m.textures.state()` | Rules, active rules, models and icons followed |

- **match**: `species` (a number, a list, `'*'`), `shiny`, `form`, `costume`, `gender` (the
  game's number or name: `'RAICHU_ALOLA'`, `'RaichuAlola'`, `50`), `test(p)`. A missing key
  matches everything.
- **look**: colour filters `hue` (degrees), `saturation`, `brightness`, `contrast`
  (multipliers), `tint` (`'#rrggbb'`, multiplies), `gray`, `invert`, `pixels(rgba, w, h)` (your own
  code); files of `assets/`: `image` (every model texture), `images` (`{ textureName: file }`),
  `icon` (`false` keeps the game's); `effects: true` also changes particles (Pikachu's sparks).
  Filters apply to the PNG too.

```json
{ "pokemon": [
  { "species": 25, "shiny": false, "image": "pikachu_body.png", "icon": "pikachu_icon.png" },
  { "species": 94, "gray": true, "brightness": 1.25 },
  { "species": 26, "form": "RAICHU_ALOLA", "images": { "pm0026_61_BodyA_Col": "raichu_a.png" } }
] }
```

**Drawing a pack.** In the dev console, `m.textures.dump('pm25')` (addresses: `pm<species>`,
`.s` for shiny, `.f<FORM>` for forms, e.g. `pm26.fALOLA`) writes each body texture
(`pm0025_00_BodyA1.png`) and `icon.png` with an `info.json` to
`Android/data/com.project.haunter/files/texture-dump/pm25/` (no root needed:
`adb pull /storage/emulated/0/Android/data/com.project.haunter/files/texture-dump`). Paint over
them, keeping the size and the layout (the model's UVs). Put them in `assets/`, and name them in
`textures.json` under the texture name. The files are limited to 512 KB each and 1 MB in total
per mod. A 512×512 texture is 30 to 60 KB in PNG, and JPG works for textures without
transparency.

Facts (0.439.0): some shinies have no texture of their own. The game changes the material
instead: shiny Pikachu uses `pm0025_00_BodyA1` like the normal one. Use `shiny` in the match to
tell them apart. The first time a filtered texture is made, the game pauses for about 0.5 to
1.5 s; after that, the texture is reused. The icon is changed through the obfuscated method
`PokemonIconWidget.bpop` of this build.

### Built-in server routes (`/mods/sdk/...`)

The HDK's own routes (player auth, like a mod's): `GET /mods/sdk/player`, `/items`, `/candy`,
`/pokemon` (behind `m.game.player()`...), `GET /mods/sdk/events?after=<seq>` (`m.server.on`),
`GET /mods/sdk/cloud?mod=<id>` / `POST /mods/sdk/cloud` (`m.cloud`), `POST /mods/sdk/report`
(the first 3 errors of each mod per session, to `data/admin/mod-errors.jsonl`, 60 per player and
hour), and, only in dev mode, `GET` / `POST /mods/sdk/console` (live console) and
`POST /mods/sdk/log` (`data/admin/mod-logs.jsonl`). Both files are capped (oldest half dropped).

In game, **MOD SETTINGS → Installed mods** lists the mods with version, origin, state and
errors, the ones that could not start, and a button to check the server for mod updates.

## Server API (`server.py`)

`server.py` exposes `register(api)`, called when the server starts or when the mod is enabled.

| API | |
|-----|-|
| `api.on_rpc(method, fn)` | `fn(ctx)` after the server answers `method` (`"*"` = all). `ctx`: `game, db, player_id, method, request, response`. Return a new payload to replace the response, `None` to keep it. |
| `api.handle_rpc(method, fn)` | Answer an RPC the core server does not implement: `fn(game, db, player_id, body)`. |
| `api.route("GET"\|"POST", path, fn)` | Serve `/mods/<id>/<path>` (player auth required). `fn(req)` → dict or `(status, dict)`; `req`: `player_id, method, path, query, json`. |
| `api.on("server_start", fn)` | Server event. |
| `api.on_spawn(fn)` | `fn(spawn)` for each new wild spawn: `spawn.pokemon` (PokemonProto), `level`, `lat`, `lng`, `expires_ms`, `weather`, `rng`, `game`. Return a new PokemonProto (and set `spawn.level`) to place another Pokémon. Use `spawn.rng` for every random choice: spawns are deterministic. Keep it fast. See [`wild-fusions/`](../official/wild-fusions/). |
| `api.connect()` | New connection to the game database, for reading. It is in autocommit mode: each statement is saved at once and `rollback()` undoes nothing. |
| `api.transaction()` | `with api.transaction() as db:`: a write transaction (`BEGIN IMMEDIATE`), committed at the end of the block, rolled back if it raises. Use it whenever a route writes more than one row (coins + Pokémon...). |
| `api.Abort(status, payload)` | Raise it from a route to answer `(status, payload)`; inside `api.transaction()` it also undoes what was written (e.g. a coin debit). |
| `api.settings()` | Live effective settings (`mod.json` `"config"` + admin overrides). |
| `api.notify(player_id, event, data)` / `api.broadcast(event, data)` | Send an event (JSON data, 16 KB max) to one player's client / every client: `m.server.on(event)`. Kept 10 minutes. Called from `on_rpc`, it is saved with the RPC's transaction. |
| `api.player_data(player_id)` | That player's `m.cloud` values for this mod: `.get(key, def)`, `.set(key, value)`, `.delete(key)`, `.all()`. Uses the RPC's connection inside `on_rpc`. |
| `api.config`, `api.log`, `api.game`, `api.mod_id` | |

A plugin that raises is logged and skipped; after 50 errors it is suspended until restart. A
plugin that fails to load is reported in the Admin Studio and does not stop the server.

## Tooling

```
python packages/hdk/build_agent.py           # rebuild assembled-agent.js (adapters + HDK + bundled mods)
python packages/hdk/build_agent.py --check   # fail if it is out of date
node packages/hdk/tests/sdk.test.js          # HDK tests
node packages/hdk/tests/reflect.test.js      # m.type / m.obj / m.patch conversions
python -m unittest discover -s packages/core/tests   # server modding tests
python ops/mod_dev.py on|off|status                  # dev mode: hot reload + live console (never on a public server)
python ops/mod_dev.py console --player <name>        # JavaScript in that player's game (dev mode)
python ops/mod_dev.py errors [--mod <id>]            # client mod errors reported by players' games
python ops/mod_dev.py logs [--mod <id>] [--follow]   # m.log lines (dev mode)
python ops/mod_new.py <id> [--client-only|--server-only] [--toggle]   # new mod from a template
python ops/mod_check.py [<id>...]                    # validate mod.json, client.js, server.py, assets
python ops/gen_game_types.py <dump.cs>               # types/game.d.ts: the game's classes for autocompletion
```

`types/haunter-sdk.d.ts` types `m` for editors: `/// <reference path="../types/haunter-sdk.d.ts" />`
at the top of `client.js`.
