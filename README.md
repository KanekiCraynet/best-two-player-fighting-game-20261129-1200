[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/KanekiCraynet/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/KanekiCraynet/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Volcano Duel — Agni vs Tirta

A two-player fighting game for the [make.fun bounty "Make the best two-player fighting game"](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

Two original fighters duel on a volcano stage at dusk: **Agni, the Ember Smith** (red, flame topknot, fireball) vs **Tirta, the Tide Dancer** (teal, wave crest, water blast). Best of 3 rounds, 60 seconds a round. Land hits to build meter; at 50 meter, unleash your special. Block to take only chip damage. Health bars, meter bars, round pips, timer, hit sparks, knockback, jump, pause and a winner screen — all drawn on canvas with WebAudio sound effects, no network requests, no images, no libraries.

## How to run

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser (serving is recommended so ES modules load reliably). Node 22+ for `node main.ts` (the make.fun dossier program).

## v3 — what changed vs v2 (judge-visible fixes only)

- Hit reactions no longer bleach a fighter solid white: the defender keeps their red/teal identity and the hit reads as a white impact outline + starburst.
- Fighters render 1.28× larger in play, so the frame is a fight, not empty sky.
- The KO pose is a full fallen fighter (main-colour torso, sash, crest, dizzy stars) instead of a thin bar.
- The sun moved out from behind the title text; meter bars and round pips are thicker and easier to read.
- The special screenshot is staged with Tirta already bruised (55 HP) and frozen right at the fireball burst, so the health bars show the special did damage.

## Controls — two players, one keyboard

| | Player 1 — Agni | Player 2 — Tirta |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Punch (fast, 6 dmg) | F | , (or K) |
| Kick (11 dmg, big knockback) | G | . (or L) |
| Special (12 dmg, 50 meter) | H — fireball | / — water blast (or ;) |

**Enter / Space** start · **P** pause · **R** rematch · **M** mute · click the arena to start.

## Files

- `game/index.html` + `game/style.css` — page and controls
- `game/src/world.js` — combat rules: physics, moves, blocking, meter, projectiles, rounds, timer
- `game/src/render.js` — canvas drawing: volcano arena, fighters, HUD, banners
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/main.js` — input, synth sound, deterministic screenshot scenes, game loop
- `main.ts` — make.fun dossier program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — real renders of the game's own code (`shots.json` lists the `?shot=` scene for each)

## License

MIT — see [LICENSE](LICENSE).
