// Keyboard input for two players on one keyboard, plus the menu keys.
// Held keys steer / block; attacks, jump and menu presses are one-shot edges:
// takeInputs() returns this frame's held + pressed sets, then clears the edges
// so a press between two frames is never lost and never counted twice.
export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_REMATCH = 4;
export const ACTION_MUTE = 8;

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput() {
  const held = { p1: new Set(), p2: new Set() };
  const pressed = { p1: new Set(), p2: new Set() };
  let actions = 0;

  // Player 1: A/D move, W jump, S block, F punch, G kick, H special.
  const P1 = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' };
  // Player 2: arrows move/jump/block, Comma punch, Period kick, Slash special.
  // K/L/Semicolon are alternates for the same three attacks.
  const P2 = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'Comma', kick: 'Period', special: 'Slash' };
  const P2_ALT = { punch: 'KeyK', kick: 'KeyL', special: 'Semicolon' };

  function keyOf(map, code) {
    for (const [name, key] of Object.entries(map)) if (key === code) return name;
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (code === 'Space' || code === 'Enter') {
      if (!event.repeat) actions |= ACTION_START;
      event.preventDefault();
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
      return;
    }
    if (code === 'KeyR') { if (!event.repeat) actions |= ACTION_REMATCH; return; }
    if (code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; return; }
    let name = keyOf(P1, code);
    if (name) {
      held.p1.add(name);
      if (!event.repeat) pressed.p1.add(name);
      if (code.startsWith('Arrow') || code === 'Space') event.preventDefault();
      return;
    }
    name = keyOf(P2, code) || keyOf(P2_ALT, code);
    if (name) {
      held.p2.add(name);
      if (!event.repeat) pressed.p2.add(name);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const code = event.code;
    const n1 = keyOf(P1, code);
    if (n1) held.p1.delete(n1);
    const n2 = keyOf(P2, code) || keyOf(P2_ALT, code);
    if (n2) held.p2.delete(n2);
  });
  window.addEventListener('blur', () => { held.p1.clear(); held.p2.clear(); pressed.p1.clear(); pressed.p2.clear(); });

  function build(player) {
    const h = held[player], p = pressed[player];
    return {
      left: h.has('left'), right: h.has('right'), block: h.has('block'),
      jump: p.has('jump'), punch: p.has('punch'), kick: p.has('kick'), special: p.has('special'),
    };
  }

  return {
    takeInputs() {
      const out = { p1: build('p1'), p2: build('p2') };
      pressed.p1.clear(); pressed.p2.clear();
      return out;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
