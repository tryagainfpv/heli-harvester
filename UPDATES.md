# Updates

**Read this before you change anything. Add to it after every change.** Newest first. This applies to both Claude and Gemini.

## Working on now

| Who | Branch | Files | Task |
|---|---|---|---|
| - | - | - | Nothing claimed |

## Waiting for David

- Before any sale: settle the Suno commercial rights for the title song "Backcountry Daytrip".
- Livery names that match real brands (Black Panther, U.S. Coast Guard, Scuderia Rosso): rename or keep. His call.
- A full shift on his own computer, and a multiplayer game with another person over the internet.

## Decided by David

- **2026-12-23: Claude may fix bugs, code errors, wrong text, pay and price errors, and menu problems without checking in each time.** Anything creative or visual still needs his yes first.
- **Liveries:** keep 65, repaint 19, and the Paladin's Dragon Scale is removed. Liveries get more detailed as they cost more (overlapping stripes, tears with a pattern underneath). No all-over pattern wraps: they hide the shape of the helicopter.
- **The Spark is a trophy.** It's a personal electric aircraft and the "you beat the game" unlock. Costing the most without being the best earner is on purpose. Don't rebalance it or raise it again.

## Entry template

```
### YYYY-MM-DD HH:MM - Claude or Gemini - short title
Branch: <branch>   Commit: <hash>
Status: waiting for David / live on web / live on web and Windows app
Changed: what, and which files
Tested: what was really run, and the result
Not tested: be honest
Watch out: anything the other AI could trip over
```

## Entries

### 2026-12-25 21:16 - Claude - David's voice on the cattle move
Branch: `claude/cattle-voice`   Commit: `c24fc46`
Status: live on web, Windows app and Claude-Experimental (release `9d2cb58`, David said push it)
Changed: new recording `assets/radio/35_cattle_start.m4a` (his, never overwrite), hooked up in `js/audio.js`. Caption in `js/game.js` and `js/i18n_more.js` now says the same words, so ranch names are only in the job pop-up and on the pay slip.
Tested: started a cattle job in a browser; the clip plays through (7.2 s) with the right caption in English and Spanish.
Note: the PC copies of `35_cattle_start.m4a` are about 6 KB bigger than the repo copy because a Content Credentials tag was added during the copy. The audio is identical.

### 2026-12-25 20:35 - Claude - Job clipboard, cattle moving, fuel times, full translation
Branch: claude/job-board   Commit: 9046708
Status: live on web, Windows app and Claude-Experimental (release `ee39b74`, David said push it)
Changed: `js/game.js`, `js/world.js`, `js/i18n.js`, new `js/i18n_more.js`, `index.html`, `style.css`. Each solo shift opens a clipboard with 3 random jobs (trees, crops 6-8 fields, cattle move, supplies; the last three pay $5,000-$15,000). No more random pop-up missions; a wildfire can start a shift instead (12%, never twice running). Cows can escape during a cattle move ($1,500 each on top). Fuel lasts 3.0 min on the Robin up to 5.0 on the Paladin, and the warning comes with about 60 s left. All on-screen text is in the 7 languages. New English text needs a row in `js/i18n_more.js`.
Tested: job board suite, all 13 multiplayer modes with two players, test flight, every solo mode on low, and main screens in all 7 languages. Not tested: real frame rate, internet multiplayer, native speakers reading the translations.

