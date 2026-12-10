// Example texture pack: assets/textures.json says which Pokémon change and how.
// - Pikachu: its own texture and icon, painted over the game's (m.textures.dump('pm25') wrote
//   the originals to Android/data/com.project.haunter/files/texture-dump/pm25/);
// - shiny Pikachu: hue shift; Gengar: gray and brighter; Alolan Raichu: a blue tint.
// The whole mod is this line: the rules follow the mod's switch.
m.textures.pack('textures.json');
