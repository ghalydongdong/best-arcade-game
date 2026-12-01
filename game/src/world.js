// NEONFALL's world: state and the fixed-step simulation. No DOM, no rendering — the same
// step function drives a live game (fed by input intents) and the screenshot scenes (fed
// by an autopilot), so a screenshot is always a frame the real rules can produce.

import { ENEMY, FIELD, PLAYER, POWERUP, spawnInterval, waveComposition, waveSpeed } from './config.js';
import { makeRng, range } from './random.js';

export const EVENT = {
  SHOOT: 'shoot',
  ENEMY_HIT: 'enemy_hit',
  ENEMY_DOWN: 'enemy_down',
  PLAYER_DOWN: 'player_down',
  POWERUP: 'powerup',
  WAVE_CLEAR: 'wave_clear',
  GAME_OVER: 'game_over',
};

export function createWorld(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({ x: rng() * FIELD.width, y: rng() * FIELD.height, z: 0.3 + rng() * 0.7, r: rng() * 1.6 + 0.4 });
  }
  return {
    rng,
    seed,
    time: 0,
    state: 'title', // title | play | waveclear | over
    score: 0,
    hiScore: 0,
    wave: 1,
    lives: PLAYER.startLives,
    banner: 0,
    overAt: 0,
    player: {
      x: FIELD.width / 2, y: PLAYER.startY, radius: PLAYER.radius,
      fireTimer: 0, invulnerable: 0, spread: 0, rapid: 0, alive: true, respawn: 0,
    },
    bullets: [],   // the player's shots, flying up
    bolts: [],     // enemy shots, flying down
    enemies: [],
    particles: [],
    powerups: [],
    spawnQueue: [],
    spawnTimer: 0,
    stars,
    events: [],
  };
}

/** Queue a whole wave: a shuffled composition, spawned a few at a time from the top. */
function queueWave(world) {
  const comp = waveComposition(world.wave);
  const kinds = [];
  for (const kind of Object.keys(comp)) for (let i = 0; i < comp[kind]; i += 1) kinds.push(kind);
  // Fisher–Yates with the world rng: the same seed always deals the same wave.
  for (let i = kinds.length - 1; i > 0; i -= 1) {
    const j = Math.floor(world.rng() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  world.spawnQueue = kinds;
  world.spawnTimer = 0.4;
}

export function startGame(world) {
  world.score = 0;
  world.wave = 1;
  world.lives = PLAYER.startLives;
  world.bullets.length = 0;
  world.bolts.length = 0;
  world.enemies.length = 0;
  world.particles.length = 0;
  world.powerups.length = 0;
  world.player.x = FIELD.width / 2;
  world.player.y = PLAYER.startY;
  world.player.alive = true;
  world.player.invulnerable = 1.2;
  world.player.spread = 0;
  world.player.rapid = 0;
  world.state = 'play';
  queueWave(world);
}

function spawnEnemy(world, kind) {
  const base = ENEMY[kind];
  const x = range(world.rng, 50, FIELD.width - 50);
  world.enemies.push({
    kind,
    x, y: -30,
    baseX: x,
    phase: world.rng() * Math.PI * 2,
    hp: base.hp,
    maxHp: base.hp,
    radius: base.radius,
    speed: base.speed * waveSpeed(world.wave) * range(world.rng, 0.9, 1.1),
    fireTimer: range(world.rng, 1.4, 3.2),
    flash: 0,
  });
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = (0.25 + world.rng() * 0.75) * speed;
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0, ttl: 0.35 + world.rng() * 0.45,
      size: 1.5 + world.rng() * 2.6,
      color,
    });
  }
}

function hurtPlayer(world) {
  const p = world.player;
  world.events.push(EVENT.PLAYER_DOWN);
  burst(world, p.x, p.y, '#7df9ff', 34, 260);
  world.lives -= 1;
  p.spread = 0;
  p.rapid = 0;
  if (world.lives < 0) {
    p.alive = false;
    world.state = 'over';
    world.overAt = world.time;
    world.hiScore = Math.max(world.hiScore, world.score);
    world.events.push(EVENT.GAME_OVER);
  } else {
    p.alive = false;
    p.respawn = 1.1;
    p.invulnerable = PLAYER.invulnerableSeconds + 1.1;
  }
}

function dropPowerup(world, x, y) {
  if (world.rng() > POWERUP.dropChance) return;
  const roll = world.rng();
  const kind = roll < POWERUP.lifeChance ? 'life' : roll < 0.55 ? 'spread' : 'rapid';
  world.powerups.push({ x, y, kind, radius: POWERUP.radius, phase: world.rng() * 6 });
}

/**
 * Advance the world by `dt` under `intent` ({axisX, axisY, pointer, keyboardUsed, fire}).
 * Sound-worthy moments are pushed to world.events for the caller to drain.
 */
