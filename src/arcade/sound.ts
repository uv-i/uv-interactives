/** The Unity game's own effects (BoardJuice.cs), played live instead of from files. No music: it is composed or absent. */
export function createSound() {
  let ctx: AudioContext | null = null, out: GainNode, muted = false;
  /** Call from a tap or key press, or browsers stay silent. */
  function unlock() {
    if (ctx) { void ctx.resume(); return; }
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.42; out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  }
  function note(from: number, to: number, at: number, dur: number, gain: number, fall: number) {
    if (!ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(from, t); o.frequency.linearRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, dur / fall);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur * 1.3);
  }
  const flat = (f: number, at: number, dur: number, gain: number, fall: number) => note(f, f, at, dur, gain, fall);
  return {
    unlock,
    mute(m: boolean) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.42, ctx.currentTime, 0.02); },
    drop() { note(487, 165, 0, 0.12, 0.28, 5.5); },
    merge(l: number, combo: number) {
      const p = 0.85 + l * 0.06 + (combo - 1) * 0.07;
      for (const [f, at, d] of [[880, 0, 0.16], [1174.7, 0.07, 0.27]]) { flat(f * p, at / p, d / p, 0.47, 4.5); flat(f * 2 * p, at / p, d / p, 0.19, 4.5); }
      if (combo < 2) return;
      const q = 1 + (combo - 2) * 0.13, v = Math.min(1, 0.6 + combo * 0.1);
      [2093, 2637, 3136, 4186].forEach((f, i) => flat(f * Math.min(q, 1.3), 0.09 + i * 0.055, 0.22, 0.2 * v, 5));
      [784, 988, 1175].forEach((f) => flat(f * q, 0, 0.45, 0.2 * v, 4));
    },
    tick() { flat(1318, 0, 0.09, 0.3, 5); },
    end() { [523, 659, 784, 1047].forEach((f, i) => flat(f, i * 0.09, 0.5, 0.3, 4)); },
    close() { void ctx?.close(); ctx = null; },
  };
}
