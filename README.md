# NEONFALL — Hold the Line

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/ghalydongdong/best-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/ghalydongdong/best-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original neon arcade shooter for the make.fun **"Make the best arcade game"** bounty.
Pilot the last starfighter on the line and hold back a falling swarm — darting **drones**,
sine-weaving **weavers** and armoured **bruiser** gunships that shoot back — across
endless, ever-faster waves.

The game is plain static files — no build step, no libraries, no network requests.
It plays offline in a desktop browser from its own files, and every sound is
synthesised live with WebAudio.

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
# or simply open game/index.html in a desktop browser
```

## How to play

| Input | Action |
| --- | --- |
| **W A S D** / arrow keys / **mouse** | Move the starfighter |
| **Space** / hold **mouse button** | Fire |
| **Enter** / click | Launch · restart after game over |
| **P** | Pause |
| **M** | Mute |

## Rules of the sky

- **Score** sits at the top, **lives** are the little ships in the top-left corner,
  and the **wave** number burns top-right. Game over shows your final score.
- Drones are worth **50**, weavers **100**, bruisers **250** — bruisers take six hits
  and return fire with aimed bolts from wave 3 on.
- Downed enemies drop power-ups: **S** spread shot (12 s), **R** rapid fire (9 s),
  **+** an extra life. Every pickup is also worth 25 points.
- You fly with 3 lives. A hit costs a life and your power-ups; you respawn blinking
  and briefly untouchable. Waves grow denser, faster and more trigger-happy forever —
  how long can you hold the line?

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`, exactly as the make.fun game kit prescribes:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The screenshots are real renders of the game's own code, frozen from deterministic
scenes (`game/index.html?shot=title|play|intense|end&seed=7`) that run the real rules
forward under an autopilot.
