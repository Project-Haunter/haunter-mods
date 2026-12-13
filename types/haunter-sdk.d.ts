// Types of the Project Haunter client HDK (sdk 6), for editor autocompletion.
//
// At the top of a mod's client.js:
//     /// <reference path="../types/haunter-sdk.d.ts" />
// The game's classes: run `python ops/gen_game_types.py <dump.cs>` once; it writes game.d.ts
// next to this file. Add `/// <reference path="../types/game.d.ts" />` too, and m.type('...')
// completes class and member names.
//
// The guide (packages/mods/GUIDE.md) explains every part; README.md is the full reference.

declare namespace HaunterGame {
  /** Filled by game.d.ts (generated): class name -> { member: value type }. */
  interface Classes {}
}

declare namespace Haunter {
  type AnyString = string & {};
  type ClassName = keyof HaunterGame.Classes | AnyString;
  type Members<N> = N extends keyof HaunterGame.Classes ? HaunterGame.Classes[N] : {};
  type MemberName<N> = keyof Members<N> | AnyString;
  type MemberValue<N, K> = K extends keyof Members<N> ? Members<N>[K] : any;

  /** Game code to hook or call, found in a way that survives a game update (HDK 6). */
  interface TargetSpec {
    /** 'Ns.Class', 'Ns.Outer+Inner', or 'Ns.Outer+*' (every nested type, e.g. coroutines). */
    class: string;
    /** The method's name; omit for an obfuscated method matched by signature. */
    method?: string;
    args?: number;
    /** Parameter type names ('int', 'bool', 'Ns.Type'; a short name matches the end). */
    params?: string[];
    returns?: string;
    static?: boolean;
    /** A place inside the method: byte pattern ('?? ' wildcards) that does not cover the target. */
    pattern?: string;
    /** Target = hit + at (negative: the pattern comes after the target). */
    at?: number;
    /** Bytes of the method searched for the pattern (default 0x4000). */
    scan?: number;
    /** Verified on 0.439.0: used there, the rest only cross-checks it. */
    rva?: number;
    /** rvas for other game builds: { '0.441.0': 0x... }. */
    rvas?: Record<string, number>;
  }
  /** A spec, 'Ns.Class::Method/argc', a NativePtr, or a bare rva (0.439.0 only). */
  type HookTarget = TargetSpec | string | NativePtr | number;

  /** A value from the game: number, string, boolean, a struct as a plain object, or a game object. */
  type Value = number | string | boolean | null | undefined | { [field: string]: any } | Obj;

  /** A class of the game: m.type('UnityEngine.Application'). */
  interface Type<N = string> {
    readonly name: string;
    readonly namespace: string;
    readonly fullName: string;
    readonly parent: Type | null;
    readonly isValueType: boolean;
    readonly isEnum: boolean;
    /** Its System.Type, for Unity functions that take a type. */
    readonly typeObject: Obj;
    /** A static field or property. */
    get<K extends MemberName<N>>(name: K): MemberValue<N, K>;
    set<K extends MemberName<N>>(name: K, value: MemberValue<N, K> | Value): Type<N>;
    /** A static method: 'Name', 'Name(int,string)' or 'Name<UnityEngine.Camera>'. */
    call<K extends MemberName<N>>(name: K, ...args: any[]): any;
    /** A new object (its constructor runs). */
    new(...args: any[]): Obj<N>;
    /** Is obj an instance of this class (or of a class derived from it)? */
    is(obj: Obj | NativePtr): boolean;
    /** Enum: { Name: number }. */
    values(): Record<string, number>;
    /** The generic class with these type arguments: m.type('System.Collections.Generic.List`1').of('int'). */
    of(...types: (string | Type)[]): Type;
    /** A delegate of this delegate type running fn (prefer m.delegate, which is gated on the mod). */
    delegate(fn: (...args: any[]) => any): Obj;
    fields(): { name: string; type: string; static: boolean; constant: boolean; offset: number; declaredIn: string }[];
    methods(): { name: string; params: string[]; returns: string; static: boolean; declaredIn: string }[];
    properties(): { name: string; type: string; canRead: boolean; canWrite: boolean; static: boolean }[];
  }

  /** An object of the game: m.obj(pointer), or any object a call returns. */
  interface Obj<N = string> {
    readonly __haunterObj: true;
    readonly ptr: NativePtr;
    readonly type: Type<N>;
    readonly className: string;
    /** Unity objects: false once Unity destroyed it. */
    readonly alive: boolean;
    /** Arrays and lists: their item count. */
    readonly length: number | undefined;
    get<K extends MemberName<N>>(name: K): MemberValue<N, K>;
    set<K extends MemberName<N>>(name: K, value: MemberValue<N, K> | Value): Obj<N>;
    call<K extends MemberName<N>>(name: K, ...args: any[]): any;
    is(typeName: ClassName): boolean;
    /** Arrays (T[]), List<T>, RepeatedField<T> as a JS array. */
    toArray(): any[];
    /** A plain JS copy of its fields, `depth` levels deep (default 2). */
    toJS(depth?: number, opts?: { enumNames?: boolean }): Record<string, any>;
    equals(other: Obj | NativePtr): boolean;
    /** Keep it from the garbage collector while you hold it. */
    pin(): Obj<N>;
    unpin(): Obj<N>;
  }