### 2026-12-24 13:00 - Claude - Versus crop dusting, hangar clipboard, test fly, free cam stick
Branch: `claude/hangar-clipboard` (built on `claude/dust-devil-fields`)   Commits: `a50e961`, `27a91da`
Status: live on web and Windows app (release `e9d2e3d`, David said go ahead)
Changed: Dust Devil gives each pilot their own fields (host sends `slots` with `start_shift`), arrow and radar point only at your own, and the first pilot to dust all theirs wins and sends everyone home (`dust_devil_done` to the host, `dust_devil_win` from the host). Helipads follow seats, so an empty seat no longer leaves a player without a pad. Hangar info is a clipboard on the left with fuel (minutes per tank), ability summary and Test Fly (`this.testFlight`: no pay, clock, bills or saving). Free Cam Stick bind (`freeCam`, type `stick`).
Tested: full versus rounds in two linked windows, an AI pilot, and a near-tie; fields on 8 maps with 2-4 players; test flight start to finish; free cam with a simulated Xbox pad and radio; all 13 multiplayer modes and solo start on Low.
Not tested: over the internet, a real controller, High quality.
Watch out: versus crop dusting needs every player on the same version.

### 2026-12-24 10:50 - Claude - Axis endpoints, yaw and collective sensitivity
Branch: `claude/endpoints-sens`   Commit: `bd9a7ef`
Status: live on web and Windows app (release `38abb32`, David said push it)
Changed: `js/game.js`, `js/i18n.js`, `index.html`, `style.css`. "Set Endpoints" in Controller Bindings puts drag handles on the pitch, roll, yaw and collective axes (saved as `lo` / `hi` on the bind). Options has Yaw and Collective Sensitivity, 25-200%, for keyboard and controller.
Tested: dragging, saving, reset and flight inputs with a simulated radio; 100% climb, sink and takeoff match the live version; Xbox pad; every mode starts on Low.
Not tested: a real radio; opening the Windows app.
Open question for David: with Flight Assists on, collective ignores how far the stick or trigger is pushed. Make it follow the stick? (changes how Xbox triggers feel)

### 2026-12-24 10:20 - Claude - RC radio binding
Branch: `claude/radio-binds`   Commit: `87ef52a`
Status: live on web and Windows app (release `6244278`, David said push it)
Changed: `js/game.js`, `index.html`, `style.css`. Rebind takes the axis that moves most (0.2 travel, was 0.45). Pitch, roll, yaw and collective have an axis dropdown. New optional binds `yawAxis` / `collAxis` (index -1 = use the buttons). Switches on an axis can fire button actions. Unmapped devices no longer drive the bindings page, and a resting throttle no longer scrolls menus. A held button no longer keeps grabbing the active controller.
Tested: simulated radio and Xbox pad (bind, dropdown, reverse, flight inputs, old saved binds); every mode starts on Low. Windows app files match.
Not tested: a real radio; opening the Windows app.

### 2026-12-24 07:05 - Claude - Musical Helipads playlist
Branch: `claude/helipads-playlist`   Commit: `b30aa3c`
Status: live on web and Windows app (release `01188ed`, David said go ahead)
Changed: Musical Helipads moves to the next song each time the mode starts (`PADS_SONGS` in `js/audio.js`, `nextMusicalPadsSong()` called from `js/game.js`). New song `assets/audio/helipads_filtered_key_launch.mp3` (David made it with Suno); `theme_helipads.mp3` stays in the rotation. Credits updated.
Tested: rotation over 4 games, stop, mute and resume between rounds, title song afterwards; a two-window Musical Helipads game passed. Windows app files match.
Not tested: the other modes were not rerun; opening the Windows app; whether YouTube flags the song.
Watch out: to add a song, put the file in `assets/audio` and add one line to `PADS_SONGS`. In multiplayer each player's game picks its own song.

### 2026-12-24 06:28 - Claude - Title song swapped again
Branch: `claude/backcountry-daytrip`   Commit: `309c7e6`
Status: live on web and Windows app (release `e57f1e1`, David sent it as the replacement)
Changed: `assets/audio/title_backcountry_daytrip.mp3` (David made it with Suno) replaces `title_rolling_pulse.mp3`. Credits updated.
Tested: plays, stops, mutes and resumes, never at the same time as the Helipads song; every mode starts on Low.
Not tested: whether YouTube flags it.
Watch out: settle the Suno commercial rights for this song before the game is sold or earns money.

