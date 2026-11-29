// Tuning for Agni vs Tirta — Volcano Duel. One fixed logical stage, 1280x720,
// so every range, speed and timer below is in stage units, never screen pixels.
export const FIELD = { width: 1280, height: 720, groundY: 622 };
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const WINS_TO_TAKE_MATCH = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

export const FIGHTER = {
  width: 62,
  height: 148,
  walkSpeed: 330,
  jumpSpeed: 860,
  gravity: 2500,
};

// attack: startup/active/recovery in seconds, damage, reach in stage units,
// knockback speed, hitstun, and meter gained on a clean hit.
export const MOVES = {
  punch: { startup: 0.07, active: 0.08, recovery: 0.13, damage: 6, reach: 82, knock: 130, hitstun: 0.26, meter: 9 },
  kick: { startup: 0.13, active: 0.10, recovery: 0.22, damage: 11, reach: 100, knock: 280, hitstun: 0.38, meter: 13 },
  special: { startup: 0.16, active: 0.06, recovery: 0.30, damage: 12, reach: 0, knock: 200, hitstun: 0.34, meter: 0 },
};

export const PROJECTILE = { speed: 560, width: 46, height: 30, damage: 12 };

export const PALETTE = {
  skyTop: '#2b1055',
  skyMid: '#7597de',
  skyLow: '#ff9a5a',
  sun: '#ffd166',
  volcanoFar: '#4a2b5a',
  volcanoNear: '#33203f',
  lava: '#ff6b35',
  lavaGlow: '#ffb347',
  ground: '#3a2b3f',
  groundTop: '#5d4a68',
  platform: '#241a2e',
  text: '#fff7e6',
  muted: '#d8c9e8',
  p1: '#ff5a3c',
  p1Dark: '#b3271e',
  p1Skin: '#f2c094',
  p2: '#2ec4e6',
  p2Dark: '#146a9e',
  p2Skin: '#e8b98a',
  hpFull: '#7ee081',
  hpLow: '#ffcf3f',
  hpEmpty: '#ff4d4d',
  meter: '#ffd166',
  meterFull: '#ffe98a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'volcano-duel.best';
