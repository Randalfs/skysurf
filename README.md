# Skysurf

A browser surf game (CS:GO surf-party style): Source-engine movement ported from Valve's `gamemovement.cpp`, mouse-only steering with Space auto-bhop, 16 switchable graphics themes, knives and hands viewmodel, per-theme music, ambience and locomotion sounds (skateboard, motorbike, horse, minecart, ...).

Plain static site (Three.js r160, no build step). Open `index.html` through any static server, e.g. `python3 -m http.server`.

Controls: mouse to aim and steer, Space to hop, `M` toggles classic A/D, `N` mutes, `R` respawn.

## Credits
Footstep samples: CC0 packs from OpenGameArt (Fantozzi, [kdd]) and Kenney Impact Sounds. Everything else is generated procedurally.

## Credits
- Hand mesh: MakeHuman base mesh (CC0), via the MPFB Blender add-on. Grip pose solved and textures baked in Blender (hand4/blender).
- Realistic arms (Hand: "Realistic arms"): "Fists (2025) | First Person Animations" by 1Matzh (https://sketchfab.com/3d-models/c7e8f959c4094be991b02213d4e66c20), licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), based on "Adult Male Arms and Hands" by NoneCG. Changed: trimmed to the right forearm and hand, knife grip pose added, animations re-baked for the game (hand5/blender).