  /** What a patch sees: m.patch(type, method, { before(ctx), after(ctx) }). */
  interface PatchContext {
    readonly method: string;
    readonly self: Obj | null;
    readonly args: any[];
    arg(i: number): any;
    /** before: change an argument. */
    setArg(i: number, value: any): void;
    /** before: the game's method does not run; `result` is returned instead. */
    skip(result?: any): void;
    readonly skipped: boolean;
    /** after: what the method returned (or the skip result). */
    result: any;
    /** after: change what it returns. */
    setResult(value: any): void;
    /** Shared by before and after of the same call. */
    state: Record<string, any>;
  }

  /** A node of a game screen (m.ui.screen, findScreen, wrap, layer). See README.md. */
  interface Node {
    readonly name: string;
    readonly gameObject: Obj;
    readonly transform: Obj;
    readonly ptr: NativePtr;
    find(path: string): Node | null;
    findAll(name: string): Node[];
    children(): Node[];
    create(spec: CreateSpec): Node;
    clone(opts?: { name?: string; parent?: Node }): Node | null;
    setText(text: string): Node;
    text(): string | null;
    setColor(color: string): Node;
    setSprite(sprite: Obj | NativePtr): Node;
    onClick(fn: (node: Node) => void): Node;
    show(): Node;
    hide(): Node;
    destroy(): void;
    alive(): boolean;
    rect(): { x: number; y: number; w: number; h: number };
    tree(depth?: number): string;
    [more: string]: any;
  }

  interface CreateSpec {
    name?: string;
    anchor?: 'top-left' | 'top' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right' | 'stretch';
    x?: number; y?: number; w?: number; h?: number;
    margin?: [number, number, number, number];
    image?: string | { color?: string; sprite?: Obj | NativePtr; sliced?: boolean; radius?: number };
    text?: string | { value: string; size?: number; color?: string; align?: 'left' | 'center' | 'right'; wrap?: boolean };
    onClick?(node: Node): void;
    alpha?: number;
    layout?: { dir: 'vertical' | 'horizontal'; spacing?: number; padding?: [number, number, number, number]; align?: string };
    inLayout?: boolean;
    active?: boolean;
  }

