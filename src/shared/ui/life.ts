/**
 * How the animals behind the pages behave, in three dimensions. Pure numbers, no drawing (that is shoal.ts). Check: node src/shared/ui/life.check.mjs
 * One unit is 100 px where the page itself is (z = 0). The surface is y = 0, down is negative, +z comes toward you.
 * Nothing slides: an animal only goes where its nose points, and its tail beats as often as that speed needs (one beat carries it about 0.65 of its length).
 */
export type Fish = 'golden' | 'sweetlips' | 'banner';
export type Jelly = 'jelly' | 'spotjelly';
export type Kind = Fish | Jelly | 'turtle' | 'whale' | 'shark' | 'hammerhead';
interface Way {
  size: number;               // scale of the model
  long: number;               // its length, in units
  cruise: number;             // units a second
  turn: number;               // tightest turn, radians a second
  quick: number;              // how fast it changes its mind
  climb: number;              // steepest it swims
  z: [number, number];        // how far behind the page it goes, and how near it comes
  band: [number, number];     // depth it keeps to, as a share of the page
}
export const WAYS: Record<Exclude<Kind, Jelly>, Way> = {
  golden: { size: 1.25, long: 0.58, cruise: 0.62, turn: 2.2, quick: 4, climb: 0.4, z: [-7, 2.5], band: [0, 1] },
  sweetlips: { size: 1.4, long: 0.65, cruise: 0.95, turn: 1.8, quick: 4, climb: 0.35, z: [-8, 2.5], band: [0, 1] },
  banner: { size: 1.25, long: 0.52, cruise: 0.38, turn: 1.6, quick: 3, climb: 0.35, z: [-5, 2.5], band: [0, 1] },
  turtle: { size: 2.7, long: 1.7, cruise: 0.5, turn: 0.42, quick: 1, climb: 0.4, z: [-7, 2], band: [0, 0.55] },
  whale: { size: 3.6, long: 6.4, cruise: 0.8, turn: 0.17, quick: 0.35, climb: 0.22, z: [-15, -7], band: [0.1, 0.85] },
  shark: { size: 1.9, long: 3.3, cruise: 1.15, turn: 0.55, quick: 1.3, climb: 0.22, z: [-9, 1], band: [0.1, 0.95] },
  hammerhead: { size: 1.7, long: 3, cruise: 0.85, turn: 0.6, quick: 1.2, climb: 0.2, z: [-9, 0.5], band: [0.45, 1] },
};
export const JELLY_SIZE = 2.4;
export interface Animal {
  kind: Kind; school: number; size: number; long: number;
  x: number; y: number; z: number; yaw: number; pitch: number; roll: number; rate: number; lift: number; speed: number;
  beat: number; push: number;                   // where it is in its tail beat, and how hard it is working: 0 gliding .. 1.6 flat out
  to: [number, number, number]; think: number; fear: number; seed: number;
  vx: number; vy: number; vz: number; lean: [number, number]; rest: boolean;   // jellyfish
}
/** What the camera sees: half the page's width at the page itself, the page's height, and the height being looked at. All in units. */
export interface Sea { half: number; deep: number; eye: number }
export const EYE = 12;   // how far in front of the page the camera is
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const isJelly = (k: Kind): k is Jelly => k === 'jelly' || k === 'spotjelly';
export const isFish = (k: Kind): k is Fish => k === 'golden' || k === 'sweetlips' || k === 'banner';
const wide = (s: Sea, z: number) => (s.half * (EYE - z)) / EYE, top = (z: number, long: number) => -(0.7 + long * 0.25 + 0.4 * Math.max(0, z));

/** How far a jellyfish's bell is closed at a point in its beat (one beat = 1): a quick squeeze, a slow opening, a short rest. shoal.ts has the same in GLSL. */
export const closed = (beat: number) => { const u = beat - Math.floor(beat); return u < 0.24 ? Math.sin((u / 0.24) * Math.PI / 2) ** 2 : u < 0.8 ? Math.cos(((u - 0.24) / 0.56) * Math.PI / 2) ** 2 : 0; };

