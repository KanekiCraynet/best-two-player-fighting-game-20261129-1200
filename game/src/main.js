// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Screens: title, play, paused and match over.
// ?seed=N fixes the fight's randomness. ?shot=start|play|special|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_SPECIAL } from './world.js';
import { ACTION_MUTE, ACTION_PAUSE, ACTION_REMATCH, ACTION_START, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world, createRandom(1));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let hitstop = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startMatch() {
    audio.unlock();
    world.resetMatch();
    screen = SCREEN_PLAY;
    announce('Round 1. Agni versus Tirta. Fight!');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_START) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
    if (actions & ACTION_REMATCH && (screen === SCREEN_OVER || screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) startMatch();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      if (hitstop > 0) {
        // Hitstop: the world freezes for a beat after a clean hit so the
        // impact reads; the clock, not the fight, waits.
        hitstop -= dt;
      } else {
        accumulator += dt;
        while (accumulator >= STEP) {
          const { p1, p2 } = input.takeInputs();
          const events = world.step(STEP, p1, p2);
          accumulator -= STEP;
          if (events & EVENT_HIT) audio.hit();
          if (events & EVENT_BLOCK) audio.block();
          if (events & EVENT_SPECIAL) audio.special();
          if (events & EVENT_KO) { audio.ko(); announce('K.O.!'); }
          if (events & EVENT_MATCH) { screen = SCREEN_OVER; audio.win(); announce('Match over.'); }
          if (world.state.phase === 'matchEnd' && screen !== SCREEN_OVER) { screen = SCREEN_OVER; audio.win(); }
          if (events & EVENT_KO) hitstop = 0.12;
          else if (events & EVENT_HIT) hitstop = 0.06;
          if (screen !== SCREEN_PLAY || hitstop > 0) break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.state.elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
  });

  announce('Volcano Duel. Agni versus Tirta. Press Enter or Space to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