  /** Where a widget goes: anchor point of the parent, x/y inward from it, size. */
  interface WidgetPlace {
    parent?: Node | Obj;
    anchor?: 'top-left' | 'top' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right';
    x?: number; y?: number; w?: number; h?: number;
    /** HDK 8: uniform scale of the copy (1 = its natural size). Some widgets ignore a size
     * change (GpuPanel avatars): scale them instead. */
    scale?: number;
    /** Let the parent's layout group place it. */
    inLayout?: boolean;
    name?: string;
    /** Name (or part of it) of the copy to use as model, or the model itself. */
    template?: string | RegExp | Obj;
    keep?: boolean;
  }
  interface WidgetOpts extends WidgetPlace {
    text?: string;
    /** Data for UIWidget<T>.Initialize(T): a plain object becomes a T with those fields. */
    init?: object | Obj;
    onClick?(w: Widget): void;
    /** false: do not inject the game's services (Zenject). */
    inject?: boolean;
    active?: boolean;
  }
  /** A node for the copy, plus its widget component. */
  interface Widget extends Node {
    widgetClass: string;
    comp: Obj;
    get(member: string): any;
    set(member: string, value: any): Widget;
    call(method: string, ...args: any[]): any;
    init(data?: object | Obj): Widget;
    /** A UnityEvent of the component (onClick, onValueChanged...). */
    on(event: string, fn: (...args: any[]) => void): Widget;
    inject(): boolean;
    place(p: WidgetPlace): Widget;
    [extra: string]: any;
  }
  interface WidgetKit {
    button(text: string, onClick?: (w: Widget) => void, opts?: WidgetPlace & { variant?: 'primary' | 'secondary' | 'tertiary' | 'text' | 'alert' | 'dark' | number; size?: 'flex' | 'small' | 'xsmall' | 'large' | 'xlarge' | number; icon?: Obj }): Widget & { setLabel(t: string): Widget; setEnabled(on: boolean): Widget };
    card(opts?: WidgetPlace & { variant?: 'primary' | 'secondary'; layout?: 'horizontal' | 'vertical'; keepContent?: boolean }): Widget & { content: Node };
    cardButton(text: string, onClick?: (w: Widget) => void, opts?: WidgetPlace & { alt?: string; icon?: Obj }): Widget;
    progress(value: number, opts?: WidgetPlace): Widget & { setValue(v: number): Widget };
    ribbon(text: string, opts?: WidgetPlace & { color?: string }): Widget;
    paginator(count: number, index: number, opts?: WidgetPlace): Widget & { setPage(i: number): Widget };
    iconToggle(on: boolean, onChange?: (on: boolean, w: Widget) => void, opts?: WidgetPlace & { icons?: [Obj, Obj?] }): Widget & { setOn(v: boolean): Widget; isOn(): boolean };
    toggle(label: string, on: boolean, onChange?: (on: boolean, w: Widget) => void, opts?: WidgetPlace): Widget & { setOn(v: boolean): Widget; isOn(): boolean };
    slider(value: number, onChange?: (v: number, w: Widget) => void, opts?: WidgetPlace & { min?: number; max?: number; whole?: boolean }): Widget & { setValue(v: number): Widget; value(): number };
    input(value: string, onChange?: (t: string, w: Widget) => void, opts?: WidgetPlace & { placeholder?: string; onSubmit?(t: string, w: Widget): void; limit?: number }): Widget & { setValue(t: string): Widget; value(): string };
    dropdown(items: string[], index: number, onChange?: (i: number, label: string, w: Widget) => void, opts?: WidgetPlace): Widget & { setIndex(i: number): Widget; index(): number };
    spinner(opts?: WidgetPlace): Widget;
    stars(n: 0 | 1 | 2 | 3 | 4, opts?: WidgetPlace): Widget & { setStars(n: number): Widget };
    cp(current: number, target?: number, opts?: WidgetPlace): Widget & { setCp(c: number, t?: number): Widget };
    /** family: the number of the family's first species (25 Pikachu). */
    candy(family: number, opts?: WidgetPlace & { xl?: boolean }): Widget & { setSpecies(s: number): Widget };
    statsBar(label: string, value: number, opts?: WidgetPlace & { max?: number; showValue?: boolean }): Widget & { setValue(v: number): Widget };
    trainer(name: string, opts?: WidgetPlace & { onClick?(w: Widget): void }): Widget;
    /** A Pokémon's icon (Pokédex number). Icons load a moment later. */
    pokemon(species: number, opts?: WidgetPlace & PokemonLook): Widget & { setPokemon(species: number, look?: PokemonLook): Widget };
    xpBar(current: number, max: number, opts?: WidgetPlace & { color?: string }): Widget & { setValue(current: number, max: number): Widget };
    /** item: an Item number (1 Poké Ball, 701 Razz Berry...). */
    reward(item: number, count: number, opts?: WidgetPlace): Widget & { setReward(item: number, count: number): Widget };
    loot(item: number, count?: number, opts?: WidgetPlace): Widget & { setItem(item: number, count?: number): Widget };
    filterPill(text: string, onClick?: (w: Widget) => void, opts?: WidgetPlace): Widget;
    /** A scrolling list or grid (the game's scroll view). With items + render, cells are made a batch at a time as the player scrolls, a few per frame. */
    /** HDK 8: page dots with arrows. onChange(index) after an arrow tap. */
    tabs(count: number, index: number, onChange?: (i: number, w: Widget) => void, opts?: WidgetPlace & { color?: string; dot?: number; arrow?: number }): Widget & { setIndex(i: number): Widget; index(): number };
    /** HDK 8: an egg incubator picture. */
    incubator(opts?: WidgetPlace): Widget;
    /** HDK 8: a badge medal. type: Holoholo.Rpc.HoloBadgeType; rank 0..4. */
    badge(type: number, rank: number, opts?: WidgetPlace & { onClick?(w: Widget): void }): Widget & { setBadge(type: number, rank: number): Widget };
    /** HDK 8: the game's sprite of an item, loaded now and cached. */
    itemSprite(item: number): Obj;
    /** HDK 8: an item in a round frame with its count. */
    item(item: number, count?: number, opts?: WidgetPlace & { background?: string }): Widget & { setItem(item: number, count: number): Widget };
    /** HDK 8: a Pokémon's name in a chip; lang shows 'fr: Name' as the game does. */
    nameChip(species: number, opts?: WidgetPlace & { lang?: string; onClick?(w: Widget): void }): Widget;
    /** HDK 8: the appraisal bars. ivs 0..15, or a PokemonProto. */
    appraisal(ivs: { atk: number; def: number; sta: number; species?: number } | Obj, opts?: WidgetPlace & { background?: boolean; animate?: boolean }): Widget & { setIvs(ivs: { atk: number; def: number; sta: number } | Obj): Widget };
    list<T = any>(opts: WidgetPlace & { columns?: number; cellW?: number; cellH?: number; spacing?: number; padding?: number; items?: T[]; render?(item: T, cell: Node, index: number): void; batch?: number; perFrame?: number }): Widget & { content: Node; add(build?: (cell: Node) => void): Node; setItems(items: T[]): Widget; clear(): Widget; count(): number };
  }
  /** HDK 8 m.textures: which Pokémon a rule changes. Absent keys match everything. Forms,
   * costumes and genders: the game's number or name ('RAICHU_ALOLA', 'RaichuAlola', 'male'). */
  interface TextureMatch {
    species?: number | number[] | '*';
    shiny?: boolean;
    form?: number | string | Array<number | string>;
    costume?: number | string | Array<number | string>;
    gender?: number | string | Array<number | string>;
    test?(p: { species: number; shiny: boolean; form: number; costume: number; gender: number }): boolean;
  }
  /** HDK 8 m.textures: how they look. PNG/JPG paths are files of the mod's assets/. */
  interface TextureLook {
    /** Degrees added to the hue. */
    hue?: number;
    /** Multipliers (1 = unchanged). */
    saturation?: number;
    brightness?: number;
    contrast?: number;
    /** Multiplies the colours: '#rrggbb' or [r, g, b]. */
    tint?: string | [number, number, number];
    gray?: boolean;
    invert?: boolean;
    /** Your own pixel code, last: rgba bytes of the texture, changed in place. */
    pixels?(rgba: Uint8Array, width: number, height: number): void;
    /** Replaces every model texture (models with one texture). */
    image?: string;
    /** Replaces model textures by name (names from m.textures.dump): any texture of the materials (_MainTex, _LayerMap, _FaceTex, _IrisTex...). */
    images?: Record<string, string>;
    /** Replaces the icon; false: keep the game's icon. */
    icon?: string | false;
    /** Material colours (shader values 0..1, as dump() writes them in info.json): { "_cAmbn": [r, g, b, a] }
     *  for every material, { "Body01._cAmbn": "#ff8800" } for one. */
    colors?: Record<string, [number, number, number, number?] | [number, number, number] | string>;
    /** Also change the particle effects (Pikachu's sparks...). */
    effects?: boolean;
  }
  interface PokemonLook {
    shiny?: boolean; form?: number; costume?: number;
    /** 1 male, 2 female. */
    gender?: number;
    shadow?: boolean; purified?: boolean;
    /** Temporary evolution id (1 mega, 2 mega X, 3 mega Y...). */
    mega?: number;
    showName?: boolean; silhouette?: boolean;
    outline?: string;
  }

