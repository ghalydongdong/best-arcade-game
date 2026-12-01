// NEONFALL's renderer: everything is drawn on one canvas with plain shapes and glow
// (shadowBlur), no images and no fonts to load. Screens: title, play, game over.

import { ENEMY, FIELD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function text(ctx, str, x, y, { size = 20, color = '#d7e3ff', align = 'center', weight = 'bold', glow = null } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function shipPath(ctx, x, y, scale = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y - 16 * scale);
  ctx.lineTo(x + 12 * scale, y + 10 * scale);
  ctx.lineTo(x + 5 * scale, y + 6 * scale);
  ctx.lineTo(x - 5 * scale, y + 6 * scale);
  ctx.lineTo(x - 12 * scale, y + 10 * scale);
  ctx.closePath();
}

function drawShip(ctx, x, y, { blink = false, scale = 1, flame = 0.5 } = {}) {
  if (blink) return;
  ctx.save();
  ctx.shadowColor = '#40e0ff';
  ctx.shadowBlur = 18;
  shipPath(ctx, x, y, scale);
  ctx.fillStyle = '#123a5e';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#7df9ff';
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y - 2 * scale, 3.4 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#e8feff';
  ctx.fill();
  // engine flame
  ctx.beginPath();
  ctx.moveTo(x - 4 * scale, y + 11 * scale);
  ctx.lineTo(x, y + (15 + flame * 5) * scale);
  ctx.lineTo(x + 4 * scale, y + 11 * scale);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,150,60,.85)';
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e) {
  const c = ENEMY[e.kind].color;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = c;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2;
  ctx.strokeStyle = e.flash > 0 ? '#ffffff' : c;
  ctx.fillStyle = 'rgba(10,10,30,.9)';
  if (e.kind === 'drone') {
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(13, 0); ctx.lineTo(0, -14); ctx.lineTo(-13, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
  } else if (e.kind === 'weaver') {
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(11, 6); ctx.lineTo(0, 12); ctx.lineTo(-11, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(0, -4); ctx.lineTo(11, 6); ctx.stroke();
  } else {
    // bruiser: a heavy hexagonal gunship
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = Math.cos(a) * 24;
      const py = Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
    // hull bar while damaged
    if (e.hp < e.maxHp) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.fillRect(-22, -32, 44, 4);
      ctx.fillStyle = c;
      ctx.fillRect(-22, -32, 44 * (e.hp / e.maxHp), 4);
    }
  }
  ctx.restore();
}

function drawPowerup(ctx, u, time) {
  const styles = {
    spread: { color: '#b26bff', label: 'S' },
    rapid: { color: '#ffe74a', label: 'R' },
    life: { color: '#5dff8f', label: '+' },
  };
  const s = styles[u.kind];
  const bob = Math.sin(time * 4 + u.phase) * 2;
  ctx.save();
  ctx.translate(u.x, u.y + bob);
  ctx.shadowColor = s.color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,8,24,.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = s.color;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = s.color;
  ctx.fillText(s.label, 0, 1);
  ctx.restore();
}

function drawHud(ctx, world) {
  // score, top centre
  text(ctx, `SCORE ${world.score}`, FIELD.width / 2, 24, { size: 22, color: '#ffffff', glow: '#40e0ff' });
  text(ctx, `HI ${Math.max(world.hiScore, world.score)}`, FIELD.width / 2, 48, { size: 12, color: '#8fa3d9' });
  // lives, top-left corner, as little ships
  text(ctx, 'LIVES', 20, 18, { size: 11, color: '#8fa3d9', align: 'left' });
  for (let i = 0; i < Math.max(0, world.lives); i += 1) drawShip(ctx, 30 + i * 30, 44, { scale: 0.62 });
  // wave, top-right corner
  text(ctx, `WAVE ${world.wave}`, FIELD.width - 20, 24, { size: 20, color: '#ffb340', align: 'right', glow: '#ff8c1a' });
  // active power-up timers, bottom-left
  const p = world.player;
  let y = FIELD.height - 18;
  if (p.spread > 0) { text(ctx, `SPREAD ${p.spread.toFixed(0)}s`, 20, y, { size: 13, color: '#b26bff', align: 'left' }); y -= 18; }
  if (p.rapid > 0) { text(ctx, `RAPID ${p.rapid.toFixed(0)}s`, 20, y, { size: 13, color: '#ffe74a', align: 'left' }); }
}

function drawBackdrop(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, '#0a0a26');
  g.addColorStop(0.6, '#070818');
  g.addColorStop(1, '#0d0620');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const s of world.stars) {
    ctx.globalAlpha = 0.35 + s.z * 0.6;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // a faint horizon grid at the bottom, pure arcade
  ctx.save();
  ctx.strokeStyle = 'rgba(64,224,255,.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= FIELD.width; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, FIELD.height - 64); ctx.lineTo(x - 24, FIELD.height); ctx.stroke();
  }
  for (let i = 0; i < 3; i += 1) {
    const y = FIELD.height - 64 + i * 22;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
  }
  ctx.restore();
}

