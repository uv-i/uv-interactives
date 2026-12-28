/**
 * How the animals behind the pages behave. Pure numbers, no drawing (that is Swim.tsx). Check: node src/shared/ui/life.check.mjs
 * Speeds are pixels a second and follow the real animals' order: a whale glides, a shark cruises, small fish dart and stop.
 */
export type Kind = 'golden' | 'banner' | 'sweetlips' | 'turtle' | 'whale' | 'shark' | 'hammerhead' | 'jelly' | 'spotjelly';
interface Way {
  cruise: number;             // usual speed
  beat: number;               // tail beats at that speed, radians a second
  turn: number;               // seconds between turning round by itself, on average. 0 = only once it has left the page
  quick: number;              // how fast it can change direction
  band: [number, number];     // where it lives: share of the page's depth
}
export const WAYS: Record<Exclude<Kind, 'jelly' | 'spotjelly'>, Way> = {
  golden: { cruise: 58, beat: 9, turn: 7, quick: 5, band: [0.03, 0.1] }, sweetlips: { cruise: 74, beat: 10, turn: 13, quick: 4.5, band: [0.4, 0.53] }, banner: { cruise: 30, beat: 6, turn: 6, quick: 4, band: [0.6, 0.71] },
  turtle: { cruise: 40, beat: 2.1, turn: 38, quick: 0.9, band: [0.035, 0.24] }, whale: { cruise: 36, beat: 1.25, turn: 0, quick: 0.3, band: [0.27, 0.38] },
  shark: { cruise: 92, beat: 3.8, turn: 26, quick: 1.6, band: [0.44, 0.64] }, hammerhead: { cruise: 66, beat: 3, turn: 17, quick: 1.3, band: [0.72, 0.83] },
};
/** Each entry swims together; the first one leads. */
export const LIFE: { kind: Kind; w: number[]; home?: number; band?: [number, number] }[] = [
  { kind: 'golden', w: [62, 46, 54] }, { kind: 'turtle', w: [170] }, { kind: 'whale', w: [420] }, { kind: 'sweetlips', w: [74, 64, 72, 60, 66] }, { kind: 'shark', w: [300] },
  { kind: 'banner', w: [60, 50, 56] }, { kind: 'hammerhead', w: [290] },
  { kind: 'jelly', w: [74], home: 0.9, band: [0.66, 0.84] }, { kind: 'spotjelly', w: [62], home: 0.05, band: [0.68, 0.86] }, { kind: 'jelly', w: [58], home: 0.74, band: [0.74, 0.9] },
];
export interface Animal {
  kind: Kind; w: number; lead: Animal | null; x: number; y: number; vx: number; vy: number;
  dir: number; face: number; tilt: number;       // face: 1 = right, -1 = left, passing through 0 as it turns round
  beat: number; push: number;                    // push: how hard it is working, 0 gliding .. 1.6 flat out
  goal: number; think: number; fear: number; seed: number; off: [number, number]; home: number; band: [number, number]; rest: boolean;
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), hunter = (k: Kind) => k === 'shark' || k === 'hammerhead';
const isJelly = (k: Kind): k is 'jelly' | 'spotjelly' => k === 'jelly' || k === 'spotjelly';

/** How far a jellyfish's bell is closed at a point in its beat (one beat = 1): a quick squeeze, a slow opening, a short rest. */
export const closed = (beat: number) => { const u = beat - Math.floor(beat); return u < 0.24 ? Math.sin((u / 0.24) * Math.PI / 2) ** 2 : u < 0.8 ? Math.cos(((u - 0.24) / 0.56) * Math.PI / 2) ** 2 : 0; };

export function spawn(W: number, H: number, rnd = Math.random): Animal[] {
  return LIFE.flatMap(({ kind, w, home = 0.5, band }) => {
    const b = band ?? WAYS[kind as keyof typeof WAYS].band, dir = rnd() < 0.5 ? -1 : 1, x = isJelly(kind) ? home * W : rnd() * W, y = (b[0] + rnd() * (b[1] - b[0])) * H; let lead: Animal | null = null;
    return w.map((width, i): Animal => {
      const off: [number, number] = i ? [-(0.7 + 0.55 * i) * w[0] * (0.8 + rnd() * 0.4), (i % 2 ? 1 : -1) * w[0] * (0.35 + 0.18 * i)] : [0, 0];   // behind the leader and to alternate sides
      const a: Animal = { kind, w: width, lead, x: x + off[0] * dir, y: y + off[1], vx: 0, vy: 0, dir, face: dir, tilt: 0, beat: rnd() * 6, push: 1, goal: y, think: rnd() * 6, fear: 0, seed: rnd() * 100, off, home, band: b, rest: false };
      lead ??= a; return a;
    });
  });
}