  interface PageUi {
    section(title: string): {
      button(label: string, fn: (ui: PageUi) => void, opts?: { icon?: number | { species: number; shiny?: boolean; form?: number } }): any;
      text(label: string, opts?: object): any;
      toggle(label: string, value: boolean, fn: (on: boolean, ui: PageUi) => void, opts?: object): any;
    };
    note(text: string): void;
    open(id: string, params?: object): void;
    refresh(): void;
    back(): void;
    close(): void;
    [more: string]: any;
  }

  interface CoreEvents {
    'catch': Record<string, any>;
    'fort.spin': Record<string, any>;
    'pokemon.evolve': Record<string, any>;
    'pokemon.powerup': Record<string, any>;
    'pokemon.release': Record<string, any>;
    'level.up': Record<string, any>;
    'encounter.start': {};
    'encounter.end': {};
    'encounter.pokemon': PokemonStats & { source: 'Wild' | 'Quest' | 'Rocket' | 'Lure' | 'Raid' };
    'screen.open': { name: string };
    'screen.close': { name: string };
    'menu.open': {};
    'menu.close': {};
    'scene': { name: string; handle: number };
    'scene.load': { name: string; handle: number };
    'mods.bundle': { bundleId: string; mods: string[] };
  }

  /** HDK 8: a Pokémon read from the game (m.game.readPokemon, screen data). */
  interface PokemonData {
    /** The player's Pokémon id (a string: ids go past 2^53); null for a wild one. */
    id: string | null;
    species: number; name: string; nickname: string | null;
    cp: number; hp: number; maxHp: number;
    atk: number; def: number; sta: number; ivPct: number;
    cpm: number; level: number;
    form: number; costume: number; gender: number;
    shiny: boolean; shadow: boolean; purified: boolean; lucky: boolean; favorite: boolean;
    /** Move ids (Holoholo.Rpc.HoloPokemonMove), fast move first. */
    moves: number[];
    heightM: number; weightKg: number;
    /** The ball it was caught with (item id). */
    ball: number;
    /** The moves' names in the game's language (read on first use). */
    readonly moveNames: string[];
    capturedMs: number; size: number;
    /** The game's PokemonProto, for anything else. */
    proto: Obj;
  }
  interface ScreenDataHelpers {
    pokemon(proto: NativePtr | Obj | null): PokemonData | null;
    /** The value of the first field of this type (for obfuscated field names). */
    byType(obj: Obj, typeName: string): any;
    list(v: any): any[];
    get(obj: Obj, name: string): any;
  }
  type ScreenData =
    | { screen: 'PokemonInfoGuiController'; pokemon: PokemonData | null }
    | { screen: 'EncounterGuiController'; pokemon: PokemonData | null; encounterId: string | null; encounterType: number;
        spawnPointId: string | null; location: { lat: number; lng: number } | null;
        /** The chance of each ball (item id), 0..1. */
        capture: Array<{ item: number; chance: number }> | null }
    | { screen: 'PokemonInventoryGuiController'; sortOrder: number; context: number; remoteTrade: boolean }
    | { screen: 'ItemInventoryGuiController'; total: number; items: Array<{ item: number; count: number; name: string }> }
    | { screen: 'PokedexGuiController'; category: number }
    | { screen: 'PokedexInfoGuiController'; species: number; name: string; form: number; shiny: boolean; costume: number; gender: number; category: number }
    | { screen: 'PlayerProfileGuiController'; tab: number; player: {
        name: string | null; level: number; xp: number; prevLevelXp: number; nextLevelXp: number;
        kmWalked: number; caught: number; encountered: number; pokedex: number; stops: number; eggsHatched: number; evolutions: number;
        raidsWon: number; trades: number; ballsThrown: number;
        /** The game's PlayerStats, for anything else. */
        stats: Obj | null } | null }
    | ({ screen: 'RaidApproachUIController'; gym: string | null } & RaidData)
    | ({ screen: 'RaidLobbyGuiController'; battleStarted: boolean; players: number; owner: string | null; private: boolean;
        joinEndMs: number | null; battleStartMs: number | null; battleEndMs: number | null; lobby: Obj | null } & RaidData)
    | { screen: 'GymBattleUIVNext'; player: BattleSide | null; boss: BattleSide | null }
    | ({ screen: string } & Record<string, any>);
  /** HDK 8: a raid as the game knows it (raid screens). Times in ms (server clock). */
  interface RaidData {
    /** The raid's seed (a string: it goes past 2^53). */
    seed: string; level: number; pokemon: PokemonData | null;
    spawnMs: number; battleMs: number; endMs: number; serverMs: number;
    complete: boolean; free: boolean; scheduled: boolean;
    /** The ball item used to catch the boss. */
    ball: number; megaShields: number;
    canJoin: boolean; playersInLobby: number;
    ticketUsed: boolean; remoteTicketUsed: boolean; freeTicket: boolean;
    lobbyJoinEndMs: number | null;
  }
  /** HDK 8: one side of a raid or gym battle. */
  interface BattleSide {
    species: number; pokemon: PokemonData | null;
    hp: number; energy: number; alive: boolean; megaShield: number;
  }
  interface PokemonStats {
    species: number; cp: number; atk: number; def: number; sta: number;
    cpm: number; shiny: boolean; ivPct: number; level: number;
  }