### 2026-12-24 06:21 - Claude - New title song from David
Branch: `claude/rolling-pulse`   Commit: `5469125`
Status: live on web and Windows app (release `fbce920`, David said push it)
Changed: `assets/audio/title_rolling_pulse.mp3` (David made it with Suno) replaces `theme_title.mp3`. Silence at the end trimmed so it loops. Credits updated. Musical Helipads keeps `theme_helipads.mp3`.
Tested: plays, stops, mutes and resumes, never at the same time as the Helipads song; every mode starts on Low.
Not tested: whether YouTube flags it.
Watch out: the Suno plan it was made on isn't confirmed. Settle that before the game is sold or earns money.

### 2026-12-24 05:32 - Claude - Real heat shimmer
Branch: `claude/heat-shimmer`
Status: live on web and Windows app (release `d39f881`, David said ship it)
Changed: new `js/heat.js` copies the patch of screen behind each exhaust and draws it back wavy. `js/vfx.js` uses it in place of the tan bubble and the dark smoke lumps, and falls back to those if `js/heat.js` is missing. Exhaust positions are the same as before.
Tested: all 11 fuel helicopters hovering and in forward flight; every mode on Low and High; a normal multiplayer shift with two linked windows.
Not tested: frame rate on a real graphics card, internet multiplayer.
Watch out: strength is `HHHeat.bend`. Drawing order matters: scenery, then heat (`renderOrder` 500), then aircraft (`HHHeat.lift` adds 600 to their solid parts), so the helicopters never bend. Don't give scenery a `renderOrder` above 500.

### 2026-12-24 04:39 - Claude - New crew buggies, seated riders, new fuel tech routine
Branch: `claude/utv-fuel-crew`   Commit: `2e31c39`
Status: live on web and Windows app (release `559fbdc`, David said push it out)
Changed:
- New `js/crew.js`: builds the red sport and green crew buggies, poses arms and legs, plans the fuel tech's walk. It replaces the two `assets/utv_*.glb` models, which were squashed so far they had holes.
- `js/world.js`: riders sit with hands on the wheel, open the door, get in and out, and carry a two-handed chainsaw. The hand bones were looked up by the wrong name, so nozzle, wands and saw had never shown up in anyone's hands.
- Fuel tech: nozzle in hand, walks round the helicopter, plugs in, stands still, unplugs, back to the reel. Filler spots for all 12 helicopters are in `HHCrew.PORTS`.
- `js/game.js` and `js/multiplayer.js`: replay camera and other pilots' helicopters use the same routine.
Tested: every mode on Low and High, seasons, two multiplayer modes with linked windows, saving and playing back crew movement, fuel tech on all 12 helicopters at 9 parking angles. Average wait before fuel flows and the crew's time between trees are about the same as before.
Not tested: frame rate on a real graphics card, internet multiplayer.
Watch out: a new or resized helicopter needs its own line in `HHCrew.PORTS`. The old `assets/utv_*.glb` files are still in the repo but nothing loads them.

### 2026-12-24 00:05 - Claude - New theme music, second version
Branch: `claude/music-v2`   Commit: `5430aa1`
Status: live on web and Windows app (release `3be01a9`, David listened and said ship it)
Changed: the guitar songs are gone. `assets/audio/theme_title.mp3` (title) and `assets/audio/theme_helipads.mp3` (Musical Helipads) replace them, in the style of David's Fingerplant music. Original, made in code, no samples. `js/audio.js` points at the new names, `docs/CREDITS.md` updated.
Tested: both songs start, stop, mute, unmute and never play together; every mode on Low; Musical Helipads with two linked windows.
Not tested: whether YouTube flags them, opening the Windows app.
Watch out: older song files are still in the Windows app folder, unused.

