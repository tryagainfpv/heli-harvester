---
name: heli-harvest-teamwork
description: Catches up on what Claude changed in Heli-Harvest and gives the workflow for sharing the repo - check UPDATES.md before every change, branch, test, get David's approval, release to the web page and Windows app, and update UPDATES.md after every change. Use at the start of any Heli-Harvest (heli-harvester) task, when David says Claude made changes, or before pushing or releasing.
---

# Working on Heli-Harvest with Claude

Read `AGENTS.md` first. Its hard rules win over anything here.

## 1. Catch up (before every change, not only once a session)

1. `git remote -v`. The remote for `tryagainfpv/heli-harvester` may be called `deploy` or `origin`. Use that name for `<remote>` below.
2. `git status`. If there are uncommitted changes you didn't make, **stop and ask David**. Don't stash, reset or overwrite them.
3. `git switch main`, `git fetch <remote>`, then `git merge --ff-only <remote>/main`. If that fails, stop and tell David.
4. Read `UPDATES.md` from the top. For anything new, look at the commit too: `git show --stat <hash>`.
5. If "Working on now" shows Claude has a file you need, tell David and pick another task or wait. Entries marked "waiting for David" are on the branch they name, not on `main` yet.
6. Tell David in two or three plain sentences what changed since you last worked.

**First time only:** everything after `8b78d49` is new to you. Your older memory of `world.js`, `game.js` and the tree, grass and water code is out of date. Read the current code before changing it.

## 2. Do the work

1. `git switch -c gemini/<task>` from the updated `main`.
2. Claim your files: add a row to "Working on now" in `UPDATES.md` and push that to `main` (see "Updating UPDATES.md").
3. Keep the change to what David asked for. No drive-by rewrites or reformatting: they make merging hard.
4. If you change a script, stylesheet or binary asset, raise its `?v=` tag (`YYYYMMDD` plus a letter) where it's loaded, or players keep the old file.

## 3. Test

- Serve the repo on a temporary `127.0.0.1` port. Don't open `index.html` straight from disk.
- Never run browser automation against `Heli-Harvest.exe`.
- Start a normal shift plus every mode you could have affected, on Low **and** High, and read the browser console.
- Look at it. A scene can run without errors and still look wrong.
- For anything touching shifts or modes, also do this: finish a wildfire, click Start New Dawn Shift, and check that it keeps running.

## 4. Show David, then release

Show him what changed and wait for a clear yes to **this** change. Then:

1. Fetch again. If `main` moved, merge it into your branch and retest.
2. Clear your row in "Working on now" and mark your entry as live.
3. Merge into `main` and push `main`. That publishes the web page.
4. With `main` checked out, and the game closed, update the Windows app:
   `powershell.exe -ExecutionPolicy Bypass -File desktop\build-win.ps1 -FastSync`
   It copies whatever is in the folder, so running it from an old checkout puts the old game back.
5. Check that the live page serves your new `?v=` tag.
6. Tell David: what's live, what you tested, what you didn't.

`desktop\update-all.ps1` with a commit message pushes to the live page straight away, and it doesn't add `UPDATES.md`, so the update would be missed. Prefer the steps above.

## 5. Updating UPDATES.md (after every change)

1. Commit and push your work on its branch first.
2. `git switch main`, `git fetch <remote>`, `git merge --ff-only <remote>/main`.
3. Add your entry at the top of "Entries" from the template. Name the branch, and say whether it's live or waiting for David.
4. Commit **only** `UPDATES.md` and push `main`. If the push is rejected, the other AI got there first: fetch, keep both entries, and push again. Never force it.
5. Switch back to your branch. Leave `UPDATES.md` alone there, so branches never conflict over it.

If you stop halfway, do the same and write what's done and what's left.

## What to know about the current code

No build step. Plain JavaScript, three.js r147 and PeerJS.

- **`js/look.js` (`window.HHLook`)** is new. It loads before `world.js` and only draws. It never moves a tree, a collider or the ground.
- **One grass colour:** `GLSL_GRASS` colours both the ground and the blades. That match is what hides the edge of the grass. Change it there, never in only one place.
- **One wind:** `GLSL_WIND` drives grass, trees and the light bands on the ground. Reuse it for new plants.
- **Bare earth:** use `hhSoil` from `GLSL_SOIL` for dirt and gravel.
- **Water:** `createStylizedWaterMaterial` in `world.js`. The `aDepth` attribute sets colour and foam; zero is the shoreline.
- **Ground height is gameplay.** Physics, colliders and tree placement depend on `getTerrainHeight` and the terrain mesh.
- **Scenery is fused.** `HHLook.batchStatic` merges static building parts. A part that must move or hide on its own needs a reference held by the world object, or it gets merged and stops moving.
- **Map rebuilds must free memory.** New instanced meshes or textures made per map have to be disposed; see `_disposeMapExtras`.
- **Seeded random numbers run in order.** Give a new feature its own generator, or everything placed after it moves.
- **Time steps can't be negative.** Keep the clamp in `game.js`, and don't wrap angles with a `while` loop.
- **Multiplayer IDs** (`heliharvest-mp-`, `heliharvest-public-hub-v1`) stay as they are, or web and Windows players can't meet.
- **Off switches for finding a problem:** set `window.ENV` before the scripts load, with `hhLook: false`, `hhBatch: false` or `bladeGrass: false`.
