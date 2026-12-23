# Updates

**Read this before you change anything. Add to it after every change.** Newest first. This applies to both Claude and Gemini.

## Working on now

| Who | Branch | Files | Task |
|---|---|---|---|
| Claude | `claude/farms-buildings` | `js/world.js`, `js/look.js` | Farms, sawmill, cabins and farm trees: looks only |

## Waiting for David

- Next visual steps after the farms: animals, traffic, rotor dust and spray, wildfire flames.
- After that: a picture sheet of all liveries, so he can choose keep, repaint or retire.
- Pay questions, his decision only: Paladin ($750K) earns about twice what the $1.25M Spark does; the invoice says $250 a tree but pays $500; some ability descriptions don't match what the helicopter does.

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