/** Somewhere new to go. The big ones like to come past where you are reading. */
function choose(a: Animal, s: Sea, rnd: () => number) {
  const w = WAYS[a.kind as keyof typeof WAYS], z = mix(w.z[0], w.z[1], rnd()), hi = -w.band[0] * s.deep, lo = -w.band[1] * s.deep;
  a.to = [(rnd() * 2 - 1) * (wide(s, z) + a.long * 0.8), Math.min(top(z, a.long), clamp(!isFish(a.kind) && rnd() < 0.7 ? s.eye + (rnd() - 0.5) * 6 : mix(lo, hi, rnd()), lo + 1.2, hi)), z];
  if (isFish(a.kind)) a.to[1] = clamp(a.y + (rnd() - 0.5) * 5, -s.deep + 1.2, top(z, 1.5));   // a school keeps to its own stretch of water
  a.think = isFish(a.kind) ? 5 + rnd() * 8 : 14 + rnd() * 14;
}

export function spawn(s: Sea, rnd = Math.random): Animal[] {
  const all: Animal[] = []; let school = 0;
  const put = (kind: Kind, x: number, y: number, z: number, size: number, long: number, yaw = rnd() * 6.28): Animal => { const a: Animal = { kind, school, size, long, x, y, z, yaw, pitch: 0, roll: 0, rate: 0, lift: 0, speed: 0.4, beat: rnd() * 6, push: 1, to: [x, y, z], think: 0, fear: 0, seed: rnd() * 100, vx: 0, vy: 0, vz: 0, lean: [0, 0], rest: false }; all.push(a); return a; };
  const n = clamp(Math.round(s.deep / 8), 2, 7);   // a longer page is a deeper sea, with more schools in it
  for (let i = 0; i < n; i++) {
    const kind = (['golden', 'sweetlips', 'banner'] as const)[i % 3], w = WAYS[kind], y = Math.min(-1.8, -s.deep * ((i + 0.35 + 0.3 * rnd()) / n)), x = (rnd() * 2 - 1) * s.half, yaw = rnd() < 0.5 ? 0 : Math.PI;
    for (let j = 0, m = kind === 'sweetlips' ? 13 : kind === 'golden' ? 8 : 7; j < m; j++) { const k = 0.8 + 0.4 * rnd(); put(kind, x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 1.2, -2 + (rnd() - 0.5) * 3, w.size * k, w.long * k, yaw); }
    school++;
  }
  for (const kind of ['turtle', 'whale', 'shark', 'hammerhead'] as const) { const w = WAYS[kind], z = mix(w.z[0], w.z[1], 0.4 + 0.4 * rnd()); put(kind, (rnd() * 2 - 1) * wide(s, z), Math.min(top(z, w.long), -s.deep * mix(w.band[0], w.band[1], rnd())), z, w.size, w.long, rnd() < 0.5 ? 0.3 : Math.PI - 0.3); school++; }
  for (let i = 0; i < clamp(Math.round(s.deep / 6), 3, 7); i++) { const z = [-1.5, -5, 0.8, -8][i % 4], k = 0.7 + 0.5 * rnd(), side = i % 2 ? 1 : -1; const a = put(i % 2 ? 'spotjelly' : 'jelly', side * wide(s, z) * (0.45 + 0.5 * rnd()), Math.max(-s.deep + 3, -s.deep * (0.45 + 0.5 * rnd())), z, JELLY_SIZE * k, 0.9 * k); a.to = [a.x, a.y, z]; school++; }
  return all;
}

