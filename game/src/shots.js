// The screenshot scenes behind ?shot=start|play|special|end. Each one plays
// the real rules forward from a fresh match for a fixed number of steps,
// steered by a simple autopilot (walk toward the opponent, strike in range,
// block now and then, jump rarely), so the frame is what a short real fight
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_HIT, EVENT_KO } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

// skill 1.0 fights at full strength; lower skill hesitates and blocks less.
function autopilot(world, me, skill, random) {
  const f = world.fighters[me];
  const o = world.fighters[1 - me];
  const input = emptyInput();
  if (f.state === 'ko' || f.stun > 0 || f.attackKind) return input;
  const gap = o.x - f.x;
  const dist = Math.abs(gap);
  const dir = gap > 0 ? 1 : -1;
  if (dist > 110) {
    if (dir > 0) input.right = true; else input.left = true;
    if (random() < 0.01) input.jump = true;
  } else if (dist > 70) {
    if (random() < 0.55 * skill) input.punch = true;
    else if (random() < 0.2) input.kick = true;
  } else {
    const r = random();
    if (r < 0.4 * skill) input.punch = true;
    else if (r < 0.65 * skill) input.kick = true;
    else if (r < 0.75 && f.meter >= 50) input.special = true;
  }
  if (random() < 0.05 * skill && o.attackKind) input.block = true;
  return input;
}

function simulate(world, seconds, skill0, skill1, random, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world, 0, skill0, random), autopilot(world, 1, skill1, random));
    if (until && until(world, events)) break;
    if (world.state.phase === 'matchEnd') break;
  }
}

export function stageShot(name, world, random) {
  world.resetMatch();
  if (name === 'start') {
    for (let i = 0; i < 3 / STEP; i += 1) world.step(STEP, emptyInput(), emptyInput());
    return { screen: SCREEN_TITLE };
  }
  if (name === 'special') {
    // Agni's fireball caught the instant it bursts on Tirta: fighters close
    // (380 apart), both meters full, Tirta already bruised from the spar so
    // the health bars tell a story (v2 showed both bars full at 60s — the
    // special looked like it had done nothing), and the scene freezes a few
    // steps after the impact so the burst is tight and Tirta is mid-lean.
    world.fighters[0].meter = 100;
    world.fighters[1].meter = 100;
    world.fighters[1].hp = 55;
    world.fighters[1].x = 760;
    world.fighters[1].facing = -1;
    const idle = emptyInput();
    let fired = false;
    for (let i = 0; i < 600; i += 1) {
      const p1 = emptyInput();
      if (world.state.phase === 'fight' && !fired) { p1.special = true; fired = true; }
      const events = world.step(STEP, p1, idle);
      if ((events & EVENT_HIT) && world.state.projectiles.every((p) => !p.active)) {
        // Three steps on: the burst is still a tight fireball, not a diffuse
        // beige cloud, and Tirta is still mid-flash.
        for (let j = 0; j < 3; j += 1) world.step(STEP, idle, idle);
        break;
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Agni (skill 1.0) outfights Tirta (skill 0.55) until the match is decided.
    simulate(world, 600, 1.0, 0.55, random);
    if (world.state.phase !== 'matchEnd') {
      // Force a decisive finish so the end frame always shows a winner.
      world.fighters[1].hp = 1;
      simulate(world, 30, 1.0, 0.55, random);
    }
    if (world.state.phase === 'matchEnd') {
      // Victory tableau: the winner saluting clear of the loser, who lies
      // down on the far side, gold embers bursting over the champion.
      const w = world.state.matchWinner;
      const winner = world.fighters[w];
      const loser = world.fighters[1 - w];
      winner.x = 500; winner.facing = 1; winner.state = 'idle';
      loser.x = 880; loser.state = 'ko'; loser.vx = 0;
      world.state.particles.length = 0;
      for (let i = 0; i < 14; i += 1) {
        const a = random() * Math.PI * 2;
        const v = 60 + random() * 260;
        world.state.particles.push({
          x: winner.x + (random() - 0.5) * 260, y: winner.y + 110 - random() * 70,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
          life: 0.9, maxLife: 0.9, color: i % 2 === 0 ? '#ffd166' : '#ff9a3c',
          size: 2 + random() * 4, kind: 'burst',
        });
      }
      return { screen: SCREEN_OVER };
    }
    return { screen: SCREEN_PLAY };
  }
  // play: spar first so the health bars show a real fight, then freeze on
  // the next clean hit — fist still out, defender flashing, sparks mid-burst.
  simulate(world, 8, 0.9, 0.9, random);
  for (let i = 0; i < 1800 && world.state.phase !== 'matchEnd'; i += 1) {
    const events = world.step(STEP, autopilot(world, 0, 0.9, random), autopilot(world, 1, 0.9, random));
    if ((events & EVENT_HIT) && !(events & EVENT_KO)) {
      for (let j = 0; j < 3; j += 1) world.step(STEP, emptyInput(), emptyInput());
      break;
    }
    // A round ended before a clean mid-fight hit: let the next round start
    // and keep hunting.
  }
  return { screen: SCREEN_PLAY };
}
