# SKYSURF

A surf game in the browser, in the style of CS:GO surf maps: you ride steep ramps, steer with the mouse (or a finger).
Three.js r160 and plain script files. No build step and no packages: what is in this folder is what players get.

- Live at https://randalfs.github.io/skysurf/. GitHub Pages serves the `main` branch, so **a push to `main` goes live within minutes**.
- **This repository is public.** Anyone can read everything in it, this file included.
- Talk to the owner in plain words, without jargon, in the language they write in. Show pictures.

## Start it

```sh
sh tools/setup.sh         # once in every new copy, before the first commit
python3 tools/serve.py    # prints the address; takes a free port, so several copies can run side by side
```

`?pc=1` after the address forces the computer version, `?touch=1` the phone version. In a Claude session opened in this folder, the preview named `skysurf` does the same.

## Test it

Every tool tests the copy it is in, on its own port, cut off from the internet. Pictures go to `shots/`, which Git ignores.

| Command | What it answers |
|---|---|
| `python3 tools/test/check.py [world] [map ...]` | Does it start at phone and computer size without errors or missing files, and how fast does it run? |
| `python3 tools/test/look.py WORLD [map:place:view ...]` | What does it look like? Always from the same places, to compare before and after |
| `python3 tools/test/near.py WORLD [map ...]` | Does scenery cross the track, or come closer than 2600? |
| `python3 tools/test/ride.py map [map ...]` | Do six automatic riders reach the end, and where do they fall? |
| `python3 tools/test/falls.py map [map ...]` | Does anybody keep falling in the same place, from the start or from any checkpoint? |
| `python3 tools/test/online.py [part ...]` | Do quick matches and private rooms work? Three pretend players, a pretend online service |
| `python3 tools/test/cup.py [cups] [direct\|blocked\|trouble] [people]` | Does a whole family race work, from the menu to the podium? One phone, one computer, the rest pretend players, a pretend online service. Run `cup_rides.py` once before it, and again when a race track or the physics changes |
| `python3 tools/test/cup_net.py`, `python3 tools/test/cup_race.py`, `node tools/test/cup_rules.js` | The parts of the family race: the connection and its traffic, the ride itself, the rules (1500 cups) |
| `python3 tools/test/menu.py [size ...]` | Do words or buttons in the menu overlap? |
| `node tools/random_test.js` | Are 200 random tracks valid? |

- They need Python 3 with Playwright. `random:12` as a map means the random track with seed 12.
- Two tests at most run at once on a computer, also across sessions; the rest wait. `check.py` waits until it is alone, because it measures speed.
- They cannot test a real iPhone, real mouse capture or a live online match. Say so when you report.

## How it is put together

`index.html` holds the menu and loads every script. The order matters: 3D library, model packs, hands and knives, worlds, sound, maps, `game.js`, and then menu, phone, online and tutorial. Scripts reach each other through shared names on `window`; there are no imports.

