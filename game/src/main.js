// NEONFALL's boot and game loop: wires input and audio to the world, steps the simulation
// at a fixed 60 Hz, and renders every animation frame. With ?shot=<scene>&seed=<n> in the
// URL it instead freezes one deterministic scene (the screenshots), stepping nothing.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { setupShotScene } from './shots.js';
import { EVENT, createWorld, startGame, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : (Date.now() % 100000) + 1;

const world = createWorld(seed);
const audio = createAudio();

if (shot) {
  setupShotScene(world, shot);
  render(ctx, world);
} else {
  const input = createInput(canvas);
  let paused = false;
  let last = performance.now();
  let acc = 0;

  function drainEvents() {
    for (const ev of world.events) {
      if (ev === EVENT.SHOOT) audio.shoot();
      else if (ev === EVENT.ENEMY_HIT) audio.enemyHit();
      else if (ev === EVENT.ENEMY_DOWN) audio.explosion(false);
      else if (ev === EVENT.PLAYER_DOWN) audio.playerDown();
      else if (ev === EVENT.POWERUP) audio.powerup();
      else if (ev === EVENT.WAVE_CLEAR) audio.waveClear();
      else if (ev === EVENT.GAME_OVER) audio.gameOver();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    const intent = input.intent();
    if (intent.start) audio.unlock();
    if (intent.mute) audio.toggleMute();
    if (intent.pause && world.state === 'play') paused = !paused;

    if ((world.state === 'title' || world.state === 'over') && intent.start) {
      startGame(world);
      paused = false;
    }
    if (!paused) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        stepWorld(world, STEP, intent);
        drainEvents();
      }
    }
    render(ctx, world);
    if (paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(4,4,16,.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d7e3ff';
      ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
      ctx.restore();
    }
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