  interface Player {
    id: string; name: string; level: number; xp: number; level_xp: number; next_level_xp: number;
    stardust: number; coins: number; team: string; created_ms: number; captures: number; stops: number;
  }
  interface OwnedPokemon {
    pokemon_id: number; species: number; name: string; nickname: string | null; form: number;
    shiny: boolean; shadow: boolean; cp: number; atk: number; def: number; sta: number;
    iv_pct: number; cpm: number; favorite: boolean;
  }

  type Cb<T> = (err: Error | null, data: T | null) => void;

  /** The mod's toolbox: the `m` of client.js. */
  interface Mod {
    readonly id: string;
    readonly meta: Record<string, any>;
    readonly sdkVersion: number;
    /** logcat; with dev mode on also `ops/mod_dev.py logs` on the server. Objects as JSON. */
    log(...values: any[]): void;
    warn(...values: any[]): void;
    error(...values: any[]): void;
    /** Without a key: is the mod active. With a key: is that switch on. */
    active(key?: string): boolean;
    onToggle(key: string, fn: (on: boolean) => void): void;
    onEnable(fn: () => void): void;
    onDisable(fn: () => void): void;
    /** Every frame, on the main thread, while the mod is active. */
    tick(fn: () => void): void;

    // ---- the game by name
    type<N extends ClassName>(name: N): Type<N>;
    obj<N extends string = string>(p: NativePtr | Obj): Obj<N> | null;
    /** Harmony-style patch: before/after each call the game makes. */
    patch(typeName: ClassName, methodSpec: string, hooks: {
      before?(ctx: PatchContext): void; after?(ctx: PatchContext): void; always?: boolean;
    }): { detach(): void; method: string } | null;
    /** A game delegate (System.Action, UnityAction, Func<...>) running fn while the mod is active. */
    delegate(typeName: ClassName, fn: (...args: any[]) => any, opts?: { always?: boolean }): Obj;
    unity: {
      create(name: string, opts?: { parent?: Node | Obj; ui?: boolean; active?: boolean; keep?: boolean }): Obj;
      addComponent(target: Node | Obj, typeName: ClassName): Obj;
      component(target: Node | Obj, typeName: ClassName): Obj | null;
      components(target: Node | Obj, typeName?: ClassName): Obj[];
      componentsInChildren(target: Node | Obj, typeName: ClassName, includeInactive?: boolean): Obj[];
      gameObject(target: Node | Obj): Obj;
      transform(target: Node | Obj): Obj;
      children(target: Node | Obj): Obj[];
      find(path: string): Obj | null;
      findAll(typeName: ClassName, opts?: { assets?: boolean }): Obj[];
      first(typeName: ClassName, opts?: { assets?: boolean }): Obj | null;
      instantiate(original: Node | Obj, parent?: Node | Obj, opts?: { keep?: boolean }): Obj;
      destroy(target: Node | Obj): void;
      alive(target: Node | Obj): boolean;
    };

    // ---- events, data, waiting
    on<E extends keyof CoreEvents>(event: E, fn: (payload: CoreEvents[E]) => void, opts?: { always?: boolean }): () => void;
    on(event: string, fn: (payload: any) => void, opts?: { always?: boolean }): () => void;
    emit(event: string, payload?: any): void;
    wait(ms: number): Promise<void>;
    nextFrame(): Promise<void>;
    waitUntil<T>(test: () => T, opts?: { timeout?: number }): Promise<NonNullable<T>>;
    after(ms: number, fn: () => void): () => void;
    every(ms: number, fn: () => void): () => void;
    run(fn: () => Promise<any> | any): Promise<void>;
    game: {
      onResponse(protoName: string, fn: (data: Record<string, any>) => void, opts?: { always?: boolean }): () => void;
      player(cb?: Cb<Player>): Promise<Player>;
      items(cb?: Cb<{ items: { item: number; name: string; count: number }[] }>): Promise<{ items: { item: number; name: string; count: number }[] }>;
      candy(cb?: Cb<{ candy: { family: number; name: string; count: number }[] }>): Promise<{ candy: { family: number; name: string; count: number }[] }>;
      pokemon(cb?: Cb<{ pokemon: OwnedPokemon[]; truncated: boolean }>): Promise<{ pokemon: OwnedPokemon[]; truncated: boolean }>;
      pokemonStats(proto: NativePtr): PokemonStats | null;
      /** HDK 8: a PokemonProto (pointer or object) as plain data. */
      readPokemon(proto: NativePtr | Obj): PokemonData | null;
      /** HDK 8: names in the game's language (cached): move id, item id, type id. */
      moveName(move: number): string;
      itemName(item: number): string;
      typeName(type: number): string;
      levelFromCpm(cpm: number): number;
      pokemonName(species: number): string;
      pokemonFilter(keyword: string, test: (stats: PokemonStats | null, proto: NativePtr) => boolean): () => void;
    };