| Part | Files |
|---|---|
| Engine: physics, track, checkpoints, drawing, switching worlds | `game.js`; `batcher.js` merges scenery that never moves, to draw faster; `curtain.js` is the loading screen and the soft change of map or world; `packs.js` fetches the model packs when a world needs them |
| Maps (the track) | `pipe`, `sunset` and `neon` are in `game.js`; the rest have one file each in `maps/` and add themselves to `window.SkyMaps`. `random.js` makes random tracks, `random_preview.js` shows them. `surf_a.js`, `surf_b.js` and `surf_c.js` are the CS-style maps, which have their own look and ignore the chosen world |
| Worlds (how it looks), 28 | `theme_NAME.js` and its layers `theme_NAME_l1.js` and up, `theme_NAME_arena.js`; each world adds `{id, name, apply(ctx)}` to `window.ThemePack`. `skate/` and `galaxy/` belong to one world each. Shared: `nature/` (packed models), `props/`, `floors/` (close-up ramp detail), `themes*.js`. Menu picture: `thumbs/ID.jpg`, 416 x 234 |
| Hands and knives | `hands*.js`, `hand2/` to `hand5/`, `weapons.js`, `knives_*.js` |
| Sound | Music: `music.js`, `music_race.js`, `audio/`. Effects: `sfx.js`. Background: `ambience_hub.js`, `ambience/`. Riding: `loco_hub.js`, `loco/skate.js` (which world has which ground, and where the joints are: wheels only on hard floors, a snowboard on snow, a hoverboard over what glows, as the owner chose) and its sounds `loco/skate_GROUND.js`; the Bayou has `props/bayou_skate.js` |
| Your own skater on film | `hero.js`: the pause screen (circles him, then replays the last seconds). It also puts him in the intro flight and the finish of `cinematic.js` |
| 3D view in the normal game | `view3d.js`: your skater from behind, off by default (C, the 3D button on a phone). It borrows the camera of `race/view.js`, so test a family race too after changing either |
| Menu and screens | `menu.js`, `mapgrid.js` (the maps with their pictures, `img/maps/ID.jpg`, 416 x 234), `modeflow.js` (one player, online, hot seat), `buttons.*`, `results.*`, `leaderboard.js`, `tutorial.*` |
| Phone | `touch.js`, `mobile_*`, `safearea.*`, `install.js`, `appmode.js`; the styles sit under `html.touch` |
| Other players | `ghost.js` (replays), `multiplayer.js` (online rooms), `hotseat.js` (taking turns on one device). `skater/` is the body they all ride in, also in the tutorial: `skater.js` loads him, dresses him in the player's colour and moves him |
| Choosing a skater | `characters.js`: four to choose from, saved as `skysurf_who`; everybody else reads `window.__who` ('' is the usual one, else 'a', 'b' or 'c'). `skater/cloth.js` draws the three characters from `skater/a`, `skater/b` and `skater/c`; their pictures are in `skater/who/`. A phone shows two of the others as theirs, a computer five (`FINE` in `race/view.js`). Somebody else's character goes through `Skater.meet` first, or the race stops for a moment when he appears |
| Family race (on screen "Juega con amigos" / "Play with friends") | Nobody has to start it: a cup begins when 80 % of the room is ready, as the owner wants; the same in `multiplayer.js`. `race/`: `rules.js` (the cup, no screen), `net.js` (phones talk directly; what cannot goes through the online service, under a fixed limit), `race.js` (joins both to the game), `ui.*` (screens), `view.js` (the race on screen), `show.*` (watching, cheers, podium). Tracks: `maps/cup_1.js` to `cup_4.js`, not in the normal map list |
| Languages and first lessons | `lang.js` (Spanish or English, asked once; event `skysurf:lang`), `tutorial_kids.*` (the tutorial, two minutes: steering, speed, bends, changing ramps, a race; before the first family race and in the menu). It rides on a track of its own, `maps/school.js`, hidden in the map list; the numbers behind its advice are at the top of the file |
| Online service | Supabase: leaderboard, ghosts and rooms. Tables in `supabase_*.sql`. The `sb_publishable_` key in the code is meant to be public |
| Updates | `version.json` and `<meta name="build">` in `index.html` make `updater.js` show "New version available" |

Worth knowing:
- Maps and worlds change without loading the page. Whatever remembers something about the track must listen to the event `skysurf:map`.
- A new world also needs a photo in `img/load/WORLD.webp` (1920 x 1080; `surf_...` maps have their own) and, if it uses model packs, a line in `WORLDS` in `packs.js`.

- 1 unit is about 1 inch. The track is a line of points 170 apart, and a "place" is one of those points (0 to about 700). Physics runs at 128 steps a second with CS:GO's surf values.
- `ctx` in `game.js` is everything a world may use (`add`, `setSky`, `setLights`, `setRampTexture`, `setRampTiles`, `addAnimated` ...). Players switch worlds while riding, so whatever a world adds must disappear again: add it through `ctx`, or remove it in the function that `apply` returns.
- In the browser console, `__g` is the player and the track, `__ctx` the scene. Settings are saved in localStorage as `skysurf_...`.
- `tutorial_data.js` is recorded from the real physics. If the Halfpipe or the movement in `game.js` changes, record it again with `Tutorial._record()`, or the demos ride through the ramps.