### 2026-12-23 23:55 - Claude - Buildings, dirt roads and new theme music
Branch: `claude/cabins-roads-music`   Commit: `0b8c98a`
Status: live on web and Windows app (release `672ff0f`, David asked for it to go live)
Changed:
- `js/world.js`: crop fields are now cut around yards, dirt roads, highway, river and orchard. Driveways don't cross the highway or share a junction. Side roads widen where they meet the main dirt road. Up to 4 orchard lanes now reach the main dirt road.
- New original music, made in code with no samples: `assets/audio/theme_acoustic.mp3` (title) and `assets/audio/theme_pads.mp3` (Musical Helipads). `title_music.mp3` is deleted because it got videos flagged. Don't bring it back.
- `js/audio.js`: one player per song, never both at once. `js/game.js`: loads the pads song when the mode starts. `docs/CREDITS.md` updated.
Tested: 600 maps checked for crops on buildings, roads or highway: none. 8 maps checked for trees touching buildings: none. Every mode on Low and High, all seasons on Low and Medium, 6 multiplayer modes with two linked windows, and music start, stop, mute and resume.
Not tested: how the music sounds by ear, whether YouTube flags it, internet multiplayer, frame rate on a real graphics card, opening the Windows app.
Watch out: maps are built from a shared seed, so everyone in a multiplayer room needs the new version or their fields and roads won't match. `startCropDusting` only uses fields without `cut`. The old song file is still in the Windows app folder, unused.

### 2026-12-23 23:12 - Claude - Pay, text and multiplayer fixes
Branch: `claude/fixes`   Commit: `3ebdb68`
Status: live on web and Windows app (release `53a6d9c`, David gave the go-ahead for code, pay and menu fixes)
Changed:
- Text now matches the game (invoice, crash banner, Kestrel, Albatross), in all languages that had it.
- Fuel and maintenance cut on Panther, Peregrine, Sparrow, Phoenix, Albatross, Gull and Raven, so a dearer helicopter earns more than a cheaper one. Prices and pay rates are the same. Spark untouched.
- Overtime no longer adds a shift, so it can't skip a scheduled minigame.
- Phoenix's wider bullseye zone works. Short bursts of fuel are billed.
- Multiplayer: every helicopter perk is off, as intended. Each pilot reports only their own score, so two pilots finishing together both get paid (`_mergeScores`).
- Saves that owned Dragon Scale get $9,500 back once.
Tested: each fix was run on the old and new version, and only the new one is right; every mode on Low and High; seasons on Low and Medium; all 13 multiplayer modes with two linked game windows on one machine.
Not tested: multiplayer over the internet, frame rate on a real graphics card, opening the Windows app. Earnings are from a simulation, not real players.
Watch out: multiplayer players on an old copy of the page can still overwrite scores until they reload.

### 2026-12-23 22:21 - Claude - 19 livery repaints, Dragon Scale removed
Branch: `claude/livery-repaints`   Commit: `26f92ba`
Status: live on web and Windows app (release `1fc070f`, David approved)
Changed: new paint pictures inside 19 files in `assets/liveries/`; swatch colours and `?v=` tags in `js/game.js`; matching tags in `js/ai_pilot.js`, `js/helicopter.js`, `js/multiplayer.js`. `paladin_valkyrie_plume.glb` and its shop entry are gone, and the computer pilot that wore it now wears Magma Striker.
Tested: every other block in the 19 model files is identical byte for byte, so shapes are untouched; every mode starts on Low and High with no errors; a save that owned and wore Dragon Scale loads on Naval Grey with everything else kept.
Not tested: real multiplayer, the hangar on a real graphics card.
Watch out: `paladin_desert_sandstorm` and `paladin_copper_forge` use a paint layout squeezed to about half length compared with `paladin_naval_slate`. Players who bought Dragon Scale get no refund unless David asks for one.

### 2026-12-23 21:33 - Claude - Livery picker ready
Status: no game change, waiting for David's picks
Changed: nothing in the game. All 85 liveries loaded without errors and were photographed in the game's own look.

