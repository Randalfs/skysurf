# Skysurf

A browser surf game (CS:GO surf-party style): Source-engine movement ported from Valve's `gamemovement.cpp`, mouse-only steering, 16 switchable graphics themes, knives and hands viewmodel, per-theme music, ambience and riding sounds that fit the ground (skateboard, snowboard, hoverboard, ...).

Plain static site (Three.js r160, no build step). Open `index.html` through any static server, e.g. `python3 -m http.server`.

Controls: mouse to aim and steer, `Space` starts the run again, `R` goes back to the last checkpoint, `Esc` pauses, `O` full screen, `M` toggles classic A/D, `N` mutes.

## Credits
Skateboard on planks (`props/bayou_skate.js`): made from CC0 recordings of wood by Kenney (Impact Sounds) and from OpenGameArt. Riding sounds of the other worlds (`loco/skate_*.js`): made from CC0 recordings by bruno.auzet, Bruno_Garcez, Piement_infernal, ggc9, BlackNeon1234, jrsevers3 and Nox_Sound (Freesound), and from CC0 sounds by Kenney and OpenGameArt. Everything else is generated procedurally.

## Credits
- Skater (skater/), who rides for ghosts, online players, the family race, the tutorials, the pause screen and the 3D view: body from the MakeHuman base mesh, skin, hair and eyes from the MakeHuman asset packs (all CC0), via the MPFB Blender add-on. Clothes, headphones, board, knife and the other textures made for this game in Blender. The three characters to choose from (skater/a, b, c) are built the same way; their faces are not free material: please do not reuse them.
- Hand mesh: MakeHuman base mesh (CC0), via the MPFB Blender add-on. Grip pose solved and textures baked in Blender (hand4/blender).
- Nature models: "Nature Kit" by Kenney (www.kenney.nl), CC0. Plant models fern_02, calathea_orbifolia_01, shrub_02 from Poly Haven (polyhaven.com), CC0. Packed for the game with tools/pack.py into nature/. Also from Kenney (www.kenney.nl), CC0: Space Kit, Pirate Kit, Graveyard Kit, Car Kit, Racing Kit, City Kit (Commercial), Castle Kit, Fantasy Town Kit, Food Kit. Pantry and Valorant-like props from Poly Haven (polyhaven.com), CC0: CheeseBox_01, russian_food_cans_01, croissant, sweet_potato, long_life_food, cement_bag, rollershutter_window_01.
- Realistic arms (Hand: "Realistic arms"): "Fists (2025) | First Person Animations" by 1Matzh (https://sketchfab.com/3d-models/c7e8f959c4094be991b02213d4e66c20), licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), based on "Adult Male Arms and Hands" by NoneCG. Changed: trimmed to the right forearm and hand, knife grip pose added, animations re-baked for the game (hand5/blender).
- Swarm 3 models (all CC0): Quaternius "Ultimate Nature Pack" and "Ultimate Space Kit" (quaternius.com); "Free Mushroom Asset Kit" by Asset Quest (assetquest.dev); Kenney "Retro Fantasy Kit", "City Kit (Industrial)", "Survival Kit", "Space Station Kit" (kenney.nl); "Neon Signs Pack" (itch.io, CC0). Used in Andes, Thunder God, Rust, Solar, Abyssal Overgrowth, Synthwave and the new Mushroom Moon world.
- Sound effects (audio/sfx_*.mp3, CC0): Kenney UI Audio, Interface Sounds, Impact Sounds and RPG Audio (kenney.nl); swishes from OpenGameArt (CC0). sfx_new_record comes from "SoundPack01" (CC0 per its download page; no licence file came in the zip).
- Galactic Odyssey (original 8-stage space-opera world, galaxy/): mostly procedural; stage 1 uses Quaternius Ultimate Nature Pack and Kenney Space Kit models (CC0), stage 5 uses a Kenney pack (CC0).
- Maps: FLOW CIRCUIT, SKY PARKOUR and TRIPLE GAUNTLET are built through the custom-map hook (maps/*.js, window.SkyMaps). Ghost replays: ghost.js (run supabase_ghosts.sql in Supabase to enable the world #1 ghost).
- Themes Haunted Hollow, Neon Metropolis, Skyhold Kingdom, Grand Prix Sky and Dust Wasteland use CC0 Kenney kits (graveyard, city, castle, fantasy town, retro fantasy, racing, car, survival), Quaternius Ultimate Nature, Asset Quest mushrooms, Poly Haven props and the Neon Signs pack.
- Music: Neon Metropolis, Grand Prix Sky and Dust Wasteland use "Far Beyond", "No Gravity" and "Out of the Orbit" from Spacewave by Newc42 (itch.io, CC0). Haunted Hollow and Skyhold Kingdom use original in-game synth songs.
- Skate City (theme_skatecity.js, skate/): photo materials and sky from Poly Haven (polyhaven.com), CC0: concrete_wall_008, brushed_concrete, dirty_concrete, asphalt_02 and others, repainted with our own graffiti, tags, road paint and dirt. All lettering, buildings, trains and bridges are original.
- Themes Temperate Woodland, Coastal Cliffs, Inside a Van Gogh (style homage, public-domain artist), Grand Chessboard, Winter Games Halfpipe and Glowing Cavern: CC0 Kenney/Quaternius/Poly Haven/Asset Quest models plus procedural geometry. Glowing Cavern music: "Stars" from Spacewave by Newc42 (CC0).
