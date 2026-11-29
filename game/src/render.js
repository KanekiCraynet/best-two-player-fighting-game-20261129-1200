// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 stage is scaled to fit the window and centred. Fighters are
// original characters — Agni the ember smith (red, flame topknot) and Tirta
// the tide dancer (teal, wave crest) — drawn from flat canvas shapes, no
// images and no copied sprites.
import { FIELD, FONT, MAX_HP, MAX_METER, PALETTE, SPECIAL_COST } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const NAMES = ['AGNI', 'TIRTA'];
const SUBS = ['the Ember Smith', 'the Tide Dancer'];
const COLORS = [
  { main: PALETTE.p1, dark: PALETTE.p1Dark, skin: PALETTE.p1Skin },
  { main: PALETTE.p2, dark: PALETTE.p2Dark, skin: PALETTE.p2Skin },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w; canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align, bold) {
    ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }
  function bar(x, y, w, h, frac, fill, bg) {
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  function drawArena(elapsed) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop); sky.addColorStop(0.55, PALETTE.skyMid); sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(640, 210, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    ctx.beginPath(); ctx.arc(640, 210, 84, 0, Math.PI * 2); ctx.fill();
    // Twin volcanoes.
    for (const [vx, vw, vh, col] of [[210, 420, 300, PALETTE.volcanoFar], [1060, 460, 330, PALETTE.volcanoNear]]) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(vx - vw / 2, FIELD.groundY); ctx.lineTo(vx - 34, FIELD.groundY - vh); ctx.lineTo(vx + 34, FIELD.groundY - vh); ctx.lineTo(vx + vw / 2, FIELD.groundY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.lava;
      ctx.beginPath(); ctx.moveTo(vx - 34, FIELD.groundY - vh); ctx.lineTo(vx + 34, FIELD.groundY - vh); ctx.lineTo(vx + 16, FIELD.groundY - vh + 26); ctx.lineTo(vx - 16, FIELD.groundY - vh + 26); ctx.closePath(); ctx.fill();
    }
    // Lava river strip with a slow pulse.
    const pulse = 0.75 + 0.25 * Math.sin(elapsed * 2);
    ctx.fillStyle = PALETTE.lava;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.fillRect(0, FIELD.groundY - 14, FIELD.width, 14);
    ctx.globalAlpha = 1;
    // Stone platform.
    ctx.fillStyle = PALETTE.groundTop; ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.fillStyle = PALETTE.ground; ctx.fillRect(0, FIELD.groundY + 10, FIELD.width, FIELD.height - FIELD.groundY - 10);
    ctx.fillStyle = PALETTE.platform;
    for (let i = 0; i < 9; i += 1) ctx.fillRect(60 + i * 140, FIELD.groundY + 34, 70, 5);
  }

  function drawFighter(f, elapsed) {
    const c = COLORS[f.index];
    const flash = f.state === 'hit' && Math.floor(elapsed * 20) % 2 === 0;
    ctx.save();
    ctx.translate(f.x, FIELD.groundY);
    if (f.state === 'ko') {
      // Lying flat, head toward the opponent.
      ctx.scale(f.facing, 1);
      ctx.fillStyle = c.dark; ctx.fillRect(-14, -34, 132, 30);
      ctx.fillStyle = c.skin; ctx.beginPath(); ctx.arc(132, -18, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.main; ctx.fillRect(96, -40, 26, 22);
      ctx.restore();
      return;
    }
    ctx.scale(f.facing, 1);
    const bob = f.state === 'idle' ? Math.sin(elapsed * 3 + f.index * 2) * 2 : 0;
    const walkSwing = f.state === 'walk' ? Math.sin(elapsed * 12) * 10 : 0;
    const crouch = f.state === 'block' ? 14 : 0;
    const top = -f.height + crouch + bob;
    ctx.fillStyle = flash ? '#ffffff' : c.dark;
    // Legs.
    ctx.fillRect(-20 + walkSwing, -52, 16, 52);
    ctx.fillRect(4 - walkSwing, -52, 16, 52);
    // Torso with sash.
    ctx.fillStyle = flash ? '#ffffff' : c.main;
    ctx.fillRect(-24, top + 52, 48, 62);
    ctx.fillStyle = PALETTE.meter;
    ctx.fillRect(-24, top + 96, 48, 10);
    // Head.
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    ctx.beginPath(); ctx.arc(0, top + 28, 21, 0, Math.PI * 2); ctx.fill();
    // Hair: Agni's flame topknot, Tirta's wave crest.
    ctx.fillStyle = c.main;
    if (f.index === 0) {
      ctx.beginPath(); ctx.moveTo(-16, top + 18); ctx.lineTo(0, top - 22); ctx.lineTo(8, top + 2); ctx.lineTo(18, top - 12); ctx.lineTo(16, top + 18); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-20, top + 16); ctx.quadraticCurveTo(0, top - 18, 20, top + 16); ctx.quadraticCurveTo(0, top - 2, -20, top + 16); ctx.fill();
    }
    // Eyes (front side).
    ctx.fillStyle = '#1a1a2e'; ctx.fillRect(8, top + 24, 5, 6);
    // Arms by pose.
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    const attacking = f.state === 'attack' && f.attackKind;
    if (attacking && f.attackKind === 'punch') {
      ctx.fillRect(18, top + 62, 62, 14); // extended fist
      ctx.fillStyle = c.main; ctx.beginPath(); ctx.arc(84, top + 69, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.skin; ctx.fillRect(-28, top + 66, 16, 12);
    } else if (attacking && f.attackKind === 'kick') {
      ctx.fillStyle = c.dark; ctx.fillRect(16, top + 108, 78, 15); // extended leg
      ctx.fillStyle = c.skin; ctx.fillRect(-28, top + 62, 16, 12);
      ctx.fillRect(20, top + 62, 16, 12);
    } else if (attacking && f.attackKind === 'special') {
      const glow = 10 + Math.sin(elapsed * 18) * 4;
      ctx.fillStyle = f.index === 0 ? '#ff7a2f' : '#39c6ff';
      ctx.beginPath(); ctx.arc(46, top + 72, glow + 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.skin; ctx.fillRect(16, top + 64, 30, 13); ctx.fillRect(-28, top + 64, 16, 12);
    } else if (f.state === 'block') {
      ctx.fillRect(-6, top + 62, 34, 13);
      ctx.fillRect(-6, top + 80, 34, 13);
    } else {
      ctx.fillRect(18, top + 62, 16, 40);
      ctx.fillRect(-30, top + 62, 16, 40);
    }
    ctx.restore();
  }

  function drawProjectile(p) {
    const owner = p.owner;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = owner === 0 ? '#ff7a2f' : '#39c6ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = owner === 0 ? '#ffd166' : '#bfefff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state) {
    const [a, b] = state.fighters;
    // Health bars.
    bar(40, 26, 480, 26, a.hp / MAX_HP, a.hp > 30 ? PALETTE.hpFull : PALETTE.hpLow, '#1c1426');
    bar(760, 26, 480, 26, b.hp / MAX_HP, b.hp > 30 ? PALETTE.hpFull : PALETTE.hpLow, '#1c1426');
    ctx.strokeStyle = PALETTE.text; ctx.lineWidth = 2;
    ctx.strokeRect(40, 26, 480, 26); ctx.strokeRect(760, 26, 480, 26);
    text(NAMES[0], 40, 78, 22, PALETTE.text, 'left', true);
    text(NAMES[1], 1240, 78, 22, PALETTE.text, 'right', true);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.wins ? PALETTE.meter : '#4a3a5a';
      ctx.beginPath(); ctx.arc(58 + i * 26, 96, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < b.wins ? PALETTE.meter : '#4a3a5a';
      ctx.beginPath(); ctx.arc(1222 - i * 26, 96, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    ctx.fillStyle = '#1c1426'; ctx.fillRect(590, 18, 100, 62);
    ctx.strokeStyle = PALETTE.text; ctx.strokeRect(590, 18, 100, 62);
    text(String(Math.ceil(state.timer)), 640, 66, 38, PALETTE.text, 'center', true);
    text(`ROUND ${state.round}`, 640, 104, 18, PALETTE.muted, 'center', true);
    // Meters.
    bar(40, 108, 300, 12, a.meter / MAX_METER, a.meter >= SPECIAL_COST ? PALETTE.meterFull : PALETTE.meter, '#1c1426');
    bar(940, 108, 300, 12, b.meter / MAX_METER, b.meter >= SPECIAL_COST ? PALETTE.meterFull : PALETTE.meter, '#1c1426');
    if (a.meter >= SPECIAL_COST) text('SPECIAL READY — H', 40, 142, 15, PALETTE.meterFull, 'left', true);
    if (b.meter >= SPECIAL_COST) text('SPECIAL READY — /', 1240, 142, 15, PALETTE.meterFull, 'right', true);
  }

  function banner(main, sub) {
    ctx.fillStyle = 'rgba(20,10,30,0.55)';
    ctx.fillRect(0, 250, FIELD.width, 170);
    text(main, 640, 340, 72, PALETTE.text, 'center', true);
    if (sub) text(sub, 640, 392, 26, PALETTE.muted, 'center');
  }

  function draw(state, screen, elapsed) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1a0f2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawArena(elapsed);
    for (const f of state.fighters) drawFighter(f, elapsed);
    for (const p of state.projectiles) if (p.active) drawProjectile(p);
    drawParticles(state.particles);
    if (screen !== SCREEN_TITLE) drawHud(state);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(20,10,30,0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('VOLCANO DUEL', 640, 170, 84, PALETTE.text, 'center', true);
      text('Agni, the Ember Smith  vs  Tirta, the Tide Dancer', 640, 222, 26, PALETTE.sun, 'center');
      text('Two fighters. One volcano. Best of 3 rounds, 60 seconds each.', 640, 262, 22, PALETTE.muted, 'center');
      text('P1 — A / D move · W jump · S block · F punch · G kick · H fireball', 640, 330, 22, PALETTE.text, 'center');
      text('P2 — ← / → move · ↑ jump · ↓ block · , punch · . kick · / water blast', 640, 366, 22, PALETTE.text, 'center');
      text('Press ENTER or SPACE to fight — P pauses, R rematches, M mutes', 640, 430, 22, PALETTE.muted, 'center');
      text('Build meter by landing hits. At 50 meter, unleash your special.', 640, 470, 20, PALETTE.muted, 'center');
    } else if (state.phase === 'intro' && screen === SCREEN_PLAY) {
      banner(`ROUND ${state.round}`, state.round === 1 ? 'First to 2 rounds takes the volcano' : 'Fight!');
    } else if (state.phase === 'roundEnd' && screen === SCREEN_PLAY) {
      const w = state.roundWinner;
      banner(w >= 0 ? 'K.O.!' : 'TIME UP — DRAW', w >= 0 ? `${NAMES[w]} takes the round` : 'No one takes the round');
    } else if (screen === SCREEN_OVER) {
      const w = state.matchWinner;
      banner(w >= 0 ? `${NAMES[w]} WINS!` : 'DRAW', w >= 0 ? `${SUBS[w]} — champion of the volcano` : 'Neither fighter yields');
      text('Press R or ENTER for a rematch', 640, 452, 24, PALETTE.muted, 'center');
    } else if (screen === SCREEN_PAUSED) {
      banner('PAUSED', 'Press P to resume');
    }
  }

  return { draw, resize };
}
