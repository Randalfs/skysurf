# hand3

Anatomical right forearm + hand from MakeHuman (CC0) via the MPFB Blender add-on.

1. `blender -b --python step1.py` builds a rigged human (`human.blend`).
2. `blender -b human.blend --python export_hand.py` isolates the forearm/hand, subdivides it (level 2), bakes cavity shading, marks nails and writes `hand_mh.bin` + `hand_mh.json`.
3. Those are embedded as base64 in `hand_mh_data.js`; `hand3.js` rebuilds the skinned mesh with the same interface as hand2 (`create/applyPose/fingertips/seat`).

MakeHuman assets are CC0: http://www.makehumancommunity.org/
