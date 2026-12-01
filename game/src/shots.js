// The screenshot scenes behind ?shot=title|play|intense|end&seed=N. Each scene runs the
// real rules forward from a fresh world, steered by an autopilot, so the frame is one a
// real game can reach — and the same seed always deals the same frame.

import { FIELD, PLAYER, STEP } from './config.js';
import { createWorld, startGame, stepWorld } from './world.js';

const IDLE = { axisX: 0, axisY: 0, pointer: null, keyboardUsed: true, fire: false };

/** A decent pilot: chase the lowest enemy, sidestep incoming bolts, keep firing. */
function pilotIntent(world) {
  const p = world.player;
  let target = null;
  for (const e of world.enemies) if (target === null || e.y > target.y) target = e;
  let axisX = 0;
  if (target) {
    if (target.x > p.x + 10) axisX = 1;
    else if (target.x < p.x - 10) axisX = -1;
  } else if (p.x < FIELD.width / 2 - 12) axisX = 1;
  else if (p.x > FIELD.width / 2 + 12) axisX = -1;
  // sidestep a bolt that is about to arrive on the ship's column
  for (const b of world.bolts) {
    const dy = p.y - b.y;
    if (dy > 0 && dy < 110 && Math.abs(b.x - p.x) < 30) {
      axisX = b.x <= p.x ? 1 : -1;
      if (p.x < 40) axisX = 1;
      if (p.x > FIELD.width - 40) axisX = -1;
    }
  }
  // never hug a descending enemy's column at close range
  for (const e of world.enemies) {
    if (Math.abs(e.x - p.x) < 34 && p.y - e.y < 90 && p.y - e.y > 0) axisX = e.x <= p.x ? 1 : -1;
  }
  return { axisX, axisY: 0, pointer: null, keyboardUsed: true, fire: true };
}

/** A hopeless pilot for the game-over scene: drifts to a corner and barely shoots. */
function doomedIntent(world) {
  const p = world.player;
  return {
    axisX: p.x > 120 ? -1 : 0,
    axisY: 0,
    pointer: null,
    keyboardUsed: true,
    fire: Math.floor(world.time * 2) % 3 === 0,
  };
}

function simulate(world, seconds, intentFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP, intentFn(world));
}

function density(world) {
  // Enemies on screen are what reads as "intense" — the lower ones count for more,
  // because a crowd near the ship reads as action and a crowd at the spawn line does not.
  let d = world.bolts.length * 2 + world.bullets.length * 0.5 + world.particles.length * 0.2;
  for (const e of world.enemies) d += 3 + (e.y / FIELD.height) * 3;
  return d;
}

/** Run `seconds` of skilled play and return the time of the best moment in the window. */
function bestMoment(world, seconds, from, minEnemies) {
  let bestT = from + 2;
  let bestD = -1;
  const total = Math.round(seconds / STEP);
  for (let i = 0; i < total; i += 1) {
    stepWorld(world, STEP, pilotIntent(world));
    const t = world.time;
    if (t > from && world.state === 'play' && world.enemies.length >= minEnemies) {
      const d = density(world);
      if (d > bestD) { bestD = d; bestT = t; }
    }
    if (world.state === 'over') break;
  }
  return bestT;
}

/**
 * Freeze `world` into the named scene. Returns the scene actually shown.
 * - title:   the title screen, starfield drifted a little
 * - play:    wave 1 well under way, the pilot fighting cleanly
 * - intense: the densest moment of a long skilled run (wave 3+ when the seed allows)
 * - end:     a doomed run played out to its game over
 */
export function setupShotScene(world, name) {
  if (name === 'play') {
    // Two passes over a fresh world with the same seed deal the same run, so the
    // moment found in pass one is exactly the frame pass two stops on.
    const probe = createWorld(world.seed);
    startGame(probe);
    const t = bestMoment(probe, 13, 4, 3);
    const fresh = createWorld(world.seed);
    startGame(fresh);
    simulate(fresh, t, pilotIntent);
    if (fresh.state !== 'play') simulate(fresh, 0, pilotIntent);
    Object.assign(world, fresh);
    return 'play';
  }
  if (name === 'intense') {
    // The densest crowded moment of a long skilled run (wave 3+ when the seed allows).
    let probe = createWorld(world.seed);
    startGame(probe);
    let t = bestMoment(probe, 70, 18, 5);
    if (t <= 20) { // no truly crowded moment: settle for four enemies, later in the run
      probe = createWorld(world.seed);
      startGame(probe);
      t = bestMoment(probe, 70, 18, 4);
    }
    const fresh = createWorld(world.seed);
    startGame(fresh);
    simulate(fresh, t, pilotIntent);
    Object.assign(world, fresh);
    return 'intense';
  }
  if (name === 'end') {
    startGame(world);
    let guard = 0;
    while (world.state !== 'over' && guard < 60 * 300) {
      stepWorld(world, STEP, doomedIntent(world));
      guard += 1;
    }
    simulate(world, 0.8, () => IDLE);
    return 'end';
  }
  // title (and anything unknown)
  world.state = 'title';
  simulate(world, 2.5, () => IDLE);
  return 'title';
}

export { PLAYER };