## Rules for every session

Several sessions may work on the game at the same time. These rules keep them out of each other's way.

1. **Your own copy, your own branch.** Never work in a folder that another session uses. New copy: `git clone https://github.com/Randalfs/skysurf`, then `sh tools/setup.sh`, then `git switch -c task/SHORT-NAME`.
2. **Only the files of your task.** The task names them. If something else needs a change, leave it and write in your report what should change and why.
3. **Shared files belong to the session that publishes:** `game.js`, `batcher.js`, `index.html`, `version.json`, `README.md`, `CLAUDE.md`, `.gitignore`, `.claude/`, `tools/`. Others change them only if their task says so. Exception: a new script of yours may get its own line in `index.html`, with `?v=1`.
4. **Publish only if the owner told this session to.** Otherwise: no push to `main`, no `tools/bump.sh`, no raised `?v=` numbers. Commit to your branch and push that branch. Never force a push, and never use `git stash`: copies made with `git worktree` share it.
5. **Never send test data online.** The leaderboard and the rooms are real. Do not save a time or join a room from a test copy; use the tools above.
6. **Nothing private or huge in Git.** No keys, passwords, e-mail addresses, personal names or folder paths from a computer, and no file over 10 MB. Blender files, videos and raw photos stay outside. `tools/setup.sh` switches on a check that refuses such commits: fix the cause, never skip the check.
7. **Stop only the servers and programs you started.** The game may already be running for somebody else.
8. **Check before you call it done.** Always `check.py` on what you changed, without errors at both sizes. For a world also `near.py` and `look.py`, for a map also `ride.py` and `falls.py`, for the menu also `menu.py`, for online rooms also `online.py`. Look at the pictures yourself.
9. **End with a report:** the branch, the files you changed, what you checked, what you could not check, and what the publishing session still has to do.

### What the owner wants, always

- It has to play well first and look good second.
- **Nothing in the player's way.** No scenery on or across the track, nothing closer than 2600 to the riding line, nothing that hides what comes next.
- On screen nothing overlaps anything else, and on a phone the menu needs no scrolling.
- Worlds look finished: a few things that belong together, not many random ones. For anything big and visual, show a picture early and agree on it.
- Everything is original. No logos, characters or copies from real brands, films or games.
- New players start in the world `skysurf`. Skate City becomes the main world only when the owner says so.
- No footsteps, in no world: the owner had them all removed on 2026-12-28.
- Removed on purpose, do not bring back: the parkour map, the running circuit, and the worlds Dust Wasteland and Grand Prix.
- Ask before downloading anything. Use only free material: CC0, or CC BY with a credit in `README.md`.
- Every new map gets its own `seed`; it decides where clouds and islands go.

## Publishing (only the session that was told to)

1. `git switch main && git pull`, then bring in every finished branch: `git merge --no-ff origin/task/NAME`.
2. Test again with the pieces together: `check.py` on every world and map that changed.
3. `sh tools/bump.sh`. It raises the `?v=` number of every changed script and stamps a new build. It stops if somebody published in the meantime. Files that another script loads (the pictures in `skate/`, for example) have their number in that script: raise it by hand. For the skater that is `V` in `skater/skater.js`.
4. Commit, naming the files, and `git push origin main`.
5. Make sure https://randalfs.github.io/skysurf/version.json shows the new build. Only then say that it is live.

### Adding a map or a world

- **Map:** use `maps/serpent.js` as the example, add its line next to the other maps in `index.html`, before `game.js`, and a picture in `img/maps/`.
- **World:** use `theme_coast.js` as the example. It needs its line in `index.html`, a picture in `thumbs/`, a song in `music.js` and a line in `WORLDS` of `loco/skate.js`, or it rides silently.
