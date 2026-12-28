/**
 * All sound is made in code and stays silent until the Sound pickup: the quiet
 * before it is the lesson. The music is in music.ts.
 *
 * RULE: phone speakers play almost nothing under about 200 Hz. Anything low needs
 * harmonics above that, or it only exists on headphones.
 */
import { createMusic } from './music';

/** How loud the music stands next to everything else (owner, by ear). */
const MUSIC = 0.96;

export function createSound() {
  let ctx: AudioContext | null = null, master: GainNode, fx: GainNode, tune: GainNode, sea: GainNode, seaTone: BiquadFilterNode, echo: GainNode, humGain: GainNode, chop: OscillatorNode;
  let music: ReturnType<typeof createMusic> | null = null;
  const engine: OscillatorNode[] = [], RATIO = [1, 2.01, 3];
  let level = 0, muted = false, noMusic = false, leaving = false, woke = 0, nextPing = 0, nextWhale = -1, nextGull = 0, nextBell = -1, noise: AudioBuffer | null = null;

  /** Must be called from a click or key press, or browsers refuse to play. */
  function unlock() {
    if (ctx) { void ctx.resume(); return; }
    try { ctx = new AudioContext(); } catch { return; }
    const c = ctx, gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const osc = (type: OscillatorType, f: number, to: AudioNode | AudioParam) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to as AudioNode); o.start(); return o; };
    master = gain(0, c.destination); fx = gain(muted ? 0 : 1, master); tune = gain(noMusic ? 0 : MUSIC, master); woke = c.currentTime;   // two channels, so each has its own switch

    // The sea: noise whose tail is blended into its own head, so the loop has no seam to hear.
    const rate = c.sampleRate, len = rate * 9, mix = rate * 2, raw = new Float32Array(len + mix), buf = c.createBuffer(1, len, rate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < raw.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; raw[i] = b * 3.2; }
    for (let i = 0; i < len; i++) { const k = (i / mix) * (Math.PI / 2); d[i] = i < mix ? raw[i] * Math.sin(k) + raw[len + i] * Math.cos(k) : raw[i]; }
    noise = buf; const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    seaTone = c.createBiquadFilter(); seaTone.type = 'lowpass'; seaTone.frequency.value = 420;
    sea = gain(0.5, fx); src.connect(seaTone).connect(sea); src.start();
    osc('sine', 0.13, gain(0.13, sea.gain as unknown as AudioNode));   // slow swell, out of step with the loop

    // The engine: a low note with overtones a phone can play, chopped by the propeller.
    const body = c.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 620; body.Q.value = 1.5;
    humGain = gain(0, fx); const blades = gain(0.75, humGain); body.connect(blades);
    chop = osc('sine', 9, gain(0.25, blades.gain as unknown as AudioNode));
    RATIO.forEach((r, i) => engine.push(osc('sawtooth', 74 * r, gain([0.5, 0.42, 0.24][i], body))));

    // Distance: two echoes, for the whale and the sonar.
    const far = (to: GainNode) => { const e = gain(0.5, to); for (const [t, fb] of [[0.41, 0.42], [0.67, 0.36]]) { const dl = c.createDelay(1); dl.delayTime.value = t; const g = gain(fb, dl); e.connect(dl); dl.connect(g); dl.connect(to); } return e; };
    echo = far(fx); music = createMusic(c, tune, far(tune), noise);
  }
  function tone(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', slide = 1, delay = 0, far = false) {
    if (!ctx || level < 0.05) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(far ? echo : fx); o.start(t); o.stop(t + dur + 0.05);
  }
  /** One voice bending through a list of pitches. */
  function voice(pitches: number[], dur: number, gain: number, delay: number, type: OscillatorType, cut: number, wobble: number, pan: number, far: boolean) {
    if (!ctx) return;
    const c = ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), v = c.createOscillator(), vg = c.createGain();
    o.type = type; o.frequency.setValueAtTime(pitches[0], t);
    pitches.slice(1).forEach((x, i) => o.frequency.exponentialRampToValueAtTime(x, t + (dur * (i + 1)) / (pitches.length - 1)));
    v.frequency.value = wobble; vg.gain.value = pitches[0] * 0.02; v.connect(vg).connect(o.frequency);
    f.type = far ? 'lowpass' : 'bandpass'; f.frequency.value = cut; f.Q.value = 0.8; p.pan.value = pan;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3); g.gain.setValueAtTime(gain, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(p).connect(far ? echo : fx);
    o.start(t); v.start(t); o.stop(t + dur + 0.05); v.stop(t + dur + 0.05);
  }
  /** Long moans, high enough for a phone, sliding like a humpback. */
  function whale() {
    const k = 0.9 + Math.random() * 0.25, pan = Math.random() * 1.2 - 0.6;
    voice([250 * k, 430 * k, 330 * k], 1.9, 0.3, 0, 'triangle', 1100, 5, pan, true);
    voice([360 * k, 300 * k, 560 * k, 410 * k], 2.3, 0.26, 2.2, 'triangle', 1100, 6, pan, true);
  }
  /** You call at a pitch (0..1), and somewhere off in the dark it answers, close to what you sang. */
  function call(v: number) {
    const k = 2 ** ((v - 0.5) * 1.8); voice([300 * k, 380 * k, 330 * k], 0.8, 0.2, 0, 'triangle', 1800, 5, 0, false);
    voice([290 * k, 400 * k, 520 * k, 350 * k], 2.4, 0.32, 1.5, 'triangle', 1500, 6, 0.5, true);
  }
  /** An anklet, somewhere in the old streets: small bells, a step at a time, far off. */
  function anklet() {
    const steps = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < steps; i++) for (let j = 0; j < 3; j++) tone(2300 + Math.random() * 1500, 0.22 + Math.random() * 0.15, 0.042 * (1 - i / (steps + 2)), 'sine', 1, i * 0.42 + j * 0.03 + Math.random() * 0.02, true);
  }
  function gull() {
    const n = 2 + Math.floor(Math.random() * 4), k = 0.88 + Math.random() * 0.3, pan = Math.random() * 1.6 - 0.8, v = 0.34 + Math.random() * 0.2;
    for (let i = 0; i < n; i++) voice([1050 * k, 1750 * k, 1500 * k, 980 * k], 0.3 + (i ? 0 : 0.16), v * (1 - i * 0.12), i * 0.36 + (i ? 0.16 : 0), 'sawtooth', 2100 * k, 28, pan, false);
  }
  return {
    unlock,
    /** band: the instruments found so far, in the order of the lights. alone: 0..1, how lonely the dark is: the sea closes in and the engine shrinks. place: 'sub' under water, 'surface' at the pink ending, 'off' on the poster. */
    update(layer: number, speed: number, time: number, place: 'sub' | 'surface' | 'off', alone = 0, band: boolean[] = []) {
      if (!ctx) return;
      const now = ctx.currentTime, dive = place === 'sub', under = !noMusic && band.some(Boolean) ? 0.68 : 1;   // sea and engine step back while music plays, or it drowns
      level = document.hidden || leaving ? 0 : layer;
      master.gain.setTargetAtTime(level * 0.49, now, leaving ? 0.26 : now - woke < 3 ? 0.8 : 0.12);   // rises slowly when you arrive, sinks with the camera when you leave
      fx.gain.setTargetAtTime(muted ? 0 : 1, now, 0.1); tune.gain.setTargetAtTime(noMusic ? 0 : MUSIC, now, 0.25);
      // Under water the sea is a muffled rumble; at the surface it opens up into surf.
      seaTone.frequency.setTargetAtTime(dive ? 420 - 170 * alone : 1500, now, 0.8); sea.gain.setTargetAtTime((dive ? 0.5 + 0.25 * alone : 0.42) * under, now, 0.8);
      engine.forEach((o, i) => o.frequency.setTargetAtTime((74 + speed * 34) * RATIO[i], now, 0.12)); chop.frequency.setTargetAtTime(8 + speed * 9, now, 0.12);
      humGain.gain.setTargetAtTime(dive ? (0.2 + Math.min(speed, 2) * 0.13) * (1 - 0.45 * alone) * under : 0, now, 0.18);
      music?.update(level > 0.5 && place !== 'off', band, place === 'surface');
      if (level < 0.5) { nextWhale = nextGull = nextBell = -1; return; }
      if (dive) {
        if (time > nextPing) { nextPing = time + 8; tone(880, 1.3, 0.09, 'sine', 0.985, 0, true); }
        // The first call comes soon after the pickup: most dives are over half a minute later.
        if (nextWhale < 0) nextWhale = time + 1.6; else if (time > nextWhale) { nextWhale = time + 12 + Math.random() * 7; whale(); }
        if (nextBell < 0) nextBell = time + 5; else if (time > nextBell) { nextBell = time + 11 + Math.random() * 8; anklet(); }
      } else if (place === 'surface') { if (nextGull < 0) nextGull = time + 2.4; else if (time > nextGull) { nextGull = time + 3 + Math.random() * 5; gull(); } }
    },
    /** Pickups climb a scale, so progress is audible. The Sound pickup has to be heard itself. */
    pickup(i: number, heard = false) { if (heard) level = 1; tone(2100, 0.045, 0.1, 'square', 0.45); tone(640, 0.1, 0.16, 'triangle', 0.55, 0.015);   // the claw: a click, then the metal
      const f = 392 * [1, 1.125, 1.25, 1.5, 1.667, 2][i]; tone(f, 0.5, 0.16); tone(f * 1.5, 0.6, 0.1, 'sine', 1, 0.09); tone(f * 2, 0.8, 0.07, 'sine', 1, 0.18); },
    pearl(i: number) { tone(784 * 2 ** (i / 6), 0.25, 0.12, 'triangle'); },
    knock(v: number) { tone(340, 0.14, Math.min(0.2, 0.08 * v), 'triangle', 0.5); },
    /** A whale landing (1) or breathing out (0.3): surf that slaps and then hisses away. */
    splash(v: number) {
      if (!ctx || !noise || level < 0.05) return;
      const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.4;
      f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + 1.3); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.6 * v, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      s.connect(f).connect(g).connect(fx); s.start(t, 1); s.stop(t + 1.6);
    },
    dash() { tone(220, 0.4, 0.14, 'triangle', 2.6); },
    finish() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.6, 0.1, 'sine', 1, i * 0.12)); },
    /** The sea, the engine, the animals and every effect. */
    setMuted(m: boolean) { muted = m; },
    setNoMusic(m: boolean) { noMusic = m; },
    /** Another page is next: sink away with the camera. */
    leave() { leaving = true; },
    /** For tests: listen to what is really being played. */
    tap: () => (ctx ? { ctx, master } : null), whale, call, gull, anklet,
    dispose() { const c = ctx; ctx = null; if (!c) return; master.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => void c.close(), 700); },   // Back or the logo: no camera move, still no hard cut
  };
}