    // ---- files, languages, settings, other mods
    assets: {
      list(): string[];
      has(path: string): boolean;
      bytes(path: string): Uint8Array;
      text(path: string): string;
      json(path: string): any;
      /** A PNG/JPG of the mod as a Sprite. */
      image(path: string): Obj;
      /** A WAV of the mod as an AudioClip. */
      sound(path: string): Obj;
      play(sound: string | Obj, opts?: { volume?: number }): boolean;
      gameSprite(name: string): Obj | NativePtr | null;
      gameSound(name: string): Obj | null;
      gameTexture(name: string): Obj | null;
      gameObject(name: string): Obj | null;
      gameNames(typeName?: ClassName, filter?: string | RegExp): string[];
    };
    /** HDK 8: how Pokémon look (3D models and icons): recolors and texture packs. */
    textures: {
      /** A rule, active while the mod is; the newest matching rule wins. Returns its remover. */
      pokemon(match: TextureMatch, look?: TextureLook): () => void;
      /** A pack: a JSON file of assets/ (or the object) { pokemon: (TextureMatch & TextureLook)[] }. */
      pack(src: string | { pokemon: Array<TextureMatch & TextureLook> }): () => void;
      /** A recoloured copy of a game Texture2D or Sprite (only the colour filters of look). */
      recolor(textureOrSprite: Obj | NativePtr, look: TextureLook): Obj;
      /** Writes a Pokémon's textures and icon as PNG files ('pm25', 'pm25.s', 'pm26.fALOLA') to
       * Android/data/com.project.haunter/files/texture-dump/<address>/ (with info.json). */
      dump(address: string, opts?: { effects?: boolean; all?: boolean }): { dir: string; files: Array<{ file: string; texture?: string; property?: string; icon?: boolean; width: number; height: number; renderer?: string }> };
      state(): { rules: number; live: number; models: number; icons: number };
    };
    readonly lang: string;
    i18n(texts: Record<string, Record<string, string>>): void;
    t(key: string, vars?: Record<string, string | number>): string;
    settings: {
      get(key: string): any;
      set(key: string, value: any): void;
      all(): Record<string, any>;
      onChange(fn: (key: string, value: any) => void): void;
    };
    /** The admin's config (mod.json "config", edited in the Admin Studio). */
    readonly config: Record<string, any>;
    export<T>(value: T): T;
    require(id: string): any;

    // ---- storage, network
    storage: { get(key: string, def?: any): any; set(key: string, value: any): void };
    /** sdk 5: the mod's server part (server.py). */
    server: {
      /** api.notify / api.broadcast in server.py: fn within a few seconds. opts.mod: another mod's events. */
      on(event: string, fn: (data: any, info: { mod: string; event: string }) => void, opts?: { mod?: string; always?: boolean }): () => void;
      /** GET /mods/<id>/<path>?query: the JSON answer; rejects with e.status / e.data on a non-200. */
      get<T = any>(path: string, query?: Record<string, string | number | boolean>): Promise<T>;
      post<T = any>(path: string, body?: any): Promise<T>;
    };
    /** sdk 5: values saved on the server for this player and mod (api.player_data in server.py).
     * Max 200 keys of 16 KB JSON. The player's client can change them: check on the server. */
    cloud: {
      all(): Promise<Record<string, any>>;
      get<T = any>(key: string, fallback?: T): Promise<T>;
      set<T>(key: string, value: T): Promise<T>;
      delete(key: string): Promise<void>;
    };
    http: {
      get(path: string, cb: (err: string | null, status: number, text: string | null) => void): void;
      post(path: string, body: any, cb: (err: string | null, status: number, text: string | null) => void): void;
    };