export function stepWorld(world, dt, intent) {
  world.time += dt;
  world.events.length = 0;
  const p = world.player;

  // Starfield always drifts, whatever the screen.
  for (const s of world.stars) {
    s.y += s.z * 26 * dt;
    if (s.y > FIELD.height + 2) { s.y = -2; s.x = world.rng() * FIELD.width; }
  }
  // Particles always settle.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96; pt.vy *= 0.96;
    if (pt.life >= pt.ttl) world.particles.splice(i, 1);
  }
  if (world.state !== 'play' && world.state !== 'waveclear') return;

  if (world.banner > 0) world.banner -= dt;

  // --- player ---
  if (!p.alive && world.state === 'play') {
    p.respawn -= dt;
    if (p.respawn <= 0 && world.lives >= 0) {
      p.alive = true;
      p.x = FIELD.width / 2;
      p.y = PLAYER.startY;
    }
  }
  if (p.invulnerable > 0) p.invulnerable -= dt;
  if (p.spread > 0) p.spread -= dt;
  if (p.rapid > 0) p.rapid -= dt;
  if (p.alive) {
    if (intent.keyboardUsed || !intent.pointer) {
      p.x += intent.axisX * PLAYER.speed * dt;
      p.y += intent.axisY * PLAYER.speed * dt;
    } else if (intent.pointer) {
      const dx = intent.pointer.x - p.x;
      const dy = intent.pointer.y - p.y;
      const maxStep = PLAYER.speed * 2.4 * dt;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        const m = Math.min(d, maxStep);
        p.x += (dx / d) * m;
        p.y += (dy / d) * m;
      }
    }
    p.x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x));
    p.y = Math.min(FIELD.height - p.radius - 6, Math.max(FIELD.height * 0.35, p.y));

    p.fireTimer -= dt;
    if (intent.fire && p.fireTimer <= 0) {
      p.fireTimer = p.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      const mk = (x, vx) => world.bullets.push({ x, y: p.y - 16, vx, vy: -PLAYER.bulletSpeed, radius: 3 });
      mk(p.x, 0);
      if (p.spread > 0) { mk(p.x - 10, -70); mk(p.x + 10, 70); }
      world.events.push(EVENT.SHOOT);
    }
  }

  // --- spawning: one at a time early on, small bursts as the waves climb ---
  if (world.spawnQueue.length > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = spawnInterval(world.wave);
      let burst = 1;
      if (world.wave >= 2 && world.rng() < 0.45) burst += 1;
      if (world.wave >= 4 && world.rng() < 0.3) burst += 1;
      while (burst > 0 && world.spawnQueue.length > 0) {
        spawnEnemy(world, world.spawnQueue.shift());
        burst -= 1;
      }
    }
  } else if (world.enemies.length === 0 && world.state === 'play') {
    world.state = 'waveclear';
    world.banner = 2.0;
    world.events.push(EVENT.WAVE_CLEAR);
  }
  if (world.state === 'waveclear' && world.banner <= 0) {
    world.wave += 1;
    world.state = 'play';
    queueWave(world);
  }

  // --- enemies ---
  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    e.y += e.speed * dt;
    if (e.kind === 'weaver') e.x = e.baseX + Math.sin(world.time * 2.1 + e.phase) * 64;
    if (e.kind === 'drone') e.x = e.baseX + Math.sin(world.time * 1.3 + e.phase) * 18;
    if (e.flash > 0) e.flash -= dt;
    if (e.kind === 'bruiser') {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0 && e.y < FIELD.height * 0.6 && p.alive) {
        e.fireTimer = Math.max(1.1, 2.6 - world.wave * 0.15);
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const v = 215 + world.wave * 6;
        world.bolts.push({ x: e.x, y: e.y + 18, vx: (dx / d) * v, vy: (dy / d) * v, radius: 4 });
      }
    }
    if (e.y > FIELD.height + 40) { world.enemies.splice(i, 1); continue; }
    if (p.alive && p.invulnerable <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
      world.enemies.splice(i, 1);
      burst(world, e.x, e.y, ENEMY[e.kind].color, 18, 200);
      hurtPlayer(world);
      continue;
    }
  }

  // --- player bullets ---
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -12 || b.x < -12 || b.x > FIELD.width + 12) { world.bullets.splice(i, 1); continue; }
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.radius + b.radius + 2) {
        world.bullets.splice(i, 1);
        e.hp -= 1;
        e.flash = 0.08;
        if (e.hp <= 0) {
          world.enemies.splice(j, 1);
          world.score += ENEMY[e.kind].score;
          burst(world, e.x, e.y, ENEMY[e.kind].color, e.kind === 'bruiser' ? 30 : 16, e.kind === 'bruiser' ? 240 : 180);
          world.events.push(EVENT.ENEMY_DOWN);
          dropPowerup(world, e.x, e.y);
        } else {
          world.events.push(EVENT.ENEMY_HIT);
        }
        break;
      }
    }
  }

  // --- enemy bolts ---
  for (let i = world.bolts.length - 1; i >= 0; i -= 1) {
    const b = world.bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > FIELD.height + 12 || b.y < -12 || b.x < -12 || b.x > FIELD.width + 12) { world.bolts.splice(i, 1); continue; }
    if (p.alive && p.invulnerable <= 0 && Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius - 3) {
      world.bolts.splice(i, 1);
      hurtPlayer(world);
    }
  }

  // --- powerups ---
  for (let i = world.powerups.length - 1; i >= 0; i -= 1) {
    const u = world.powerups[i];
    u.y += POWERUP.fallSpeed * dt;
    if (u.y > FIELD.height + 16) { world.powerups.splice(i, 1); continue; }
    if (p.alive && Math.hypot(u.x - p.x, u.y - p.y) < u.radius + p.radius + 4) {
      world.powerups.splice(i, 1);
      if (u.kind === 'spread') p.spread = POWERUP.spreadSeconds;
      else if (u.kind === 'rapid') p.rapid = POWERUP.rapidSeconds;
      else if (u.kind === 'life') world.lives = Math.min(5, world.lives + 1);
      world.score += 25;
      world.events.push(EVENT.POWERUP);
    }
  }
}