### 2026-12-23 21:15 - Claude - Wildfire released, with Christmas-tree-sized trees
Branch: `claude/wildfire-look`   Commit: `adbeac5`
Status: live on web and Windows app (release `7f22f49`, David approved)
Changed: David said the fire trees were far too big. They were 11 to 17 m tall; now 2.7 to 7.2 m, like the normal orchard, standing in loose bunches off the dirt tracks instead of on a grid. In `js/world.js` each fire spot (`fireTrees`) now has `t.bunch`, the trees drawn and collided with there. Spots, spread, water and win or lose are untouched. Use `_paintFireTree(t, col)` to recolour a spot. `js/fire.js` draws per tree.
Tested: a seeded two-minute fire with 18 water drops is identical to the old live version; the same seed builds the same bunches twice, so multiplayer players should see the same trees; every mode starts on Low and High with no errors; the shift after a wildfire starts normally.
Not tested: frame rate on a real graphics card (about 20% more triangles in fire mode), real multiplayer, opening the Windows app.
Watch out: one fire spot is one bunch, so "trees extinguished" counts bunches. Helicopters now collide with the small trees, not the old giants.

### 2026-12-23 20:46 - Claude - Wildfire look
Branch: `claude/wildfire-look`   Commit: `3493087`
Status: waiting for David
Changed: new file `js/fire.js` (`window.HHFire`): drawn flames, trees that char from the bottom up, dark smoke columns, embers, steam and splash, scorched ground with a warm glow. In `js/world.js`: drawing hooks only, plus the ground and grass shaders read the fire map.
Tested: a seeded two-minute fire with 18 water drops gave identical tree, heat and structure states to the live version; every mode starts on Low and High with no errors; the shift after a wildfire starts normally; draw calls about the same.
Not tested: frame rate on a real graphics card, real multiplayer, a full wildfire flown by hand.
Watch out: with the new look on, the fire trees' instance colour holds char, heat and wetness, not a colour. Off switch: `window.ENV = { hhFire: false }` brings the old fire back.

### 2026-12-23 19:56 - Claude - Animals and traffic
Branch: `claude/animals-traffic`   Commit: `fe9212b`
Status: live on web and Windows app (release `bab50ef`, David approved)
Changed: new file `js/life.js` (`window.HHLife`). Farm animals have moving legs, grazing heads, varied coats and thicker ink, and run from a low helicopter inside their own field. Cow Roundup cows get the walk and coats only; its rules are untouched. Highway and parked vehicles get paint, dark glass and headlight pools at night. In `js/world.js`: one hook in `update`, and farm pond banks now reach the ground on slopes.
Tested: every mode starts on Low and High with no errors; car positions, speeds and sizes identical to the live version over 600 steps; startled animals stayed inside their fence.
Not tested: frame rate, real multiplayer, a full Cow Roundup played to the end.
Watch out: other players may see different animals running, since farm animals were never synced. Off switch: `window.ENV = { hhLife: false }`.

### 2026-12-23 19:31 - Claude - Darker river rocks, released with the helicopter effects
Release: `a65c48c`
Status: live on web and Windows app (David asked for this)
Changed: rocks in the river and around every pond are dark, textured stone with a thick ink line (`HHLook.stoneMat`, `stoneInk`, `asStone` in `js/look.js`; ponds through `js/dress.js`). A faint trace of rotor wash now shows at higher hover. Rock positions and sizes are the same.
Tested: every mode starts on Low and High with no errors.
Not tested: frame rate, real multiplayer.

### 2026-12-23 19:07 - Claude - Helicopter effects and sunset water
Branch: `claude/heli-effects`   Commit: `4fd3c25`
Status: live on web and Windows app (release `a65c48c`, David approved)
Changed: new file `js/wash.js` (`window.HHWash`): dust on dirt and gravel, spray and rings on water, leaves and grass over fields, snow in winter, for the player and other pilots. In `js/world.js`: `spawnRotorWash` and `spawnUtvDust` pass to it, `update` runs it, the water shader draws the rings (`uWash`). Also fixed a sunset bug from the water update: the sun's reflection was one solid orange patch and is now broken glints.
Tested: every mode starts on Low and High with no errors; tree positions, colliders and ground heights identical to `8b78d49`; a simulated second pilot kicks up dust; about 0.1 ms of processor time a frame.
Not tested: graphics card cost and frame rate, real multiplayer, the Windows app.
Watch out: tree files load in a random order, so `forestGrid` list order changes between page loads. That was already so; compare positions, not order. Off switch: `window.ENV = { hhWash: false }` brings the old wash back.

