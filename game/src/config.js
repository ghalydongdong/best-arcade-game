// NEONFALL tuning: field, player, weapons and enemy kinds. Everything the world and the
// renderer agree on lives here so a shot scene and a live game can never drift apart.

export const FIELD = { width: 960, height: 540 };

export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  speed: 340,
  startY: 470,
  fireInterval: 0.15,
  rapidInterval: 0.085,
  bulletSpeed: 560,
  invulnerableSeconds: 2.2,
  startLives: 3,
};

export const ENEMY = {
  drone:  { radius: 14, hp: 1, score: 50,  speed: 62,  color: '#ff3ea8' },
  weaver: { radius: 15, hp: 2, score: 100, speed: 52,  color: '#40e0ff' },
  bruiser:{ radius: 24, hp: 6, score: 250, speed: 30,  color: '#ffb340' },
};

export const POWERUP = {
  radius: 11,
  fallSpeed: 85,
  spreadSeconds: 12,
  rapidSeconds: 9,
  dropChance: 0.13,
  lifeChance: 0.10,
};

/** Enemies in wave `wave` (1-based): more of everything, and bruisers join from wave 3. */
export function waveComposition(wave) {
  return {
    drone: 5 + wave * 2,
    weaver: 2 + wave,
    bruiser: wave >= 3 ? Math.floor((wave - 1) / 2) : 0,
  };
}

/** Speed multiplier for wave `wave`: a gentle ramp that never quite stops climbing. */
export function waveSpeed(wave) {
  return 1 + (wave - 1) * 0.09;
}

/** Seconds between spawns inside a wave; tightens as waves climb. */
export function spawnInterval(wave) {
  return Math.max(0.45, 1.05 - wave * 0.06);
}
