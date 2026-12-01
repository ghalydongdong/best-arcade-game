// All sound is synthesised with WebAudio — no files, no network. The context is created on
// the first user gesture (browsers refuse it earlier); in screenshot scenes nothing plays.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone({ freq = 440, end = null, type = 'square', dur = 0.12, vol = 0.12, delay = 0 }) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.25, vol = 0.2, delay = 0 }) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    shoot() { tone({ freq: 880, end: 220, type: 'square', dur: 0.07, vol: 0.045 }); },
    enemyHit() { tone({ freq: 300, end: 160, type: 'sawtooth', dur: 0.05, vol: 0.05 }); },
    explosion(big = false) {
      noise({ dur: big ? 0.45 : 0.22, vol: big ? 0.3 : 0.16 });
      tone({ freq: big ? 160 : 220, end: 40, type: 'triangle', dur: big ? 0.4 : 0.2, vol: 0.18 });
    },
    playerDown() {
      noise({ dur: 0.6, vol: 0.32 });
      tone({ freq: 420, end: 30, type: 'sawtooth', dur: 0.6, vol: 0.2 });
    },
    powerup() {
      tone({ freq: 520, type: 'square', dur: 0.08, vol: 0.09 });
      tone({ freq: 780, type: 'square', dur: 0.08, vol: 0.09, delay: 0.07 });
      tone({ freq: 1180, type: 'square', dur: 0.14, vol: 0.09, delay: 0.14 });
    },
    waveClear() {
      tone({ freq: 392, type: 'square', dur: 0.1, vol: 0.09 });
      tone({ freq: 523, type: 'square', dur: 0.1, vol: 0.09, delay: 0.09 });
      tone({ freq: 659, type: 'square', dur: 0.1, vol: 0.09, delay: 0.18 });
      tone({ freq: 784, type: 'square', dur: 0.2, vol: 0.1, delay: 0.27 });
    },
    gameOver() {
      tone({ freq: 392, type: 'triangle', dur: 0.22, vol: 0.14 });
      tone({ freq: 330, type: 'triangle', dur: 0.22, vol: 0.14, delay: 0.2 });
      tone({ freq: 262, type: 'triangle', dur: 0.22, vol: 0.14, delay: 0.4 });
      tone({ freq: 196, type: 'triangle', dur: 0.5, vol: 0.16, delay: 0.6 });
    },
  };
}