    // ---- interface
    ui: {
      screen(match: string | RegExp, handlers: ((screen: Node) => void) | { onOpen?(screen: Node): void; onClose?(screen: Node): void }): () => void;
      findScreen(match: string | RegExp): (Node & { data(): ScreenData | null }) | null;
      screens(): string[];
      /** HDK 8: what the newest shown screen matching `match` shows, as plain data. */
      screenData(match: string | RegExp): ScreenData | null;
      /** HDK 8: fn(data) when a matching screen opens and each time its data changes. */
      onScreenData(match: string | RegExp, fn: (data: ScreenData) => void, opts?: { interval?: number }): () => void;
      /** HDK 8: a data reader for another screen class (short or full name). */
      defineScreenData(className: string, reader: ((controller: Obj, helpers: ScreenDataHelpers) => Record<string, any>) | {
        read(controller: Obj, helpers: ScreenDataHelpers): Record<string, any>;
        /** A cheap string that changes when the data does. */
        key?(controller: Obj, helpers: ScreenDataHelpers): string;
      }): () => void;
      /** HDK 8: the screen classes screenData knows. */
      screenDataTypes(): string[];
      wrap(obj: Obj | NativePtr): Node | null;
      layer(): Node | null;
      /** HDK 7: a copy of one of the game's widgets (class name, short or full), injected like the game's. */
      widget(cls: string, opts?: WidgetOpts): Widget;
      /** HDK 7: the widget classes with a copy in memory now, most copies first. */
      widgets(filter?: string | RegExp): { class: string; count: number; names: string[] }[];
      /** HDK 7: the copies of one widget class that can serve as a model. */
      widgetTemplates(cls: string, filter?: string | RegExp): { name: string; active: boolean; asset: boolean }[];
      /** HDK 7: keeps a copy of these classes as soon as they are in memory (now, or when a screen that has them opens), so m.ui.widget can make them later anywhere. */
      keepWidgets(classes: string | string[]): { kept: string[]; waiting: string[] };
      /** HDK 7: the classes given to keepWidgets still waiting for their screen. */
      widgetsWaiting(): string[];
      /** HDK 7: shortcuts for the common game widgets. */
      readonly kit: WidgetKit;
      uiRoots(): Node[];
      inspect(target?: string | RegExp | Node, depth?: number): string | null;
      page(def: { id?: string; title?: string; section?: string; label?: string; entry?: boolean; theme?: any; build(ui: PageUi, params: any): void }): string;
      open(id: string, params?: object): boolean;
      openPage(id?: string, params?: object): boolean;
      refresh(id?: string): void;
      isOpen(id?: string): boolean;
      openGame(name: 'pokemon' | 'bag' | 'pokedex' | 'shop' | 'battle' | 'news' | 'settings' | 'camera' | 'haunter' | 'menu' | 'closeMenu'): boolean;
      mainMenuButton(def: { label: string; icon?: Obj; page?: string | true; params?: object; onClick?(): void }): () => void;
      toast(text: string, opts?: object): boolean;
      dialog(opts: object): boolean;
      nativeModal(opts: { title?: string; message?: string; image?: Obj; closeable?: boolean; buttons?: { text: string; style?: string }[]; onButton?(i: number): void }): boolean;
      spriteFromPng(b64: string): Obj | NativePtr | null;
      spriteFromPixels(w: number, h: number, fill: (px: Uint8Array, w: number, h: number) => void, opts?: { border?: any }): Obj | NativePtr | null;
      gameSprite(name: string): Obj | NativePtr | null;
      [more: string]: any;
    };

    // ---- raw access (by address)
    /** enter(args) runs before the function, leave(retval) after it (only if enter ran); a bare
     *  function hooks one instruction. `this` is the same Invocation in both. Null if it
     *  cannot be installed. */
    hook(target: HookTarget, callbacks: HookCallbacks | ((this: Invocation, args: NativePtr[]) => void), opts?: { always?: boolean; name?: string }): { detach(): void } | null;
    replace(target: HookTarget, retType: string, argTypes: string[], impl: (original: any, ...args: any[]) => any, opts?: { name?: string }): boolean;
    native(target: HookTarget, retType: string, argTypes: string[]): (...args: any[]) => any;
    resolve(target: HookTarget): NativePtr;
    /** HDK 6: the MethodInfo* of the one method matching a signature (for il2cpp `call`). */
    methodInfo(spec: TargetSpec): NativePtr;
    pin(obj: NativePtr): NativePtr | null;
    unpin(handle: NativePtr): void;
    alive(obj: NativePtr): boolean;
    il2cpp: Record<string, any>;
  }

  /** One line of Haunter.targets(): how a hook target resolved on this game build. */
  interface TargetReport {
    /** The mod id, 'sdk-core', 'sdk-console' or a core adapter ('haunter-ui'...). */
    mod: string;
    target: string;
    /** rva: the verified rva of this build was used; metadata: name / signature / pattern. */
    how: 'rva' | 'metadata';
    /** ok: metadata gives the same address; drift: it does not; error: it does not resolve;
     *  none: nothing to compare (bare rva, or metadata only). */
    check: 'ok' | 'drift' | 'error' | 'none';
    error?: string;
  }

  interface ModInfo {
    id: string;
    version: string;
    source: 'bundled' | 'server' | 'sdk';
    kind: 'toggle' | 'feature';
    active: boolean;
  }