function drawPlay(ctx, world) {
  drawBackdrop(ctx, world);
  for (const u of world.powerups) drawPowerup(ctx, u, world.time);
  for (const e of world.enemies) drawEnemy(ctx, e);
  // player bullets
  ctx.save();
  ctx.shadowColor = '#ffe74a';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#fff7ae';
  for (const b of world.bullets) {
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 2.6, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // enemy bolts
  ctx.save();
  ctx.shadowColor = '#ff5252';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ff8a80';
  for (const b of world.bolts) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // particles
  for (const pt of world.particles) {
    const a = 1 - pt.life / pt.ttl;
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  const p = world.player;
  if (p.alive) {
    const blink = p.invulnerable > 0 && Math.floor(world.time * 14) % 2 === 0;
    drawShip(ctx, p.x, p.y, { blink, flame: 0.5 + 0.5 * Math.sin(world.time * 34) });
  }
  drawHud(ctx, world);
  if (world.state === 'waveclear') {
    text(ctx, `WAVE ${world.wave} CLEAR!`, FIELD.width / 2, FIELD.height / 2 - 16, { size: 40, color: '#5dff8f', glow: '#2bd95f' });
    text(ctx, 'get ready…', FIELD.width / 2, FIELD.height / 2 + 24, { size: 17, color: '#d7e3ff' });
  }
}

function drawTitle(ctx, world) {
  drawBackdrop(ctx, world);
  // a decorative patrol of enemies across the top
  const kinds = ['drone', 'weaver', 'bruiser', 'weaver', 'drone'];
  kinds.forEach((kind, i) => {
    const x = 190 + i * 145;
    const y = 108 + Math.sin(world.time * 1.6 + i * 1.3) * 8;
    drawEnemy(ctx, { kind, x, y, hp: 1, maxHp: 1, flash: 0 });
  });
  drawShip(ctx, FIELD.width / 2, 452, {});
  text(ctx, 'NEONFALL', FIELD.width / 2, 218, { size: 76, color: '#7df9ff', glow: '#40e0ff' });
  text(ctx, 'hold the line against the falling swarm', FIELD.width / 2, 268, { size: 18, color: '#ff9fd2', weight: 'normal' });
  text(ctx, 'DRONE 50 · WEAVER 100 · BRUISER 250', FIELD.width / 2, 316, { size: 14, color: '#8fa3d9' });
  text(ctx, 'grab  S  spread shot ·  R  rapid fire ·  +  extra life', FIELD.width / 2, 342, { size: 14, color: '#8fa3d9' });
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 396, { size: 20, color: '#ffffff', glow: '#ff3ea8' });
  }
  text(ctx, 'move WASD / arrows / mouse — fire Space / hold mouse', FIELD.width / 2, 508, { size: 13, color: '#66779f' });
}

function drawOver(ctx, world) {
  drawPlay(ctx, { ...world, state: 'play' });
  ctx.fillStyle = 'rgba(4,4,16,.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'GAME OVER', FIELD.width / 2, 196, { size: 62, color: '#ff5252', glow: '#ff1744' });
  text(ctx, `FINAL SCORE  ${world.score}`, FIELD.width / 2, 268, { size: 30, color: '#ffffff', glow: '#40e0ff' });
  text(ctx, `you reached wave ${world.wave} · best ${Math.max(world.hiScore, world.score)}`, FIELD.width / 2, 308, { size: 17, color: '#d7e3ff' });
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER TO FLY AGAIN', FIELD.width / 2, 372, { size: 19, color: '#7df9ff', glow: '#40e0ff' });
  }
}

export function render(ctx, world) {
  if (world.state === 'title') drawTitle(ctx, world);
  else if (world.state === 'over') drawOver(ctx, world);
  else drawPlay(ctx, world);
}