### 2026-12-23 18:29 - Claude - Spark decision recorded, starting helicopter effects
Status: no game change

### 2026-12-23 18:22 - Claude - Farms, cabins and yards
Branch: `claude/farms-buildings`   Commit: `9f47142`
Status: live on web and Windows app (release `87638c6`, David approved)
Changed: new file `js/dress.js` (`window.HHDress`) adds worn yards, grass tufts, gardens, washing lines, woodpiles, barrels, lumber and flower beds, swaps the low-poly farm trees for the forest's leafy ones, gives windows real glass that glows at dusk, and deepens washed-out prop colours. Three small hooks in `js/world.js`: run the dressing in `_batchScenery`, pass the night value, darker dirt-road tint.
Tested: every mode starts on Low and High with no errors; harvest trees, forest colliders and ground heights identical to `8b78d49` in all three seasons; wildfire then new shift keeps running; about 1% more draw calls; no memory growth from the new parts over six map rebuilds.
Not tested: real frame rate, the Windows app, multiplayer.
Watch out: the new props have no colliders, so helicopters pass through them. To place something in a yard, add it to `PLACES` in `dress.js`; props skip themselves if an orchard tree is too close. Turn it all off with `window.ENV = { hhDress: false }`.

### 2026-12-23 17:45 - Claude - This file replaces docs/AI_LOG.md
Status: live, no game change
Changed: David's rule is now stricter. Check this file before every change and add to it after every change. The log moved from `docs/AI_LOG.md` to `UPDATES.md`, and it goes straight to `main` so it's always current.

### 2026-12-23 - Claude - Shared AI rules
Commit: the one that adds this file   Live: no game change
Changed: added `AGENTS.md`, `CLAUDE.md`, the log (now this file) and the teamwork skill.

### 2026-12-23 - Claude - Ground and water
Commit: `3903464`   Live: web yes, Windows app yes
Changed: new dirt and gravel look (`GLSL_SOIL` in `js/look.js`); helipad gravel, orchard lanes, road edges, river, orchard and farm ponds (`js/world.js`); Cow Darts field, tufts and paths (`js/cow_darts.js`). The main valley's far mountains are hidden during Cow Darts.
Tested: every mode starts on Low and High with no errors; tree positions, colliders and ground heights are identical to `8b78d49`; wildfire then new shift does not freeze.
Not tested: real frame rate (the new water does more work per pixel), the Windows app itself, multiplayer between two real players.
Watch out: ground heights are gameplay. Change the paint, not the height.

### 2026-12-23 - Claude - New valley look, freeze fix, performance
Commit: `bfcd8f1`   Live: web yes, Windows app yes (went in together with `3903464`)
Changed: new file `js/look.js` (`window.HHLook`): leafy and conifer trees, ink outlines, wind, grass colour, clouds, scenery batching, shadow budget, frame-rate governor. Matching edits in `world.js`, `game.js`, `helicopter.js`, `vfx.js`, `course.js`, `musical_pads.js`, `cow_darts.js`. Fixed black ground on Low graphics.
Freeze fix: starting a new shift after a wildfire could give a negative time step, which threw the helicopter upward and hung an angle loop. The time step can no longer go below zero, and angles wrap in one step instead of a loop.
Tested: 110 of 110 mode-to-mode switches; David played it and said it was smooth.
Not tested: multiplayer between two real players.

### Starting point
`8b78d49` (2026-12-22) is the last version before Claude joined. Use it to compare or roll back.
