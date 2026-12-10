// Shiny Sound: the launcher's jingle plays with the encounter shiny sparkle.
//
// The sparkle hooks run on the Unity main thread, the only thread whose JNI class loader
// resolves the launcher class. The Java side (MainActivity.playShinySound) only posts to the
// Android main looper, so the game frame is not held up. Every managed call goes through
// runtime_invoke: a Java or managed exception comes back here.
const { klass, call, method, getClass, objectNew, arrayNew, newString } = m.il2cpp;

let bridge = null;   // { obj, callStatic, name, args }, pinned for the session
let broken = false;
let lastSoundMs = 0;
let loggedThisEncounter = false;

function javaBridge() {
  if (bridge) return bridge;
  const javaClass = klass('UnityEngine', 'AndroidJavaClass');
  // Both are overloaded with the same arity: picked by their parameter types.
  const ctor = m.methodInfo({ class: 'UnityEngine.AndroidJavaClass', method: '.ctor', params: ['string'] });
  const callStatic = m.methodInfo({ class: 'UnityEngine.AndroidJavaObject', method: 'CallStatic', params: ['string', 'System.Object[]'] });
  const obj = objectNew(javaClass);
  const objHandle = m.pin(obj);
  try {
    call(ctor, obj, [newString('com.project.haunter.launcher.MainActivity')]);
  } catch (e) {
    m.unpin(objHandle);
    throw e;
  }
  const name = newString('playShinySound');
  const args = arrayNew(klass('System', 'Object'), 0);
  m.pin(name);
  m.pin(args);
  bridge = { obj, callStatic, name, args };
  return bridge;
}

// HoloCharacter.PokemonModel (+0x250) -> IsShiny; null while the model is not built.
function holoCharacterShiny(holoChar) {
  try {
    if (!holoChar || holoChar.isNull()) return null;
    const model = holoChar.add(0x250).readPointer();
    if (model.isNull()) return null;
    return call(method(getClass(model), 'get_IsShiny', 0), model).add(0x10).readU8() !== 0;
  } catch (_) {
    return null;
  }
}

function onShinyFx(source, shiny) {
  if (!loggedThisEncounter) {
    loggedThisEncounter = true;
    m.log(source + ' shiny=' + shiny + (broken ? ' (sound bridge disabled)' : ''));
  }
  if (broken || shiny === false) return;
  const now = Date.now();
  if (now - lastSoundMs < 3000) return; // one jingle per sparkle burst, whichever hook fired
  lastSoundMs = now;
  try {
    const b = javaBridge();
    call(b.callStatic, b.obj, [b.name, b.args]);
    m.log('shiny sound played (' + source + ')');
  } catch (e) {
    // Launcher class missing (old APK) or JNI failure: stop trying for this session.
    broken = true;
    m.log('shiny sound disabled: ' + e.message);
  }
}

m.on('encounter.start', () => { loggedThisEncounter = false; }, { always: true });

m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterPokemon', method: 'PlayShinyFX', args: 0, rva: 0xac2222c }, { // EncounterPokemon.PlayShinyFX: the game only calls it for shinies
  enter(args) {
    let shiny = null; // an unbuilt model still counts
    try { shiny = holoCharacterShiny(args[0].add(0x40).readPointer()); } catch (_) {} // EncounterPokemon.character
    onShinyFx('EncounterPokemon.PlayShinyFX', shiny);
  }
}, { name: 'EncounterPokemon.PlayShinyFX' });
// The HoloCharacter sparkle paths also run for map Pokémon and for non-shinies ("Try"): only
// inside an encounter, and only for a model known to be shiny.
for (const [rva, name] of [[{ class: 'Niantic.Holoholo.Assets.Character.HoloCharacter', method: 'TryShowShinySparkles', args: 1, rva: 0x9c98750 }, 'HoloCharacter.TryShowShinySparkles'], [{ class: 'Niantic.Holoholo.Assets.Character.HoloCharacter', method: 'TryCreateShinyFx', args: 1, rva: 0x9c95224 }, 'HoloCharacter.TryCreateShinyFx']]) {
  m.hook(rva, {
    enter(args) {
      if (globalThis.__haunterInEncounter !== true) return;
      if (holoCharacterShiny(args[0]) === true) onShinyFx(name, true);
    }
  }, { name });
}