/** A jellyfish goes nowhere but by squeezing: the bell throws water out behind, it shoots forward, then slows, opens and sinks. */
function drift(a: Animal, s: Sea, dt: number, t: number) {
  if (a.y > Math.min(top(a.z, 1), a.to[1] + 1.6)) a.rest = true; else if (a.y < Math.max(-s.deep + 2.4, a.to[1] - 1.2)) a.rest = false;   // high enough: stops working and sinks
  const was = closed(a.beat); a.beat += dt / ((a.kind === 'jelly' ? 2.6 : 1.9) * (a.rest ? 1.6 : 1)); const now = closed(a.beat); a.push += ((a.rest ? 0.4 : 1) - a.push) * Math.min(1, dt);
  const kick = Math.max(0, now - was) * 1.35 * a.push, home = clamp((a.to[0] - a.x) / 2.5, -1, 1), k = Math.min(1, dt * 0.6);
  a.lean[0] += (home * 0.4 + 0.42 * Math.sin(t * 0.17 + a.seed) - a.lean[0]) * k; a.lean[1] += (clamp((a.to[2] - a.z) / 2.5, -1, 1) * 0.4 + 0.42 * Math.cos(t * 0.13 + a.seed * 2) - a.lean[1]) * k;
  const l = Math.hypot(a.lean[0], 1, a.lean[1]); a.vx += (kick * a.lean[0]) / l; a.vy += kick / l; a.vz += (kick * a.lean[1]) / l;
  const drag = Math.exp(-dt * 1.2); a.vx *= drag; a.vy = a.vy * drag - 0.2 * dt; a.vz *= drag; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
}