function drift(a: Animal, W: number, H: number, dt: number, t: number) {   // a jellyfish: it only goes anywhere because the bell pushes water out
  const top = a.band[0] * H, low = a.band[1] * H;
  if (a.y < top) a.rest = true; else if (a.y > low) a.rest = false;        // high enough: stops working, opens and sinks
  const was = closed(a.beat); a.beat += dt / ((a.kind === 'jelly' ? 2.7 : 2) * (a.rest ? 2.4 : 1)); const now = closed(a.beat);
  a.push += ((a.rest ? 0.35 : 1) - a.push) * Math.min(1, dt);
  const kick = Math.max(0, now - was) * 88 * a.push, lean = clamp((a.home * W - a.x) / (0.16 * W + 60), -1, 1) * 0.35 + 0.22 * Math.sin(t * 0.13 + a.seed);
  a.tilt += (lean - a.tilt) * Math.min(1, dt * 0.5);
  a.vx += kick * Math.sin(a.tilt); a.vy -= kick * Math.cos(a.tilt);
  const drag = Math.exp(-dt * 1.15); a.vx *= drag; a.vy = a.vy * drag + 9 * dt;   // sinks slowly between squeezes
  a.x += a.vx * dt; a.y += a.vy * dt;
}

export function step(all: Animal[], W: number, H: number, dt: number, t: number, rnd = Math.random) {
  for (const a of all) {
    if (isJelly(a.kind)) { drift(a, W, H, dt, t); continue; }
    const way = WAYS[a.kind], fish = a.w < 100; let vx: number, vy: number;
    if (a.lead) {   // stays with the leader, each a little late and a little off its place, so a school bends as it turns
      const l = a.lead, px = l.x + a.off[0] * l.dir + 10 * Math.sin(t * 0.7 + a.seed), py = l.y + a.off[1] + 7 * Math.sin(t * 0.9 + a.seed * 2);
      a.fear = l.fear; vx = clamp(l.vx * 0.75 + (px - a.x) * 1.1, -way.cruise * 3.2, way.cruise * 3.2); vy = clamp((py - a.y) * 1.2, -45, 45);
      if (Math.abs(px - a.x) > W && (a.x < -a.w || a.x > W + a.w)) { a.x = px; a.y = py; }   // the leader came back in from the other side
    } else {
      a.think -= dt; a.fear = Math.max(0, a.fear - dt * 0.55);
      const edge = fish ? a.w * 6 : a.w * 1.1 + 40;   // room for the whole school
      if ((a.dir > 0 && a.x > W + edge) || (a.dir < 0 && a.x < -edge)) {   // gone: comes back later, from either side, at another depth
        if (rnd() < 0.5) a.x = a.dir > 0 ? -edge : W + edge; else a.dir *= -1;
        a.x += -a.dir * rnd() * a.w * 1.2; a.face = a.dir; a.vx = a.dir * way.cruise; a.goal = (way.band[0] + rnd() * (way.band[1] - way.band[0])) * H; a.y = a.goal;
      } else if (a.think < 0) {
        a.goal = (way.band[0] + rnd() * (way.band[1] - way.band[0])) * H; a.think = (way.turn || 14) * (0.5 + rnd());
        if (way.turn && a.x > W * 0.12 && a.x < W * 0.88) a.dir *= -1;
      }
      let go = 1;
      if (fish) {
        go = 0.35 + 1.15 * Math.max(0, Math.sin(t * 1.25 + a.seed)) ** 1.5;   // darts, then glides
        for (const h of all) if (hunter(h.kind) && Math.abs(h.y - a.y) < 190 && Math.abs(h.x - a.x) < 330) { if (a.fear < 0.3) a.dir = Math.sign(a.x - h.x) || 1; a.fear = 1; a.goal = a.y + Math.sign(a.y - h.y || 1) * 90; a.think = 3; }
        go += 2 * a.fear;
      } else if (a.kind === 'turtle') go = 0.45 + 1.2 * Math.max(0, Math.cos(a.beat));               // surges on each down stroke
      else if (a.kind === 'whale') go = 0.75 + 0.45 * Math.max(0, Math.sin(t * 0.35 + a.seed));       // a few strokes, then a long glide
      else { go = 0.85 + 0.25 * Math.sin(t * 0.4 + a.seed); if (a.kind === 'shark') for (const f of all) if (f.w < 100 && !f.lead && f.fear > 0.5 && Math.abs(f.y - a.y) < 220) go = 1.7; }   // a rush at the school
      vx = a.dir * way.cruise * go; vy = clamp((a.goal - a.y) / 120, -1, 1) * Math.abs(a.vx) * (fish ? 0.4 : 0.24);   // it can only climb by swimming
    }
    const ease = Math.min(1, dt * way.quick * (1 + 2 * a.fear)); a.vx += (vx - a.vx) * ease; a.vy += (vy - a.vy) * Math.min(1, dt * 3);
    a.x += a.vx * dt; a.y = Math.max(28 + a.w * 0.3, a.y + a.vy * dt);   // never above the waterline
    const speed = Math.hypot(a.vx, a.vy) / way.cruise; if (Math.abs(a.vx) > 5) a.face += (Math.sign(a.vx) - a.face) * Math.min(1, dt * way.quick * 1.7);
    a.push = clamp(0.25 + 0.75 * speed, 0.3, 1.6);
    a.beat += dt * way.beat * (a.kind === 'turtle' ? (Math.cos(a.beat) > 0 ? 1.25 : 0.7) : 0.3 + 0.7 * Math.min(2.2, speed));   // the tail works as hard as the animal moves
    a.tilt += (clamp(Math.atan2(a.vy, Math.abs(a.vx) + 12), -0.45, 0.45) - a.tilt) * Math.min(1, dt * 3);
  }
}
