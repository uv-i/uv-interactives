/**
 * The dive's music: a written score, played by simple instruments made here. One instrument per light:
 *   Physics bass, Art strings, Sound plucked tune, Light bells, Juice hand drum, Ship it flute.
 * Nothing is heard before the Sound light, so three of them arrive with it, one after another.
 * why a score: the house rule is that music is composed or absent, never generated. Every note is in the tables below.
 *
 * Key: E minor on the way down, G major at the ending. Same notes, so the pickups' chimes always fit.
 * To change the tune, edit the tables. A note is [beat in the bar, MIDI note, beats long, slide from (semitones)].
 */
type Note = readonly [beat: number, midi: number, beats: number, slide?: number];
const BEAT = 0.8;   // 75 to the minute, 4 beats to a bar
/** Eight bars each: the root, then the three notes above it. */
const DOWN = [[40, 55, 59, 64], [36, 55, 60, 64], [43, 55, 59, 62], [38, 54, 57, 62], [40, 55, 59, 64], [36, 55, 60, 64], [45, 57, 60, 64], [47, 54, 59, 62]];
const HOME = [[43, 55, 59, 62], [38, 54, 57, 62], [40, 55, 59, 64], [36, 55, 60, 64], [43, 55, 59, 62], [38, 54, 57, 62], [36, 55, 60, 64], [43, 55, 59, 67]];
const TUNE: Note[][] = [
  [[0, 71, 1.5, -2], [1.5, 74, 0.5], [2, 76, 2]],
  [[0, 74, 1], [1, 72, 0.5], [1.5, 71, 0.5], [2, 67, 2, 2]],
  [[0.5, 69, 0.5], [1, 71, 1], [2, 74, 2, -2]],
  [[0, 69, 3]],
  [[0, 76, 1.5, -2], [1.5, 78, 0.5], [2, 79, 2]],
  [[0, 78, 0.5], [0.5, 76, 0.5], [1, 74, 1], [2, 76, 2, -2]],
  [[0, 72, 1], [1, 71, 1], [2, 69, 2]],
  [[0, 71, 3, 1]],
];
const HOMECOMING: Note[][] = [
  [[0, 71, 1], [1, 74, 1], [2, 79, 2, -1]],
  [[0, 78, 1.5], [1.5, 76, 0.5], [2, 74, 2]],
  [[0, 76, 1], [1, 79, 1], [2, 83, 2, -2]],
  [[0, 81, 1], [1, 79, 1], [2, 76, 2]],
  [[0, 74, 1.5], [1.5, 76, 0.5], [2, 79, 2]],
  [[0, 81, 1.5, -2], [1.5, 79, 0.5], [2, 78, 2]],
  [[0, 76, 1], [1, 78, 1], [2, 79, 1], [3, 76, 1]],
  [[0, 79, 4, -1]],
];
/** Hand drum, in half beats. 2 the open low stroke, 1 the dry finger tap. */
const DRUM = [2, 0, 1, 1, 0, 1, 2, 1];
const LEVEL = [0.3, 0.27, 0.32, 0.17, 0.42, 0.13];   // how loud each instrument sits in the mix
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export function createMusic(ctx: AudioContext, out: AudioNode, echo: AudioNode, noise: AudioBuffer) {
  const all = ctx.createGain(); all.gain.value = 0.8; all.connect(out);
  const seat = LEVEL.map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(all); return g; });
  for (const i of [2, 3, 5]) { const g = ctx.createGain(); g.gain.value = 0.4; seat[i].connect(g).connect(echo); }   // these three ring out into the sea
  let next = -9, bar = 0, wasHome = false;

  /** One note: attack a, then a fall to nothing (or, with hold, a level that lets go at the end). */
  function note(i: number, type: OscillatorType, midi: number, at: number, long: number, vol: number, a: number, cut = 0, slide = 0, hold = false, wobble = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = hz(midi); o.type = type; o.frequency.setValueAtTime(slide ? hz(midi + slide) : f, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(f, at + 0.13);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + a); if (hold) g.gain.setValueAtTime(vol, at + long - Math.min(0.5, long / 3)); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    if (wobble) { const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, at); vg.gain.linearRampToValueAtTime(f * wobble, at + long * 0.6); v.connect(vg).connect(o.frequency); v.start(at); v.stop(at + long); }
    if (cut) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, at); if (!hold) l.frequency.exponentialRampToValueAtTime(cut * 0.3, at + long); o.connect(l).connect(g); } else o.connect(g);
    g.connect(seat[i]); o.start(at); o.stop(at + long + 0.05);
  }
  function tap(at: number, open: boolean, soft: number) {
    if (open) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(380, at); o.frequency.exponentialRampToValueAtTime(190, at + 0.16); g.gain.setValueAtTime(0.7 * soft, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.34); o.connect(g).connect(seat[4]); o.start(at); o.stop(at + 0.36); }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = open ? 900 : 2100; f.Q.value = 1.6;
    g.gain.setValueAtTime((open ? 3 : 7) * soft, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06); s.connect(f).connect(g).connect(seat[4]); s.start(at, 1 + Math.random() * 6); s.stop(at + 0.08);
  }
  function play(n: number, t: number, home: boolean) {
    const [root, a, b, c] = (home ? HOME : DOWN)[n], at = (beat: number) => t + beat * BEAT;
    // bass: the root, then a push into the next bar. An octave up as well, or a phone plays nothing.
    for (const [beat, long, v] of [[0, 2.6, 1], [2.5, 1.4, 0.7]]) { note(0, 'triangle', root, at(beat), long * BEAT, 0.8 * v, 0.02); note(0, 'sawtooth', root + 12, at(beat), long * BEAT, 0.75 * v, 0.015, 1500); }
    // strings: the chord, breathing in and out over the bar
    for (const m of [a, b, c]) for (const off of [-0.06, 0.06]) note(1, 'sawtooth', m + off, t, BEAT * 4.4, 0.16, 1.1, 1100, 0, true);
    // plucked tune on the way down. At the ending it steps back and answers the flute.
    for (const [beat, m, long, slide] of home ? [[0.5, b + 12, 1], [1.5, c + 12, 1], [3, a + 12, 1]] as Note[] : TUNE[n]) { const l = Math.max(1.1, long * BEAT * 1.5); note(2, 'sawtooth', m, at(beat), l, home ? 0.35 : 0.6, 0.006, 2600, slide); note(2, 'triangle', m, at(beat), l, home ? 0.25 : 0.4, 0.006, 0, slide); }
    // bells: the chord climbing and falling, two octaves up
    [a, b, c, b + 12, c, b, c, a + 12].forEach((m, i) => note(3, 'sine', m + 24, at(i / 2 + 0.02), 1.3, i % 2 ? 0.35 : 0.6, 0.004));
    DRUM.forEach((d, i) => d && tap(at(i / 2), d === 2, (i ? 0.75 : 1) * (0.9 + 0.1 * Math.random())));
    if (home) for (const [beat, m, long, slide] of HOMECOMING[n]) { note(5, 'triangle', m, at(beat), long * BEAT * 1.02, 0.9, 0.07, 2600, slide, true, 0.006); note(5, 'sine', m + 12, at(beat), long * BEAT, 0.16, 0.09, 0, slide, true); }
  }
  return {
    /** Called every frame. band: which of the six instruments have been found. */
    update(on: boolean, band: boolean[], home: boolean) {
      const now = ctx.currentTime;
      seat.forEach((g, i) => g.gain.setTargetAtTime(on && band[i] ? LEVEL[i] : 0, now, band[i] ? 0.5 : 0.15));
      if (!on) { next = -9; return; }
      if (home !== wasHome) { wasHome = home; bar = 0; }
      if (next < now - 1) { next = now + 0.35; bar = 0; }   // starting, or back from a hidden tab
      if (next < now + 0.3) { play(bar, next, home); next += BEAT * 4; bar = (bar + 1) % 8; }
    },
  };
}