export function step(all: Animal[], s: Sea, dt: number, t: number, rnd = Math.random) {
  const mid = new Map<number, number[]>();   // the middle of each school and which way it is going
  for (const a of all) if (isFish(a.kind)) { const m = mid.get(a.school) ?? [0, 0, 0, 0, 0, 0, 0]; m[0] += a.x; m[1] += a.y; m[2] += a.z; m[3] += Math.cos(a.yaw); m[4] += Math.sin(a.yaw); m[5]++; m[6] = Math.max(m[6], a.fear); mid.set(a.school, m); }
  const goal = new Map<number, Animal>();
  for (const a of all) {
    if (isJelly(a.kind)) { drift(a, s, dt, t); continue; }
    const w = WAYS[a.kind], fish = isFish(a.kind), lead = goal.get(a.school) ?? a; goal.set(a.school, lead);
    if (lead === a && ((a.think -= dt) < 0 || Math.hypot(a.to[0] - a.x, a.to[1] - a.y, a.to[2] - a.z) < Math.max(1, w.long * 0.6))) choose(a, s, rnd);
    let dx = lead.to[0] - a.x, dy = lead.to[1] - a.y, dz = lead.to[2] - a.z, l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    a.fear = Math.max(0, a.fear - dt * 0.6); let go: number;
    if (fish) {
      // A school has no conductor: each fish keeps off its neighbours, points the way they point and stays near the middle.
      const m = mid.get(a.school)!, n = m[5], cx = m[0] / n - a.x, cy = m[1] / n - a.y, cz = m[2] / n - a.z, far = Math.hypot(cx, cy, cz) || 1, pull = Math.max(0, far - 0.55) * 1.1;
      dx = dx * 0.75 + (m[3] / n) * 0.7 + (cx / far) * pull; dy = dy * 0.5 + (cy / far) * pull; dz = dz * 0.6 + (m[4] / n) * 0.7 + (cz / far) * pull;
      for (const o of all) {
        if (o === a) continue; const ex = a.x - o.x, ey = a.y - o.y, ez = a.z - o.z, d = Math.hypot(ex, ey, ez) || 1e-3;
        if (o.school === a.school) { const room = a.long * 1.05; if (d < room) { const k = (1.8 * (room - d)) / room / d; dx += ex * k; dy += ey * k * 1.4; dz += ez * k; } if (d < 1.2 && o.fear > 0.75 && a.fear < 0.5) a.fear = 0.9; }   // panic passes from one to the next
        else if ((o.kind === 'shark' || o.kind === 'hammerhead') && d < 2.9) { a.fear = 1; dx += (ex / d) * 4; dy += (ey / d) * 2.5; dz += (ez / d) * 4; }
        else if (o.long > 1.2 && d < o.long * 0.6) { dx += ex / d; dy += ey / d; dz += ez / d; }
      }
      const kick = Math.max(0, Math.sin(t * (a.kind === 'banner' ? 1.5 : 2.4) + a.seed)); a.push += (0.25 + 0.85 * kick + 0.5 * a.fear - a.push) * Math.min(1, dt * 6);   // a few beats, then a glide
      go = 0.45 + 0.8 * a.push + 1.3 * a.fear + clamp(far - 1.4, 0, 0.6);
    } else {
      for (const o of all) if (o !== a && !isFish(o.kind)) { const ex = a.x - o.x, ey = a.y - o.y, ez = a.z - o.z, d = Math.hypot(ex, ey, ez) || 1e-3, room = (a.long + o.long) * 0.62; if (d < room) { const k = (2 * (room - d)) / room / d; dx += ex * k; dy += ey * k; dz += ez * k; } }   // big bodies give way
      if (a.kind === 'turtle') { const down = Math.cos(a.beat); a.push = 0.6 + 0.4 * Math.max(0, down); go = 0.55 + 1.1 * Math.max(0, down); }                                    // surges on each down stroke
      else if (a.kind === 'whale') { a.push = 0.25 + 0.75 * clamp(0.5 + 1.6 * Math.sin(t * 0.3 + a.seed), 0, 1); go = 0.7 + 0.45 * a.push; }                                      // some strokes, then a long glide
      else { let hunt = 0; if (a.kind === 'shark') for (const o of all) if (isFish(o.kind) && o.fear > 0.8 && Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z) < 3.4) hunt = 1; a.fear = Math.max(a.fear, hunt); a.push = 0.75 + 0.2 * Math.sin(t * 0.4 + a.seed) + 0.6 * a.fear; go = 0.8 + 0.2 * a.push + 0.7 * a.fear; }
    }
    const roof = top(a.z, a.long); if (a.y > roof - 0.6) dy = Math.min(dy, (roof - a.y) * 0.8 - 0.1); if (a.y < -s.deep + 1) dy = Math.max(dy, 0.3);   // the surface and the sea floor
    if (a.z > w.z[1]) dz -= 2 * (a.z - w.z[1]); if (a.z < w.z[0]) dz += 2 * (w.z[0] - a.z);
    a.speed += (w.cruise * go - a.speed) * Math.min(1, dt * (fish ? 3.5 : a.kind === 'turtle' ? 2 : 0.8));
    const flat = Math.hypot(dx, dz) || 1e-3, nerve = 1 + 2.2 * a.fear * (fish ? 1 : 0.2); let off = Math.atan2(dz, dx) - a.yaw; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    a.rate += (clamp(off * 1.6, -w.turn * nerve, w.turn * nerve) - a.rate) * Math.min(1, dt * w.quick * nerve); a.yaw += a.rate * dt;
    a.lift += (clamp((clamp(Math.atan2(dy, flat), -w.climb, w.climb) - a.pitch) * 1.5, -w.turn, w.turn) - a.lift) * Math.min(1, dt * w.quick * 1.5); a.pitch += a.lift * dt;
    a.roll += (clamp(a.rate * (a.kind === 'whale' ? 2.6 : a.kind === 'turtle' ? 1.3 : fish ? 0.12 : 0.55), -0.6, 0.6) - a.roll) * Math.min(1, dt * 1.5);   // leans into the turn
    const c = Math.cos(a.pitch); a.x += Math.cos(a.yaw) * c * a.speed * dt; a.y += Math.sin(a.pitch) * a.speed * dt; a.z += Math.sin(a.yaw) * c * a.speed * dt;
    a.beat += a.kind === 'turtle' ? dt * (Math.cos(a.beat) > 0 ? 2.6 : 1.5) : dt * ((6.28 * a.speed) / (0.65 * a.long)) * (0.45 + 0.55 * Math.min(1, a.push));
  }
}
