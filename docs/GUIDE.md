> Part of the Project Haunter mods repository. Some sections describe the project's own server
> tools (`ops/...`, the Admin Studio, building the APK): they are for the team running the
> server and are not in this repository. To check a mod, use `python tools/check_mod.py`.

# Making mods for Project Haunter

Mods are written with the **HDK (Haunter Dev Kit)**: the client and server toolkit described here.
This guide takes you from zero to a working mod. It explains how mods run, how to find what you
want to change in the game, and how to change it: read and write any value, react to or change
any game method, and add your own buttons, panels and screens.

The full list of functions is in the [reference (README.md)](REFERENCE.md). Working examples are in
this folder: start with [`example-loader/`](../examples/example-loader/) and [`example-hello/`](../examples/example-hello/).

**Contents**

1. [What a mod can do](#1-what-a-mod-can-do)
2. [Your first mod](#2-your-first-mod)
3. [How a mod runs](#3-how-a-mod-runs)
4. [Finding things in the game](#4-finding-things-in-the-game)
5. [Reading and changing the game](#5-reading-and-changing-the-game)
6. [Reacting to game methods (patches)](#6-reacting-to-game-methods-patches)
7. [Adding your own interface](#7-adding-your-own-interface)
8. [Unity objects from scratch](#8-unity-objects-from-scratch)
9. [The server side](#9-the-server-side)
10. [Rules for a stable mod](#10-rules-for-a-stable-mod)
11. [When something goes wrong](#11-when-something-goes-wrong)
12. [Game events, the player's data and waiting](#12-game-events-the-players-data-and-waiting)
13. [Files, languages, settings and other mods](#13-files-languages-settings-and-other-mods)
14. [Developer tools: hot reload, live console, autocompletion](#14-developer-tools-hot-reload-live-console-autocompletion)

---

## 1. What a mod can do

Project Haunter has a **mod loader**, in the spirit of MelonLoader or BepInEx for PC games. A
mod is a small JavaScript file that runs inside the game. With it, you can:

- **read and change anything in the game**: any class, object, field, property or method, by its
  name (`m.type`, `m.obj`);
- **react to any game method**: run your code before or after it, read and change its
  arguments and its result (`m.patch`), or replace it completely (`m.replace`);
- **add your own interface**: new buttons, panels, badges and screens, made from real Unity
  components, in the game's own screens or on a layer above the whole game (`node.create`,
  `m.ui.layer`, `m.ui.page`);
- **create Unity objects from scratch**: GameObjects and any component (`m.unity`);
- **react to the game's events** (catch, PokéStop spin, evolution, screens, menu...) and read
  the player's data (profile, bag, candy, Pokémon);
- **ship your own images, sounds and texts** (in several languages), give the player a settings
  page, and build on other mods;
- **talk to the server**: your mod can have a server part (Python) with its own routes and data.

A mod adds to the game without replacing it: everything it adds or changes is removed when the
player turns it off. A mod that keeps failing is stopped by the loader (see
[section 3](#3-how-a-mod-runs)): it cannot crash the game.

---

## 2. Your first mod

### What you need

- A Project Haunter server you can run (`python haunterctl.py start`).
- A game client built for that server, with **HDK 5** or later (see [section 3](#hdk-versions)).
- Its logs: `adb logcat -s Haunter` on a computer connected to the phone or emulator. Every
  `m.log(...)` of your mod shows up there as `[mod:your-id] ...`.

### Step 1: the folder

Create `packages/mods/my-first-mod/` (the folder name is the mod's id: lowercase letters, digits
and dashes).

### Step 2: `mod.json`

```json
{
  "id": "my-first-mod",
  "name": "My first mod",
  "version": "1.0.0",
  "description": "Says hello when the Pokéball menu opens.",
  "sdk": 4,
  "enabled_by_default": true,
  "client": {
    "file": "client.js",
    "delivery": "server",
    "kind": "toggle",
    "section": "MY MODS",
    "label": "My first mod",
    "default": true
  }
}
```

- `sdk`: the HDK version your mod needs. Use `5` for everything in this guide.
- `enabled_by_default`: whether the server sends the mod to players (admins can change it in the
  Admin Studio, page **System → Mods**).
- `kind: "toggle"`: the player gets an on/off switch in the in-game Project Haunter menu, in
  section `section`, named `label`. `default` is the switch's starting position.

### Step 3: `client.js`

```js
m.log('Hello from my first mod!');

m.ui.screen('MainMenuGuiController', () => {
  m.ui.toast('The Pokéball menu is open');
});
```

`m` is your mod's toolbox: everything goes through it.

### Step 4: try it

1. Restart the server: it looks for new mod folders when it starts.
2. Start the game. It downloads the mods from the server when it starts (and checks again every
   2 minutes).
3. In the logs: `[mod:my-first-mod] Hello from my first mod!`
4. Open the Pokéball menu: the toast appears.

After this, each time you save `client.js`, restart the game (or wait 2 minutes): the new code
replaces the old one, and what the old code added is removed first.

While you work on a mod, turn on **dev mode** (`python ops/mod_dev.py on`, on your own server
only): the game then picks up every save within about 3 seconds, without a restart. See
[section 14](#14-developer-tools-hot-reload-live-console-autocompletion).

---

## 3. How a mod runs

### The file

`client.js` is the body of a function that receives `m`. It runs once when the mod is loaded. In
it, you **register** what should happen later: on each frame (`m.tick`), when a screen opens
(`m.ui.screen`), when a game method runs (`m.patch`), when the mod is switched on or off
(`m.onEnable`, `m.onDisable`).

### On and off

- A **toggle** mod is active while its switch is on (and the player's global Mods switch).
  When it goes off, `m.onDisable` handlers run and every registered callback stops being called,
  without a restart.
- A **feature** mod (`"kind": "feature"`) is always active and has no switch.

When a mod turns off or is unloaded (updated, disabled by an admin), the loader removes what it
made through `m`: elements made with `create`, copies made with `clone`, GameObjects made with
`m.unity`, patches, screen changes. If you change something by hand (a value with `set`, for
example), put it back in `m.onDisable`.

### The main thread

The game, Unity and IL2CPP are not thread safe. Touch the game only from:

- `m.tick(fn)`: every frame;
- `m.onEnable` / `m.onDisable`;
- `m.ui.screen` handlers, click handlers, page builders;
- `m.patch` / `m.hook` callbacks of methods the game calls on its main thread (all UI methods);
- what runs after `m.wait`, `m.after`, `m.every` and the other waits of
  [section 12](#waiting-mwait-mafter-mevery).

Never touch the game from `setTimeout` or `setInterval`: they run on another thread. Use the
HDK's waits instead.

### Errors

An error thrown by your code is caught and logged, with the line of your `client.js` it came
from:

```
[HDK] my-first-mod: error in tick (#1): TypeError: cannot read property 'x' of null
    at my-first-mod/client.js:14: const x = target.x;
```

After 25 errors, the mod is quarantined until the next launch. Read the logs: the message says
what went wrong (see [section 11](#11-when-something-goes-wrong)).

The first 3 errors of each mod also go to the server: `python ops/mod_dev.py errors` lists them,
with the player and the mod version, so you see what broke on a player's phone without adb.
In game, **Project Haunter menu → MOD SETTINGS → Installed mods** lists every mod, its state, its
errors and the mods that could not start.

### HDK versions

| `sdk` | Adds |
|-------|------|
| 1 | Hooks, ticks, events, HTTP, storage, Project Haunter menu pages, overlays, toasts |
| 2 | The game's own screens (`m.ui.screen`), nodes, search words, Pokéball menu buttons |
| 3 | The mod loader: game by name (`m.type`, `m.obj`), `m.patch`, `m.unity`, `node.create`, `m.ui.layer` |
| 4 | Patches that skip the game's code, float and struct values in patches, generics (`GetComponent<T>`, `List<T>`), delegates, waits, game events, the player's data, mod files (images, sounds), languages, player settings, admin config, dependencies, dev mode and live console, error lines |
| 5 | Events sent by the server (`m.server.on`), the mod's routes as promises (`m.server.get/post`), values saved on the server (`m.cloud`), `m.warn` / `m.error`, error reports and dev logs on the server, the in-game mod manager |
| 6 | Hook targets that survive a game update: signatures for obfuscated methods, byte patterns inside a method, rvas bound to their game build and cross-checked (`Haunter.targets()`), `m.methodInfo`; `ops/target_lookup.py` (see the README, "target"). The **mod store**: `"store"` in mod.json, each player installs or removes the mod in game (see the README, "Mod store") |
| 7 | The game's own widgets: `m.ui.widget` (a copy of any widget the game has in memory), `m.ui.widgets`, `m.ui.widgetTemplates`, and the `m.ui.kit` shortcuts (buttons, cards, Pokémon icons, stat and XP bars, switches, sliders, text fields, lists, candies, rewards...) |
| 8 | How Pokémon look: `m.textures` (colour filters, PNG textures and icons, texture packs in one JSON file, `dump` of the game's textures to draw on, storage icons included); what screens show as plain data: `m.ui.screenData`, `m.ui.onScreenData`, `screen.data()`, `m.ui.defineScreenData`, `m.game.readPokemon` (Pokémon page, encounter, storage, bag, Pokédex, profile, raids: approach, lobby, battle); names `m.game.moveName` / `itemName` / `typeName`; more kit widgets (`tabs`, `incubator`, `badge`, `item`, `itemSprite`, `nameChip`, `appraisal`) and the `scale` placement option |

The client APK carries its HDK. After changing the HDK, ship it to players with
`python ops/refresh_client_agent.py <current.apk> <new.apk>`. This swaps only the agent: the
launcher, the native plugin and the server address stay the same.

A client refuses a mod that needs a newer HDK than its own (the log says `needs HDK 3, this
agent has HDK 2`). To support older clients too, use a lower `"sdk"` and test before using a newer
function: `if (typeof m.wait === 'function') { ... }` (or `m.sdkVersion >= 4`).

---

## 4. Finding things in the game

Pokémon GO is a Unity game compiled with IL2CPP. Its code is made of **classes** (in
**namespaces**) with **fields** (data), **properties** (`get_X` / `set_X` methods) and
**methods**. Screens are **GuiControllers** (`PokemonInfoGuiController`, `MainMenuGuiController`,
...), each with a tree of **GameObjects** holding **components** (`Image`, `Button`, texts...).

### See the screens: the UI Inspector

Turn on the mod `ui-inspector` (Admin Studio, then the switch **UI Inspector** in the in-game
menu, section DEV TOOLS). Each screen you open is sent to the server as a text tree. Read them
with `GET /mods/ui-inspector/dumps` (the list) and `GET /mods/ui-inspector/dump?id=N`:

```
MainMenuGui(Clone) [Canvas, GraphicRaycaster, CanvasScaler, MainMenuGuiController, CanvasGroup]
  MapRadialMenu [Image, Animation]
    PokedexButton [CanvasGroup]
      ButtonPieces [CanvasGroup, Button, Animation]
        ButtonImage
          TextLabel [HoloText, CanvasGroup, LetterSpacing] "POKÉDEX"
  TopMenu [CanvasGroup, VerticalLayoutGroup, Animation]
    ButtonSettings [Button, Animator, Image, ...]
      TextLabel [HoloText, CanvasGroup, LetterSpacing] "SETTINGS"
```

Each line is `name [components] "text"`; `(off)` marks a hidden object. The path of an object,
`TopMenu/ButtonSettings`, is what you give to `find`.

From a mod: `m.log(m.ui.inspect('MainMenuGuiController', 4))` logs the tree of a shown screen.

### See the code: discovery functions

Every class can describe itself:

```js
const T = m.type('Niantic.Holoholo.Map.UI.MainMenuGuiController');
m.log(JSON.stringify(T.methods().map((x) => x.name)));
// each method: { name, params: ['int', 'UnityEngine.Vector2'], returns, static, declaredIn }
m.log(JSON.stringify(T.fields()));        // { name, type, static, constant, offset, declaredIn }
m.log(JSON.stringify(T.properties()));    // { name, type, canRead, canWrite, static }
```

The object of a shown screen: `m.obj(screen.controller)` (see [section 7](#7-adding-your-own-interface)).

Good to know:

- The game's own classes are in namespaces starting with `Niantic.` (for example
  `Niantic.Holoholo.Map.UI.MainMenuGuiController`). Unity's are `UnityEngine.*`,
  `UnityEngine.UI.*`, `TMPro.*`.
- Some private members have short meaningless names (`baxk`, `dafl`): the game was obfuscated.
  Their type tells what they hold. Public names and Unity names are the real ones.
- If you have the IL2CPP dump of the 0.439.0 client (`dump.cs`), search it for a class: it lists
  every field and method with their types.

---

## 5. Reading and changing the game

### A class: `m.type(name)`

```js
const app = m.type('UnityEngine.Application');
app.get('version');                  // '0.439.0'  (a static property)
m.type('UnityEngine.Screen').get('width');
m.type('UnityEngine.Time').set('timeScale', 1);
m.type('UnityEngine.GameObject').call('Find', 'Main Camera');   // a static method
```

The name is `Namespace.Class`, or `Namespace.Outer+Inner` for a class declared inside another.

| | |
|-|-|
| `T.get(name)` / `T.set(name, value)` | A static field or static property. |
| `T.call(name, ...args)` | A static method. |
| `T.new(...args)` | A new object of the class (its constructor runs). |
| `T.is(obj)` | Is `obj` an instance of this class (or of a class derived from it)? |
| `T.values()` | For an enum: `{ Name: number }`. |
| `T.fields()`, `T.methods()`, `T.properties()` | Discovery (above). |
| `T.name`, `T.namespace`, `T.fullName`, `T.parent`, `T.isValueType`, `T.isEnum` | |
| `T.typeObject` | Its `System.Type`, for Unity functions that take a type. |

### An object: `m.obj(pointer)`

Game functions give you objects as wrappers. You can also wrap a raw pointer yourself:
`m.obj(screen.controller)`.

```js
const menu = m.obj(screen.controller);
menu.className;                       // 'Niantic.Holoholo.Map.UI.MainMenuGuiController'
const go = menu.get('gameObject');    // property -> another object
go.get('name');                       // 'MainMenuGui(Clone)'
go.call('SetActive', true);           // method
go.get('transform').get('childCount');
```

| | |
|-|-|
| `o.get(name)` / `o.set(name, value)` | A field or property (the class's own or inherited). `set` returns `o`, so calls chain. |
| `o.call(name, ...args)` | A method. |
| `o.is(typeName)` | Is it of that class? |
| `o.alive` | For Unity objects: `false` once Unity destroyed it. Check it before using an object you kept. |
| `o.toArray()`, `o.length` | Arrays (`T[]`) and lists (`List<T>`) as a JS array. |
| `o.equals(other)`, `o.type`, `o.className`, `o.ptr` | |
| `o.pin()` / `o.unpin()` | Keep it from the garbage collector while you hold it (see [section 10](#10-rules-for-a-stable-mod)). |

### Values

Values are converted both ways:

| Game type | In JavaScript |
|-----------|---------------|
| `bool` | `true` / `false` |
| `int`, `float`, `double`, `long`, `byte`... | number |
| enum | number (`T.values()` gives the names) |
| `string` | string (`null` for a null string) |
| a struct (`Vector2`, `Vector3`, `Color`, `Rect`...) | a plain object of its fields: `{ x: 1, y: 2 }`. To write, give the fields you want to change, or an array in field order (`[1, 2]`). A `Color` also takes `'#RRGGBB'` or `'#RRGGBBAA'`. |
| any other object | a wrapper (`m.obj`), or `null` |
| `System.Type` (parameter) | a class from `m.type(...)` |

Struct fields are the real field names, which are not always the usual ones: a `Rect` reads as
`{ m_XMin, m_YMin, m_Width, m_Height }`. `T.fields()` of the struct's class lists them.

### Methods with several versions (overloads)

When a method has several versions, the one that fits your arguments is chosen. To choose
yourself, write its parameter types: `o.call('Add(float,float)', 1, 2)` (`float` or
`System.Single`, `Vector3` or `UnityEngine.Vector3`: both spellings work). If no version fits,
the error lists every version with its parameters.

### Generics

Name the types between `< >`, for generic methods and generic classes alike:

```js
const canvas = go.call('GetComponent<UnityEngine.Canvas>');
const list = m.type('System.Collections.Generic.List<System.Int32>').new();
list.call('Add', 5);
list.toArray();                                   // [5]
m.type('System.Collections.Generic.Dictionary<string,int>').new();
```

`int`, `string`, `float`, `bool`... stand for their `System.` types. `m.type('X').of('A', 'B')`
makes the generic class `X<A,B>` too.

### Delegates (callbacks for the game)

When the game wants a delegate (a `System.Action`, a `UnityAction`, a `Func<...>`, an event to
subscribe to), make one from a JS function with `m.delegate(typeName, fn)`:

```js
const onClick = m.delegate('UnityEngine.Events.UnityAction', () => m.ui.toast('clicked'));
button.get('onClick').call('AddListener', onClick);
// a C# event: obj.call('add_SomethingChanged', m.delegate('System.Action', () => { ... }))
const triple = m.delegate('System.Func<System.Int32,System.Int32>', (x) => x * 3);
```

It runs only while your mod is active (`{ always: true }` as 3rd argument: also while it is
off), and its errors are counted like your mod's others.

---

## 6. Reacting to game methods (patches)

`m.patch` runs your code before and/or after a method of the game, each time the game calls it.

```js
m.patch('Niantic.Holoholo.Map.UI.MainMenuGuiController', 'ClickPokemonInventory', {
  before(ctx) { m.log('the player opens the Pokémon list'); },
  after(ctx)  { m.log('done'); }
});
```

`ctx` holds:

| | |
|-|-|
| `ctx.self` | The object the method runs on (`null` for a static method). |
| `ctx.args` / `ctx.arg(i)` | The arguments, converted (see the values table). |
| `ctx.setArg(i, value)` | In `before`: change an argument before the game's code sees it. |
| `ctx.skip(result)` | In `before`: the game's method does **not** run; `result` is returned instead (nothing for a `void` method). |
| `ctx.skipped` | `true` when a `before` skipped the call. |
| `ctx.result` | In `after`: what the method returned (or the `skip` result). |
| `ctx.setResult(value)` | In `after`: change what it returns. |
| `ctx.state` | An object of your own, shared by `before` and `after` of the same call. |
| `ctx.method` | The full signature, for your logs. |

- The method name: `'Name'` when it has a single version, else `'Name(int,string)'` (the error
  lists the versions). A method that cannot be found is skipped: `m.patch` returns `null` and the
  log says why (`patch skipped (...)`); the rest of your mod still runs.
- Every value type works: `float`, `double`, `long`, enums and structs (`Vector3`...) are
  converted like everywhere else.
- Several mods can patch the same method: the `before`s run in the order the mods patched it,
  then the game's method (unless one skipped it), then every `after`. Like Harmony postfixes,
  the `after`s also run after a skip: check `ctx.skipped` if your `after` assumes the method ran.
  A mod that is off is left out.
- Patches act on the game's own calls. A call your mod makes itself (`o.call(...)`) goes
  straight to the game's code.
- A patch runs on the thread that calls the method: the main thread for all screen and UI
  methods. For network or loading methods, only read values there and act later from `m.tick`.
- `{ always: true }` in the hooks makes them run even while the mod is off: for collecting data
  only, never for changing the game.

```js
// Stop the game from opening the Pokéball menu while a flag is set.
m.patch('Niantic.Holoholo.Map.UI.MainMenuGuiController', 'OpenMenu', {
  before(ctx) { if (locked) ctx.skip(); }
});
```

The lower-level `m.replace(target, returnType, argTypes, (original, ...args) => ...)` and
`m.hook(target, { enter(args), leave(retval) })` give raw access by address (see the
[reference](REFERENCE.md#client-api-clientjs)).

---

## 7. Adding your own interface

There are three places for your interface, and one rule for each.

### 7.1 Inside a game screen: `m.ui.screen` + `create`

`m.ui.screen(match, handler)` calls your handler each time a screen of the game is shown. The
handler gets the **screen**, a **node**: an object of the screen's tree that you can search,
read, change and add to. What you add is removed when the screen closes.

```js
m.ui.screen('MainMenuGuiController', (menu) => {
  const topMenu = menu.find('TopMenu');           // the SETTINGS / ... column
  topMenu.create({
    name: 'MyButton',
    anchor: 'top-right', x: 20, y: -76, w: 330, h: 64,
    image: { color: '#1C2023E6', radius: 24 },
    text: { value: 'MY BUTTON', size: 30 },
    onClick() { m.ui.toast('Hello!'); }
  });
});
```

`create(spec)` makes a **new** element from real Unity components (RectTransform, Image,
TextMeshPro text in the game's font, Button...), inside the node you call it on:

| `spec` | |
|--------|-|
| `name` | Its GameObject's name (shown by the UI Inspector). |
| `anchor` | Which point of the parent it sticks to: `top-left` (default), `top`, `top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`, or `stretch` (fills the parent). |
| `x`, `y` | Distance from that point, **inward**: from the right edge `x` goes left, from the bottom `y` goes up. A negative value goes outward (outside the parent). From `center`, `x` goes right and `y` down. |
| `w`, `h` | Size, in the parent's units. |
| `margin` | With `anchor: 'stretch'`: `[left, top, right, bottom]`. |
| `image` | A colour (`'#RRGGBB'` / `'#RRGGBBAA'`), or `{ color, sprite, sliced, radius }`: `sprite` from `m.ui.spriteFromPng`, `m.ui.spriteFromPixels` or `m.ui.gameSprite`; `radius` rounds the corners. |
| `text` | A string, or `{ value, size, color, align: 'left' \| 'center' \| 'right', wrap }`. |
| `onClick(node)` | Makes it a button. |
| `alpha` | Transparency of the element and its children (0 to 1). |
| `layout` | Lays its children out: `{ dir: 'vertical' \| 'horizontal', spacing, padding: [l, t, r, b], align }`. Children made with `inLayout: true` follow it. |
| `active` | `false` to make it hidden. |

It returns the new element's node: call `create` on it to nest elements, `setText`, `setColor`,
`setSprite`, `hide`, `show` to change it, `destroy()` to remove it.

**The rule: put your element in the container the game animates.** A screen often stays loaded
while it is not visible: the Pokéball menu's screen exists the whole time the map is shown, and
only its buttons fade in and out. An element added to the screen's root would stay visible on
the map. Added to `TopMenu` (or to a button group), it fades, slides and hides with the game's
own animation, with nothing more to do. Look at the UI Inspector: the containers with a
`CanvasGroup` or an `Animation` / `Animator` are the ones the game animates.

The other things a node can do (find, read, change, `onClick` on the game's own buttons,
`clone`, `canvas`) are listed in the [reference](REFERENCE.md#the-games-own-screens-muiscreen).

### 7.2 Above the whole game: `m.ui.layer()`

`m.ui.layer()` is a full-screen layer above everything (map, menus, battles), as a node. It is
1080 units wide. What you `create` there stays until you destroy it or the mod turns off.

```js
let badge = null;
m.onEnable(() => {
  badge = m.ui.layer().create({
    anchor: 'top-left', x: 24, y: 120, w: 170, h: 56,
    image: { color: '#00000099', radius: 28 },
    text: { value: 'HELLO', size: 28, color: '#FFD54A' }
  });
});
m.onDisable(() => { if (badge && badge.alive()) badge.destroy(); badge = null; });
```

Ready-made pieces on that layer: `m.ui.toast`, `m.ui.dialog`, `m.ui.window`, `m.ui.hud`,
`m.ui.overlay`, and `m.ui.nativeModal` (the game's own popup).

### 7.3 A screen of your own: `m.ui.page`

`m.ui.page({ title, build(ui) { ... } })` adds a full screen to the Project Haunter menu, built
with the game's menu widgets (sections, buttons, toggles, grids of cards, free canvases). Open
it from anywhere with `m.ui.openPage()`. See `rocket-shop/` (not in this repository yet) for a complete shop
and the [reference](REFERENCE.md#custom-menu-pages-muipage) for every builder.

### 7.4 The game's own widgets: `m.ui.kit` and `m.ui.widget` (HDK 7)

To show a button, a Pokémon icon or a stat bar **exactly like the game's**, do not draw one:
copy the game's widget. `m.ui.kit` makes the common ones in one line:

```js
const layer = m.ui.layer();
const k = m.ui.kit;
const card = k.card({ parent: layer, anchor: 'top', y: 120, w: 1000, h: 900 });
const at = (o) => Object.assign({ parent: card, anchor: 'top' }, o);

k.ribbon('MY MOD', at({ y: 30, w: 600, h: 100 }));
k.pokemon(25, at({ x: -200, y: 170, w: 200, h: 200, shiny: true }));
k.statsBar('ATTACK', 13, at({ y: 400, w: 860, h: 90 }));
k.slider(40, (v) => m.log('value ' + v), at({ y: 520, w: 800, h: 60, min: 0, max: 100, whole: true }));
k.button('CLOSE', () => m.unity.destroy(card.gameObject), at({ y: 760, w: 400, h: 100, variant: 'secondary' }));
```

Every helper takes `parent`, `anchor`, `x`, `y`, `w`, `h` like `node.create`, and returns the
widget: a node (`setText`, `find`, `destroy`...) plus setters of its own (`setValue`, `setOn`,
`setPokemon`...). The full list is in the [reference](REFERENCE.md#game-widgets-muiwidget-muikit).
[`widget-gallery/`](../examples/widget-gallery/) shows all of them on one card.

For any other widget, `m.ui.widget(className, opts)` copies it. How it works, and what to know:

- **Only what is in memory.** The copy is made from a widget the game has loaded: a prefab, a
  pooled copy or one on a screen. On the map, 251 of the 283 widget classes are. The others
  come with their screen (the Pokédex, Max Battles, trainer battles...) and leave with it.
  For those, call `m.ui.keepWidgets(['PokedexInfoTypeWidget'])` when the mod starts: the first
  time the screen opens, the HDK keeps a hidden copy, and `m.ui.widget` can make the widget
  anywhere afterwards. The error of `m.ui.widget` says which screen brings a missing class.
- **It is injected like the game's.** After the copy, the HDK gives it the game's services
  (Zenject `InjectGameObject`). Without that, most widgets fail as soon as they use one.
- **Its data.** Many widgets are filled by `Initialize(data)`. `.init({ ... })` builds the data
  object from a plain object (field names from the dump: `PokemonIconWidget.Data` has
  `PokemonId`, `PokemonDisplay`...), and `.init([a, b])` passes the values to the data type's
  constructor. Your placement is applied again after `init`, because some widgets put back
  their own anchors.
- **Events.** `.on('onClick', fn)` or `.on('onValueChanged', fn)` adds a listener to a
  UnityEvent of the widget. A copied control can keep listeners that the prefab saved; they
  point at the original screen and can throw before yours runs. The kit replaces those events
  with new, empty ones; do the same when you use `m.ui.widget` on a control:
  `w.set('onValueChanged', w.get('onValueChanged').type.new())`.
- **Size.** Some widgets set their own size. The kit handles the ones it knows (the flex button
  keeps 380 wide unless its custom overrides allow flexible dimensions). For others, call
  `w.place({ ... })` again after changing them.
- **Long lists.** `k.list({ columns: 3, cellH: 300, items, render(item, cell) { ... } })` is a
  scrolling grid. Each cell is a node: put widgets in it with `{ parent: cell }`. Making a
  widget takes about 50 ms, so cells are made a few per frame and 40 at a time as the player
  scrolls: give `items` and `render` rather than adding hundreds of cells yourself.
- **Pictures load later.** Pokémon icons come from Addressables: they appear a moment after the
  widget. `k.itemSprite(701)` loads an item's picture at once (and keeps it), so `k.item(701, 12)`
  shows it right away.
- **Scale.** `{ scale: 0.8 }` shrinks a copy as a whole. Use it for widgets whose parts keep
  their own size; the trainer avatar (a GPU panel) ignores even that.

```js
const card = k.card({ parent: m.ui.layer(), anchor: 'top', y: 150, w: 1000, h: 700 });
const at = (o) => Object.assign({ parent: card, anchor: 'top' }, o);
k.tabs(5, 0, (i) => m.log('page ' + i), at({ y: 40, w: 600, h: 120 }));
k.badge(1, 4, at({ x: -200, y: 200, w: 200, h: 200 }));          // distance walked, platinum
k.item(701, 12, at({ x: 200, y: 200, w: 200, h: 200 }));          // 12 Razz Berries
k.appraisal({ atk: 15, def: 15, sta: 9 }, at({ y: 450, w: 800, h: 300 }));
```

### Copies of the game's elements

`node.clone()` copies an element of the game with its look and animations, and `m.unity.instantiate`
copies any prefab loaded in memory. Use them to show **the same** thing as the game (its coin
counter, for example), not to build new buttons: a copy keeps the game's own behaviour and
animations, which may not fit where you put it. For something new, use `create`.

The Rocket Shop's coin counter is a copy of the game's own counter, in
`rocket-shop/client.js` (not in this repository yet). How it is set up:

1. **Find the prefab.** `m.unity.findAll('…StorefrontCoinFloater', { assets: true })`.
2. **Copy it.** `m.unity.instantiate(prefab, screen.find('Content'))` puts the copy in the
   container the game slides in with the page. Under the screen root it would show before the
   page does.
3. **Turn off its game logic by name.** For example `m.obj(c).set('enabled', false)`, and
   `set('_loadSpriteOnStart', false)` on the coin's AddressablesImage. Otherwise it would show
   the PokéCoins.
4. **Give it its final look at once.** Set the Animator's `Visible` to true, call
   `anim.call('Update', 1.0)` a few times to reach the end of the animation, then turn the
   Animator off. After that nothing moves it, so the copy is placed once and never corrected
   each frame.
5. **Wait for the page's real content.** Create the copy after the page is built with its data,
   not while it still shows "Loading".

---

## 8. Unity objects from scratch

`m.unity` works with GameObjects and components directly, for anything `create` does not cover.

```js
// A GameObject with a component, inside a node of a screen.
const go = m.unity.create('MyThing', { parent: someNode });
const img = m.unity.addComponent(go, 'UnityEngine.UI.Image');
img.set('color', '#FF000080');

// Every live object of a type.
for (const cam of m.unity.findAll('UnityEngine.Camera')) m.log(cam.get('name'));
```

| | |
|-|-|
| `m.unity.create(name, { parent, ui, active, keep })` | A new GameObject. `parent`: a node, GameObject or component. `ui` (default: when the parent is UI) adds a RectTransform. Destroyed when the mod turns off, unless `keep`. |
| `m.unity.addComponent(target, typeName)` | Adds a component, returns it. |
| `m.unity.component(target, typeName)` | The first component of that type, or `null`. |
| `m.unity.components(target, typeName?)`, `m.unity.componentsInChildren(target, typeName, includeInactive)` | |
| `m.unity.gameObject(target)`, `m.unity.transform(target)`, `m.unity.children(target)` | |
| `m.unity.find(path)` | An active GameObject by name or path. |
| `m.unity.findAll(typeName, { assets })`, `m.unity.first(typeName)` | Every object of a type in the scene. `assets: true` adds the prefabs and assets loaded in memory. |
| `m.unity.instantiate(original, parent, { keep })` | A copy of a GameObject or prefab. |
| `m.unity.destroy(target)`, `m.unity.alive(target)` | A node or a Transform destroys its whole GameObject. |

`target` can be a node, a GameObject or any of its components. A node gives its objects with
`node.gameObject` and `node.transform`, and `m.ui.wrap(object)` turns a GameObject back into a
node.

### A full example: a new button in the Pokéball menu

`rocket-shop/client.js` (not in this repository yet) adds a 6th round button (ROCKET) to the game's
Pokéball menu. Its parts:

- **Made from scratch.** `menu.find('MapRadialMenu').create(...)` builds the button with an
  Image, a Button and a CanvasGroup. It is not a copy of SHOP.
- **The game's style.** It adds the game's own label component (`HoloText`) with
  `m.unity.addComponent`. Then it copies the font, size and color from the SHOP label once,
  through `m.obj(...).get/set`.
- **Its own animation.** It builds two legacy `AnimationClip`s at runtime with `SetCurve`
  (anchored position and CanvasGroup alpha) and adds them to a Unity `Animation` component.
- **Plugged into the menu.** `m.patch` on `MainMenuGuiController.OpenMenu` / `CloseMenu`
  (`after`) plays the open / close clip, so it moves with the game's buttons.
- **Hidden when closed.** Alpha 0, `blocksRaycasts` false, and sitting inside the Pokéball. Taps
  on the map are never blocked.

---

## 9. The server side

A mod can have a Python part, `server.py`, run by the game server. It can answer your client's
requests and keep data in the game's database:

```python
def register(api):
    def hello(req):
        return {"message": "Hello " + str(req.player_id)}
    api.route("GET", "hello", hello)          # serves /mods/<id>/hello
```

```js
m.http.get('/mods/my-first-mod/hello', (err, status, text) => {
  if (!err && status === 200) m.ui.toast(JSON.parse(text).message);
});
```

Add `"server": { "module": "server.py" }` to `mod.json`. Settings go in `"config"`, readable
with `api.settings()` and editable by admins. Every server function is in the
[reference](REFERENCE.md#server-api-serverpy); `rocket-shop/` (not in this repository yet) has a complete
example (currency, purchases, transactions).

A server part can also change what appears on the map: `api.on_spawn(fn)` sees each new wild
Pokémon and may place another one ([`wild-fusions/`](../official/wild-fusions/) turns a few into fused
Necrozma and Kyurem, then splits them back at the catch in an `on_rpc("CATCH_POKEMON")` hook).

For data on the device only, use `m.storage.get(key, default)` / `m.storage.set(key, value)`.
For data that follows the player (another phone, a reinstall), use `m.cloud` and the server's
`api.player_data` ([section 15](#15-talking-with-the-server-part)).

---

## 10. Rules for a stable mod

1. **Main thread only** for anything that touches the game (see [section 3](#the-main-thread)).
2. **Check before reusing.** An object you kept from earlier can be destroyed by the game when
   it changes screens: test `o.alive` (or `node.alive()`) first, and look it up again if needed.
3. **Pin what you keep.** The game's garbage collector does not see your variables. An object
   you keep across frames, that the game itself does not hold, must be pinned (`o.pin()`,
   `o.unpin()` when done). Objects made by `m.unity` are pinned for you.
4. **Keep ticks light.** `m.tick` runs every frame. Look classes and objects up once and keep
   them; do the work only when something changed.
5. **Put things back.** Values you `set` on the game's objects stay set: restore them in
   `m.onDisable`. What you made through `m` (create, clone, m.unity, patches) is removed for you.
6. **Use the game's animated containers** for elements in the game's screens
   ([section 7.1](#71-inside-a-game-screen-muiscreen--create)).
7. **Never block.** No long loops, no busy waiting: use `m.wait` / `m.waitUntil`, `m.http`
   callbacks and `m.tick`.

---

## 11. When something goes wrong

| You see | It means |
|---------|----------|
| No `[mod:...]` line in the logs | The mod is not loaded. New folder: restart the server. Check that it is enabled (Admin Studio) and that its switch is on. Look for `needs HDK N` (client too old) or a `mod.json` error in the server log. |
| `Game class not found: X` | Wrong class name or namespace. Check it in the UI Inspector (component names) or with `T.fields()` of a class you know. Nested classes: `Outer+Inner`. |
| `No field or property X in C (similar: ...)` | The name differs: the error suggests close names. Names are case sensitive. |
| `No overload of C.M takes (...)` | Your arguments fit no version of the method: the error lists them. Check the types, or name the version: `'M(int,string)'`. |
| `Managed NullReferenceException: ...` | The game's own code failed: an object was null or not ready. The screen may not be filled yet: try again from `m.tick`. |
| `error in tick (#N)`, then `quarantined` | Your code kept throwing; it is stopped until the next launch. Fix the first error in the log. |
| Your element does not show | Wrong parent (hidden, or outside the screen), `x`/`y` pushing it out, or `w`/`h` of 0. Use `m.log(JSON.stringify(node.rect()))` and the UI Inspector. |
| Your element stays on the map | It is on a screen that stays loaded: put it in the container the game animates ([section 7.1](#71-inside-a-game-screen-muiscreen--create)). |
| The game freezes or closes | Something touched the game outside the main thread, or used a destroyed object. Check rules 1 and 2. |
| `mod X waits for Y` | X lists Y in `"requires"` and Y is not loaded (disabled, broken, or not delivered yet). X starts as soon as Y does. |
| `X unloaded (requires Y)` | Y was unloaded (updated, quarantined, disabled): X stops with it and starts again with Y's next version. |
| `server.on`, `cloud`: `HTTP 404` / `bad mod id` | The client is older than HDK 5, or the server is older than the client. |
| `cloud: over 200 keys` / `is over 16384 bytes` | `m.cloud` limits: fewer keys (one object per key), smaller values. |
| `no asset ...` | The file is not in the mod's `assets/` folder, or the server left it out: check the server log for `left out of the client bundle` (too big, or a name with other characters than letters, digits, `_ - . /`). |
| Your patch never runs | The game does not call that method, or calls another version of it. A call your own mod makes does not go through patches. |

When you are stuck, make your mod say what it sees: `m.log(m.ui.inspect(screen, 3))`,
`m.log(JSON.stringify(m.obj(x).type.fields()))`. Faster: ask the game itself from the live
console ([section 14](#14-developer-tools-hot-reload-live-console-autocompletion)).

---

## 12. Game events, the player's data and waiting

### Events: `m.on(name, fn)`

| Event | When | Payload |
|-------|------|---------|
| `catch` | The server answered a catch | the `CatchPokemonOutProto` as an object (`Status`, `CapturedPokemonId`, ...) |
| `fort.spin` | A PokéStop or Gym was spun | the `FortSearchOutProto` (`Result`, `ItemsAwarded`, ...) |
| `pokemon.evolve`, `pokemon.powerup`, `pokemon.release` | Evolve, power up, transfer | their `...OutProto` |
| `level.up` | Level-up rewards arrived | the `LevelUpRewardsOutProto` |
| `encounter.start`, `encounter.end` | An encounter screen opens / closes | `{}` |
| `encounter.pokemon` | The encountered Pokémon is known | `{ species, cp, atk, def, sta, ivPct, level, shiny, source }` |
| `screen.open`, `screen.close` | A game screen (GuiController) is shown / hidden | `{ name }` |
| `menu.open`, `menu.close` | The Pokéball menu opens / closes | `{}` |
| `scene`, `scene.load` | The active Unity scene changes / a scene loads | `{ name, handle }` |

```js
m.on('catch', (r) => { if (r.Status === 'CatchSuccess') m.ui.toast('Gotcha!'); });
const off = m.on('menu.open', () => m.log('menu'));   // off() unsubscribes
```

Handlers run on the main thread, only while the mod is active (`{ always: true }` as 3rd
argument: also while it is off). Server answers are objects with the game's field names
(`PascalCase`) and enum values by name. Any other server answer works the same way:
`m.game.onResponse('GetMapObjectsOutProto', (data) => ...)` (a class of `Holoholo.Rpc`).

### What a screen shows: `m.ui.onScreenData` (HDK 8)

A Pokémon's page, an encounter, the Pokémon storage, the bag, the Pokédex (lists and pages), the
trainer profile and raids (the gym's raid screen, the lobby, the battle) give their data directly:

```js
m.ui.onScreenData('PokemonInfo', (d) => m.ui.toast(d.pokemon.name + ' ' + d.pokemon.ivPct + '%'));
const enc = m.ui.screenData('Encounter');   // enc.pokemon, enc.capture (chance per ball)...
m.ui.onScreenData('ItemInventory', (d) => m.log(d.total + ' items, ' + d.items[0].name));
m.ui.onScreenData('GymBattleUIVNext', (d) => m.log('boss HP ' + d.boss.hp));   // after each hit
m.log(m.game.moveName(213) + ', ' + m.game.typeName(10)); // 'Shadow Claw, Fire' in the player's language
```

`fn` runs when the screen opens and again each time its data changes (a swipe to the next
Pokémon). For other screens, write your own reader with `m.ui.defineScreenData`. The README lists
the fields ("Screen data").

### The player's data

From the server, as promises (or with a callback `cb(err, data)`):

```js
m.run(async () => {
  const me = await m.game.player();     // { name, level, xp, level_xp, next_level_xp, stardust, coins, team, ... }
  const bag = await m.game.items();     // { items: [{ item, name: 'PokeBall', count }] }
  const candy = await m.game.candy();   // { candy: [{ family, name: 'Pikachu', count }] }
  const box = await m.game.pokemon();   // { pokemon: [{ pokemon_id, species, name, cp, atk, def, sta, iv_pct, shiny, ... }] }
  m.ui.toast(me.name + ' has ' + box.pokemon.length + ' Pokémon');
});
```

### Waiting: `m.wait`, `m.after`, `m.every`

Everything below runs on the main thread, so the game can be touched safely afterwards:

| | |
|-|-|
| `await m.wait(ms)` | Resumes after `ms` milliseconds. |
| `await m.nextFrame()` | Resumes on the next frame. |
| `await m.waitUntil(test, { timeout })` | Resumes with `test()`'s first truthy value, checked each frame (fails after `timeout` ms, if given). |
| `m.after(ms, fn)` / `m.every(ms, fn)` | Run `fn` once / repeatedly. Both return a function that cancels. |
| `m.run(async () => { ... })` | Runs an async function; an error in it is logged like any other error of the mod. |

```js
m.ui.screen('PokemonInventoryGuiController', () => m.run(async () => {
  const list = await m.waitUntil(() => m.ui.findScreen('PokemonInventory').find('Content'), { timeout: 3000 });
  list.create({ text: 'Hi', w: 200, h: 60 });
}));
```

`m.after` and `m.every` wait while the mod is off.

---

## 13. Files, languages, settings and other mods

### Files: the `assets/` folder

Put files in `packages/mods/<id>/assets/` (PNG, JPG, WAV, JSON, TXT, CSV, BIN; 512 KB per file,
1 MB in total). The server sends them with the mod:

```js
const icon = m.assets.image('icons/star.png');     // a Sprite, for create({ image: { sprite: icon } })
m.assets.play('sounds/ding.wav', { volume: 0.8 }); // WAV: PCM 8/16/24/32 bit or float, mono or stereo
const table = m.assets.json('data/prices.json');
m.assets.list();                                   // ['data/prices.json', 'icons/star.png', ...]
```

`m.assets.bytes(path)` and `m.assets.text(path)` read any file. The game's own files loaded in
memory are there too, by name: `m.assets.gameSprite(name)`, `m.assets.gameSound(name)`
(`m.assets.play(m.assets.gameSound('SEQ_SE_COMPLETE1'))`), `m.assets.gameObject(name)`, and
`m.assets.gameNames('UnityEngine.AudioClip')` lists them.

Files work for mods sent by the server (`"delivery": "server"`).

### Pokémon looks: `m.textures` (HDK 8)

A rule changes how some Pokémon look, on their 3D model and on their icon:

```js
m.textures.pokemon({ species: 94 }, { gray: true, brightness: 1.25 });       // a gray Gengar
m.textures.pokemon({ species: 25, shiny: false }, { image: 'pika.png', icon: 'pika_icon.png' });
m.textures.pack('textures.json');   // many rules in one file of assets/
```

A texture pack can be only a JSON file and that one line (see `packages/mods/example-texture-pack`).
To draw one, run `m.textures.dump('pm25')` in the console: it writes Pikachu's textures and its
icon as PNG files to `Android/data/com.project.haunter/files/texture-dump/pm25/`. Paint over them
without changing the size, then put them in `assets/`. The README lists every key ("Pokémon looks
and texture packs").

### Languages

```js
m.i18n({
  en: { title: 'Rocket Shop', price: '{n} coins' },
  fr: { title: 'Boutique Rocket', price: '{n} pièces' }
});
m.t('price', { n: 300 });   // '300 pièces' on a French phone
```

`m.lang` is the phone's language (`'fr'`, `'en'`...). A missing text falls back to English, then
to the key itself.

### Player settings

Declare them in `mod.json`; the player gets a page in the Project Haunter menu (section
**MOD SETTINGS**) made of the game's own rows:

```json
"client": {
  "settings": [
    { "key": "sound", "label": "Sound", "type": "toggle", "default": true },
    { "key": "count", "label": "Count", "type": "number", "default": 3, "min": 1, "max": 10, "step": 1 },
    { "key": "size", "label": "Size", "type": "choice", "default": "M", "options": ["S", "M", "L"] }
  ]
}
```

```js
if (m.settings.get('sound')) m.assets.play('ding.wav');
m.settings.onChange((key, value) => m.log(key + ' = ' + value));
```

Labels go through `m.t`, so a label can be a key of your `m.i18n` texts. `m.settings.set(key,
value)` and `m.settings.all()` exist too. Settings are saved on the phone.

### Admin config

The `"config"` of `mod.json` (the values admins edit in the Admin Studio) reaches the client
too: `m.config.price`. When an admin changes it, the mod reloads with the new values.

### Other mods

A mod can build on another one: list it in `mod.json` (`"requires": ["shop-core"]`), and use
what it shares:

```js
// shop-core/client.js
m.export({ addItem(item) { ... } });

// my-shop/client.js
const core = m.require('shop-core');
core.addItem({ name: 'Rare Candy', price: 50 });
```

A mod starts only once everything it requires is loaded, and stops when one of them stops.

---

## 14. Developer tools: hot reload, live console, autocompletion

**Dev mode is for your own test server only. Never turn it on for a server players use:** it
lets the server run any code in the game of a player you name.

```
python ops/mod_dev.py on        # dev mode on (off: python ops/mod_dev.py off)
python ops/mod_dev.py status
```

Restart the game once after turning it on. Then:

- **Hot reload.** Each time you save a mod's `client.js`, `mod.json` or a file of its `assets/`,
  the game reloads that mod within about 3 seconds. What the old version added is removed first.
  A new mod folder or a `server.py` change still needs a server restart.
- **Live console.** Run JavaScript inside the game, on the main thread, and see the result:

  ```
  python ops/mod_dev.py console --player <name>
  js> m.ui.screens()
  js> inspect(m.ui.findScreen('MainMenu'), 3)
  js> m.type('UnityEngine.Application').get('version')
  js> m.game.player()
  ```

  `<name>` is the player's login, trainer name or id. `m` is a console mod with the whole HDK,
  `inspect(x, depth)` prints anything, `R` is the reflection layer (`R.methodFor`,
  `R.typeInfo`...). A promise is awaited. `-e "code"` runs one line and exits. A line ending with
  `{ ( [ ,` opens a block, run at the next empty line.
- **Logs on the server.** `m.log`, `m.warn`, `m.error` and the mods' errors are sent to the
  server every 2 seconds:

  ```
  python ops/mod_dev.py logs --follow            # every mod (--mod <id> for one)
  python ops/mod_dev.py errors                   # error reports (sent with or without dev mode)
  ```

### Starting and checking a mod

```
python ops/mod_new.py my-mod             # packages/mods/my-mod/ from a template (client + server)
python ops/mod_new.py my-mod --client-only --toggle
python ops/mod_check.py                  # every mod: mod.json, client.js syntax, server.py, assets
python ops/mod_check.py my-mod
```

`mod_check` checks what the server checks at start, plus the syntax of `client.js` (with Node.js,
if installed) and `server.py`: run it before you ship. It also warns about hook targets given as
a bare rva, which only work on the game build they were read from.

### Hook targets that survive a game update

```
python ops/target_lookup.py 0xAC601E4          # which method holds this rva, and the target to write
python ops/target_lookup.py --mod my-mod       # every bare rva in a mod
```

It prints a target with the method's name (or its signature when the name is obfuscated, or a
byte pattern for a place inside a method) plus the rva. In game, the dev console shows how each
target resolved: `Haunter.targets()` — every entry should say `check: 'ok'`.

### Autocompletion

`packages/mods/types/haunter-sdk.d.ts` describes `m` for your editor. Put this at the top of
`client.js` (VS Code, WebStorm):

```js
/// <reference path="../types/haunter-sdk.d.ts" />
```

`m` then completes, with documentation on hover (add `// @ts-check` too and the editor flags
mistakes). For the game's classes, generate their list
from the IL2CPP dump once:

```
python ops/gen_game_types.py <path to dump.cs>
```

It writes `packages/mods/types/game.d.ts`. Add `/// <reference path="../types/game.d.ts" />`
under the first line: `m.type('...')` then completes class names, and `.get` / `.set` /
`.call` their members. By default it covers Unity, TextMeshPro and the game's own classes
(`--ns` picks other namespaces, `--all` takes every class).

---

## 15. Talking with the server part

[`example-sdk5/`](../examples/example-sdk5/) uses everything in this section.

### The mod's routes: `m.server.get` / `m.server.post`

```js
const info = await m.server.get('today', { day: 3 });   // GET /mods/<id>/today?day=3
await m.server.post('buy', { offer: 'x' });             // POST /mods/<id>/buy
```

The answer's JSON, as a promise. A status other than 200 rejects it: `e.message` holds the
server's `"error"` text, `e.status` and `e.data` the rest. In `server.py`, `api.route` serves them
(see [section 9](#9-the-server-side)).

### Events from the server: `m.server.on`

The server sends; the client listens:

```python
def on_catch(ctx):
    api.notify(ctx.player_id, "caught", {"today": 3})   # one player
api.on_rpc("CATCH_POKEMON", on_catch)
api.broadcast("event-start", {"name": "Spotlight hour"})  # every player
```

```js
m.server.on('caught', (data) => m.ui.toast('Caught ' + data.today + ' today'));
m.server.on('news', (data) => {}, { mod: 'other-mod' });  // another mod's events
```

They arrive within about 5 seconds, while the game is open (events older than 10 minutes are
dropped). Like other events, they run on the main thread while the mod is on (`{ always: true }`:
also while off). The game polls only while a mod listens. From an `on_rpc` hook, the event is
saved with the RPC: it is not sent if the RPC fails.

### Values saved on the server: `m.cloud`

```js
await m.cloud.set('best', { cp: 2500 });
const best = await m.cloud.get('best', null);   // null if not saved
const all = await m.cloud.all();
await m.cloud.delete('best');
```

One store per player and per mod, kept in the server's database: it follows the player to
another phone. Up to 200 keys, each a JSON value of 16 KB at most. On the server, the same
values are `api.player_data(player_id)` (`get`, `set`, `all`, `delete`).

**The player's client can write these values.** Use them for preferences, progress shown to the
player, caches. For anything of value (currency, rewards, unlocks), keep the truth on the server
in your own table and check it there, like `rocket-shop/` (not in this repository yet).
