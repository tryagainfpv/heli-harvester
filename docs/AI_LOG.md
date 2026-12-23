# AI change log

Newest first. Claude and Gemini both read this before starting and add to it when they finish.

## Working on now

| Who | Branch | Files | Task |
|---|---|---|---|
| nobody | - | - | - |

## Waiting for David

- Next visual step, not started: farms, sawmill, cabins, animals, traffic, rotor dust and spray, wildfire flames.
- After that: a picture sheet of all liveries, so he can choose keep, repaint or retire.
- Pay questions, his decision only: Paladin ($750K) earns about twice what the $1.25M Spark does; the invoice says $250 a tree but pays $500; some ability descriptions don't match what the helicopter does.

## Entry template

```
### YYYY-MM-DD - Claude or Gemini - short title
Commit: <hash>   Live: web yes/no, Windows app yes/no
Changed: what, and which files
Tested: what was really run, and the result
Not tested: be honest
Watch out: anything the other AI could trip over
```

## Entries

### 2026-12-23 - Claude - Shared AI rules
Commit: the one that adds this file   Live: no game change
Changed: added `AGENTS.md`, `CLAUDE.md`, this log and the teamwork skill.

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
