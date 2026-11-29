// The screenshot scenes behind ?shot=start|play|special|end. Each one plays
// the real rules forward from a fresh match for a fixed number of steps,
// steered by a simple autopilot (walk toward the opponent, strike in range,
// block now and then, jump rarely), so the frame is what a short real fight
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_KO } from './world.js';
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
    // Stage a fireball in flight: fighters far apart (520 units), Agni fires
    // his special once the round starts, and the scene freezes a few steps
    // after the projectile spawns — long before it crosses the stage.
    world.fighters[0].meter = 100;
    world.fighters[1].meter = 100;
    const idle = emptyInput();
    let fired = false;
    let afterSpawn = -1;
    for (let i = 0; i < 600; i += 1) {
      const p1 = emptyInput();
      if (world.state.phase === 'fight' && !fired) { p1.special = true; fired = true; }
      world.step(STEP, p1, idle);
      if (world.state.projectiles.some((p) => p.active)) {
        afterSpawn = afterSpawn < 0 ? 0 : afterSpawn + 1;
        if (afterSpawn >= 4) break;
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
    return { screen: world.state.phase === 'matchEnd' ? SCREEN_OVER : SCREEN_PLAY };
  }
  // play: a mid-fight frame after ~8 seconds of even sparring.
  simulate(world, 8, 0.9, 0.9, random);
  return { screen: SCREEN_PLAY };
}
