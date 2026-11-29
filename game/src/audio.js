// Tiny WebAudio synth: no audio files, every sound is an oscillator/noise
// burst built at play time. Created lazily on the first user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noise(dur, gain, low) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = low;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt); filt.connect(g); g.connect(c.destination);
    src.start(t);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    hit() { noise(0.12, 0.5, 900); tone(160, 0.1, 'sine', 0.4, 60); },
    kick() { noise(0.16, 0.55, 600); tone(110, 0.14, 'sine', 0.5, 45); },
    block() { tone(420, 0.06, 'square', 0.18, 300); },
    special() { noise(0.35, 0.35, 2400); tone(300, 0.3, 'sawtooth', 0.16, 900); },
    jump() { tone(280, 0.12, 'sine', 0.12, 520); },
    ko() { noise(0.5, 0.7, 500); tone(90, 0.5, 'sine', 0.6, 30); },
    bell() { tone(880, 0.5, 'sine', 0.25); tone(1320, 0.4, 'sine', 0.12); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.25), i * 130)); },
  };
}