  /** The HDK itself: the second argument of a mod (`function (m, Haunter)`) and, in the dev
   *  console, the global `Haunter`. */
  interface Hdk {
    /** HDK version (6). */
    readonly version: number;
    /** The game build the agent is for ('0.439.0'). */
    readonly clientVersion: string;
    /** Raise an event for every mod (m.on). */
    emit<E extends keyof CoreEvents>(event: E, payload: CoreEvents[E]): void;
    emit(event: string, payload?: any): void;
    /** Every loaded mod. */
    mods(): ModInfo[];
    /** How every hook target resolved (dev console): fix each 'drift' / 'error' before an update. */
    targets(): TargetReport[];
    /** The address of a target, with the same rules and report as m.hook (core adapters). */
    target(spec: TargetSpec, owner?: string): NativePtr;
    /** A printable view of a game value (dev console). */
    inspect(value: any, depth?: number): string;
    /** State of the server mod bundle (id, check times, errors). */
    bundle(): Record<string, any>;
    /** The mod store of this server (mods with "store" in mod.json). */
    readonly store: {
      catalog(): { id: string; name: string; version: string; description: string; author: string; installed: boolean }[];
      /** Installs it (and the store mods it requires); resolves with the installed ids. */
      install(id: string): Promise<string[]>;
      remove(id: string): Promise<string[]>;
    };
  }
}

/** The HDK (see Haunter.Hdk). */
declare const Haunter: Haunter.Hdk;

/** A native address: native.Ptr of the Haunter native runtime (packages/native-runtime/API.md). */
interface NativePtr {
  add(n: number | bigint | NativePtr): NativePtr;
  sub(n: number | bigint | NativePtr): NativePtr;
  isNull(): boolean;
  equals(other: NativePtr): boolean;
  toInt32(): number;
  toUInt32(): number;
  readPointer(): NativePtr;
  readU8(): number; readS8(): number; readU16(): number; readS16(): number;
  readU32(): number; readS32(): number; readU64(): bigint; readS64(): bigint;
  readU64AsNumber(): number; readS64AsNumber(): number;
  readFloat(): number; readDouble(): number;
  readCString(max?: number): string | null;
  readUtf8(len?: number): string | null;
  readUtf16(len?: number): string | null;
  readBytes(len: number): number[];
  readBuffer(len: number): ArrayBuffer;
  writePointer(v: NativePtr): NativePtr;
  writeU8(v: number): NativePtr; writeS32(v: number): NativePtr; writeU32(v: number): NativePtr;
  writeS64(v: number | bigint): NativePtr; writeU64(v: number | bigint): NativePtr;
  writeFloat(v: number): NativePtr; writeDouble(v: number): NativePtr;
  writeBytes(bytes: ArrayBuffer | Uint8Array | number[]): NativePtr;
  toString(radix?: number): string;
}

/** `this` in hook callbacks: the same object in enter and leave (keep state on it). */
interface Invocation {
  /** Registers by name: x0-x8, d0-d7 (all of x0-x30, sp, pc in an instruction hook). */
  readonly context: Record<string, NativePtr>;
  readonly returnAddress: NativePtr;
  readonly threadId: number;
  [state: string]: any;
}

/** The value the hooked function returns, in leave(retval). */
interface Retval extends NativePtr {
  replace(v: NativePtr | number | bigint | boolean): void;
}

/** m.hook / native.hook callbacks. leave runs only if enter ran. */
interface HookCallbacks {
  enter?(this: Invocation, args: NativePtr[]): void;
  leave?(this: Invocation, retval: Retval): void;
}

/** The Haunter native runtime (core adapters and the dev console; mods use `m`). */
declare const native: {
  readonly version: string;
  readonly Ptr: { new (v: number | bigint | string): NativePtr };
  readonly NULL: NativePtr;
  ptr(v: number | bigint | string): NativePtr;
  /** A callable native function; a call that faults throws "access violation…". */
  fn(addr: NativePtr, ret: string, args: string[]): ((...args: any[]) => any) & { address: NativePtr };
  callback(f: (...args: any[]) => any, ret: string, args: string[]): NativePtr;
  hook(addr: NativePtr, callbacks: HookCallbacks | ((this: Invocation, args: NativePtr[]) => void)): { detach(): void };
  /** Every call goes to `replacement` (a native.callback); a native.fn of `addr` called from
   *  inside it reaches the original. */
  replace(addr: NativePtr, replacement: NativePtr): { original: NativePtr; detach(): void };
  replace(addr: NativePtr, ret: string, args: string[], impl: (original: (...args: any[]) => any, ...args: any[]) => any): { original: (...args: any[]) => any; detach(): void };
  revert(addr: NativePtr): boolean;
  module(name: string): { name: string; path: string; base: NativePtr; size: number; symbol(name: string): NativePtr | null } | null;
  backtrace(inv: Invocation, max?: number): NativePtr[];
  describe(addr: NativePtr): string;
  mem: {
    alloc(size: number): NativePtr;
    cstring(s: string): NativePtr;
    copy(dst: NativePtr, src: NativePtr, size: number): void;
    protect(addr: NativePtr, size: number, prot: string): boolean;
    flush(addr: NativePtr, size: number): void;
    /** Byte pattern with '??' wildcards; returns the addresses of the hits. */
    scan(addr: NativePtr, size: number, pattern: string): NativePtr[];
  };
  fs: {
    read(path: string): string;
    write(path: string, text: string): void;
    append(path: string, text: string): void;
    readBytes(path: string): ArrayBuffer;
    exists(path: string): boolean;
    remove(path: string): boolean;
    list(dir: string): string[];
  };
};

/** The mod's toolbox, as client.js receives it. */
declare const m: Haunter.Mod;
