# Heli-Harvest: rules for every AI working on this game

Two AIs work on this repo: **Claude** and **Gemini (Antigravity)**. David owns the game and makes the final call.
Neither AI can see the other's chats. This repo is the only thing we share, so if it isn't pushed and logged, the other one doesn't know about it.

## The update rule (David's own rule, no exceptions)

- **Before you change anything:** fetch, then read `UPDATES.md` on `main` to see whether the other AI changed something. Do this before every new change, not only at the start of a chat.
- **After every change:** add an entry to `UPDATES.md` and push it to `main` right away, even if the change itself is still on a branch waiting for David.
- `UPDATES.md` is the only file that may go to `main` without David's yes, in a commit that touches nothing else.

Full workflow: `.agents/skills/heli-harvest-teamwork/SKILL.md`.

## David's hard rules

1. **Never replace or change the helicopter models.** He chose all of them. Liveries may be reworked, but show him first.
2. **Stay cel-shaded.** More detail is fine. A different style is not.
3. **No visible circle or patch of grass** spawning around the helicopter. Trees and grass move in the wind.
4. **Gameplay, modes, prices, pay and multiplayer stay the same** unless David asks for that change.
5. **Never overwrite David's voice recordings** in `assets/radio/`: `01_`-`12_`, `14_`-`16_`, `19_`-`35_` (`.m4a`).
6. **Show David before it goes live.** Nothing reaches `main` until he says yes to that change. Older approvals don't carry over.
7. **Every release updates two places:** the web page (GitHub Pages) and his Windows app.
8. **Never touch** `C:\Users\David\.gemini\antigravity\scratch\heli-christmas-harvest`. It is his original backup.
9. Steam work is on hold until he says otherwise.
10. Credit any outside asset in `docs/CREDITS.md` and in `#credits-modal` in `index.html`.

## Talking to David

Plain words, short. When he has to do several steps, give one, wait until he says it's done, then give the next.
Say plainly what you tested and what you didn't.

## Sharing the code

- `main` is the live game. Pushing to it publishes it to players.
- Work on a branch: `gemini/<task>` or `claude/<task>`. Never push to the other AI's branch.
- `js/game.js` and `js/world.js` are very large. Only one AI edits each at a time. Claim files under "Working on now" in `UPDATES.md`.
- Never force-push, rewrite history, or throw away changes you didn't make. If you find some, stop and ask David.
- This repo is public. No passwords, keys or private information in code, commits or the log.
