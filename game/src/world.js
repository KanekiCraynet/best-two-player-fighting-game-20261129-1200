// The fight itself: two fighters, their physics, moves, blocking, meter,
// projectiles, rounds (best of 3), a 60-second timer and particles. No drawing
// and no browser in here — step() advances one fixed step and reports what
// happened as bit flags, so the renderer and the screenshot stager can share
// exactly the same rules a human player plays by.
import { FIELD, FIGHTER, MAX_HP, MAX_METER, MOVES, PROJECTILE, ROUND_TIME, SPECIAL_COST, WINS_TO_TAKE_MATCH } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_SPECIAL = 32;

const INTRO_TIME = 1.4;
const ROUND_END_TIME = 2.4;

function makeFighter(index, x, facing) {
  return {
    index, x, y: FIELD.groundY - FIGHTER.height, vx: 0, vy: 0,
    width: FIGHTER.width, height: FIGHTER.height, facing,
    onGround: true, hp: MAX_HP, meter: 0, wins: 0,
    state: 'idle', attackKind: null, attackT: 0, hasHit: false, stun: 0,
  };
}

export function createWorld(random) {
  const fighters = [makeFighter(0, 380, 1), makeFighter(1, 900, -1)];
  const projectiles = [];
  const particles = [];
  const state = {
    fighters, projectiles, particles,
    phase: 'intro', phaseT: INTRO_TIME, round: 1, timer: ROUND_TIME,
    roundWinner: -1, matchWinner: -1, elapsed: 0,
  };

  // kind shapes the particle: 'burst' is a big slow glowing ember for
  // impacts, 'trail' a short wisp behind a projectile, the rest small sparks.
  function spawnParticles(x, y, count, color, speed, kind) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length > 140) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      const life = kind === 'burst' ? 0.6 : kind === 'trail' ? 0.22 : 0.45;
      const size = kind === 'burst' ? 7 + random() * 9 : kind === 'trail' ? 2 + random() * 3 : 3 + random() * 5;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life, maxLife: life, color, size, kind });
    }
  }

  function resetPositions() {
    fighters[0].x = 380; fighters[0].facing = 1;
    fighters[1].x = 900; fighters[1].facing = -1;
    for (const f of fighters) {
      f.y = FIELD.groundY - FIGHTER.height; f.vx = 0; f.vy = 0;
      f.onGround = true; f.hp = MAX_HP; f.state = 'idle';
      f.attackKind = null; f.attackT = 0; f.hasHit = false; f.stun = 0;
    }
    projectiles.length = 0;
    particles.length = 0;
  }

  function startRound(nextRound) {
    if (nextRound) state.round += 1;
    state.timer = ROUND_TIME;
    state.roundWinner = -1;
    resetPositions();
    state.phase = 'intro';
    state.phaseT = INTRO_TIME;
  }

  function resetMatch() {
    for (const f of fighters) { f.wins = 0; f.meter = 0; }
    state.round = 1;
    state.matchWinner = -1;
    startRound(false);
  }

  function isBlocking(f, other) {
    return f.state === 'block' && f.onGround && f.stun <= 0 &&
      Math.sign(other.x - f.x) === f.facing;
  }

  function applyHit(attacker, defender, move, hitX, hitY) {
    let events = 0;
    if (isBlocking(defender, attacker)) {
      const chip = move === MOVES.special ? 2 : 1;
      defender.hp = Math.max(0, defender.hp - chip);
      defender.stun = 0.18;
      defender.state = 'hit';
      defender.vx = attacker.facing * 70;
      defender.meter = Math.min(MAX_METER, defender.meter + 4);
      spawnParticles(hitX, hitY, 5, '#9fd8ff', 160, 'spark');
      events |= EVENT_BLOCK;
    } else {
      defender.hp = Math.max(0, defender.hp - move.damage);
      defender.stun = move.hitstun;
      defender.state = 'hit';
      defender.vx = attacker.facing * move.knock;
      defender.vy = 0;
      attacker.meter = Math.min(MAX_METER, attacker.meter + move.meter);
      defender.meter = Math.min(MAX_METER, defender.meter + move.damage * 0.5);
      const hitColor = attacker.index === 0 ? '#ff9a3c' : '#5ad8ff';
      spawnParticles(hitX, hitY, 12, hitColor, 320, 'spark');
      // Every clean hit pops a few large glowing embers at the impact.
      spawnParticles(hitX, hitY, 5, hitColor, 380, 'burst');
      // A special's impact bursts bigger: a hot core of large glowing
      // embers in the attacker's colour, ringed with white.
      if (move === MOVES.special) {
        spawnParticles(hitX, hitY, 16, hitColor, 420, 'burst');
        spawnParticles(hitX, hitY, 6, '#ffd166', 300, 'burst');
      }
      events |= EVENT_HIT;
    }
    if (defender.hp <= 0) {
      defender.state = 'ko';
      defender.vx = attacker.facing * 160;
      state.roundWinner = attacker.index;
      attacker.wins += 1;
      state.phase = 'roundEnd';
      state.phaseT = ROUND_END_TIME;
      spawnParticles(defender.x, defender.y + 60, 26, '#ffd166', 420, 'burst');
      events |= EVENT_KO | EVENT_ROUND;
    }
    return events;
  }

  function tryMeleeHit(attacker, defender, move) {
    if (attacker.hasHit) return 0;
    const front = attacker.x + attacker.facing * (attacker.width / 2);
    const reachX = front + attacker.facing * move.reach;
    const lo = Math.min(front, reachX), hi = Math.max(front, reachX);
    const dLo = defender.x - defender.width / 2, dHi = defender.x + defender.width / 2;
    const vertical = attacker.y + 140 > defender.y && attacker.y + 30 < defender.y + defender.height;
    if (hi < dLo || lo > dHi || !vertical) return 0;
    attacker.hasHit = true;
    const hitX = (Math.max(lo, dLo) + Math.min(hi, dHi)) / 2;
    return applyHit(attacker, defender, move, hitX, attacker.y + 80);
  }

  function startAttack(f, kind) {
    if (!f.onGround || f.stun > 0 || f.attackKind) return false;
    if (kind === 'special') {
      if (f.meter < SPECIAL_COST) return false;
      f.meter -= SPECIAL_COST;
    }
    f.attackKind = kind;
    f.attackT = 0;
    f.hasHit = false;
    f.state = 'attack';
    f.vx = 0;
    return true;
  }

  function stepFighter(f, other, input, dt) {
    if (f.state === 'ko') {
      f.vx *= (1 - 4 * dt);
      f.x += f.vx * dt;
      return 0;
    }
    if (f.stun > 0) {
      f.stun = Math.max(0, f.stun - dt);
      f.x += f.vx * dt;
      f.vx *= (1 - 6 * dt);
      if (f.stun === 0 && f.state === 'hit') f.state = 'idle';
    } else if (f.attackKind) {
      const move = MOVES[f.attackKind];
      const total = move.startup + move.active + move.recovery;
      f.attackT += dt;
      let events = 0;
      if (f.attackT >= move.startup && f.attackT < move.startup + move.active) {
        if (f.attackKind === 'special') {
          if (!f.hasHit) {
            f.hasHit = true;
            projectiles.push({
              x: f.x + f.facing * (f.width / 2 + 24), y: f.y + 66,
              vx: f.facing * PROJECTILE.speed, owner: f.index, active: true,
            });
            spawnParticles(f.x + f.facing * 60, f.y + 66, 8, f.index === 0 ? '#ff7a2f' : '#39c6ff', 200, 'flame');
            events |= EVENT_SPECIAL;
          }
        } else {
          events |= tryMeleeHit(f, other, move);
        }
      }
      if (f.attackT >= total) { f.attackKind = null; f.state = 'idle'; }
      return events;
    } else {
      // Facing: always turn toward the opponent when free to act.
      f.facing = other.x >= f.x ? 1 : -1;
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (input.block && f.onGround) {
        f.state = 'block'; f.vx = 0;
      } else if (dir !== 0) {
        f.state = 'walk'; f.vx = dir * FIGHTER.walkSpeed;
      } else {
        f.state = 'idle'; f.vx = 0;
      }
      if (input.jump && f.onGround) {
        f.vy = -FIGHTER.jumpSpeed; f.onGround = false; f.state = 'jump';
        spawnParticles(f.x, FIELD.groundY, 6, '#cbb8d8', 120, 'dust');
      }
      if (input.punch) startAttack(f, 'punch');
      else if (input.kick) startAttack(f, 'kick');
      else if (input.special) startAttack(f, 'special');
    }
    // Gravity and ground.
    if (!f.onGround) {
      f.vy += FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY - FIGHTER.height) {
        f.y = FIELD.groundY - FIGHTER.height; f.vy = 0; f.onGround = true;
        if (f.state === 'jump') f.state = 'idle';
        spawnParticles(f.x, FIELD.groundY, 5, '#cbb8d8', 100, 'dust');
      }
    }
    f.x += f.vx * dt;
    f.x = Math.max(40, Math.min(FIELD.width - 40, f.x));
    return 0;
  }

  function stepProjectiles(dt) {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      spawnParticles(p.x, p.y, 1, p.owner === 0 ? '#ff7a2f' : '#39c6ff', 40, 'trail');
      if (p.x < -60 || p.x > FIELD.width + 60) { p.active = false; continue; }
      const target = fighters[1 - p.owner];
      const hit = p.x + PROJECTILE.width / 2 > target.x - target.width / 2 &&
        p.x - PROJECTILE.width / 2 < target.x + target.width / 2 &&
        p.y > target.y && p.y < target.y + target.height;
      if (hit) {
        p.active = false;
        events |= applyHit(fighters[p.owner], target, MOVES.special, p.x, p.y);
      }
    }
    // Fire meets water: opposing projectiles cancel in a burst of steam
    // instead of passing through each other.
    const live = projectiles.filter((p) => p.active);
    for (let i = 0; i < live.length; i += 1) {
      for (let j = i + 1; j < live.length; j += 1) {
        const a = live[i], b = live[j];
        if (a.owner !== b.owner && Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 30) {
          a.active = false; b.active = false;
          const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          spawnParticles(cx, cy, 14, '#ff9a3c', 380, 'burst');
          spawnParticles(cx, cy, 14, '#5ad8ff', 380, 'burst');
          spawnParticles(cx, cy, 4, '#dfeeff', 260, 'burst');
          events |= EVENT_BLOCK;
        }
      }
    }
    return events;
  }

  function stepParticles(dt) {
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) if (particles[i].life <= 0) particles.splice(i, 1);
  }

  function step(dt, in0, in1) {
    let events = 0;
    state.elapsed += dt;
    stepParticles(dt);
    if (state.phase === 'intro') {
      state.phaseT -= dt;
      // Fighters idle on the spot while the round banner shows.
      for (const f of fighters) { f.state = 'idle'; f.facing = fighters[1 - f.index].x >= f.x ? 1 : -1; }
      if (state.phaseT <= 0) state.phase = 'fight';
      return 0;
    }
    if (state.phase === 'roundEnd') {
      state.phaseT -= dt;
      // The loser stays down; the winner idles.
      for (const f of fighters) if (f.state !== 'ko') { f.state = 'idle'; f.vx = 0; }
      if (state.phaseT <= 0) {
        if (state.roundWinner >= 0 && fighters[state.roundWinner].wins >= WINS_TO_TAKE_MATCH) {
          state.matchWinner = state.roundWinner;
          state.phase = 'matchEnd';
          events |= EVENT_MATCH;
        } else {
          startRound(state.roundWinner !== -1);
        }
      }
      return events;
    }
    if (state.phase === 'matchEnd') return 0;

    // Fight.
    state.timer = Math.max(0, state.timer - dt);
    events |= stepFighter(fighters[0], fighters[1], in0, dt);
    events |= stepFighter(fighters[1], fighters[0], in1, dt);
    // Keep bodies from passing through each other.
    const a = fighters[0], b = fighters[1];
    const overlap = (a.width / 2 + b.width / 2 + 4) - Math.abs(a.x - b.x);
    if (overlap > 0 && a.y + a.height > b.y + 20 && b.y + b.height > a.y + 20) {
      const push = overlap / 2;
      if (a.x < b.x) { a.x -= push; b.x += push; } else { a.x += push; b.x -= push; }
    }
    events |= stepProjectiles(dt);
    if (state.phase !== 'fight') return events; // a KO happened mid-step
    if (state.timer <= 0) {
      const [f0, f1] = fighters;
      if (f0.hp === f1.hp) {
        state.roundWinner = -1;
      } else {
        state.roundWinner = f0.hp > f1.hp ? 0 : 1;
        fighters[state.roundWinner].wins += 1;
        fighters[1 - state.roundWinner].state = 'ko';
      }
      state.phase = 'roundEnd';
      state.phaseT = ROUND_END_TIME;
      events |= EVENT_ROUND;
      if (state.roundWinner >= 0 && fighters[state.roundWinner].wins >= WINS_TO_TAKE_MATCH) {
        // Match decided by time: handled when roundEnd expires; mark now for the banner.
      }
    }
    return events;
  }

  resetMatch();
  return { state, fighters, resetMatch, startRound, step };
}
