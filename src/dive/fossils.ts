/**
 * What is buried in the cut rock, each find copied from one of the owner's photos: a flat-headed fish with wrists, a sea
 * lizard's head, neck and paddle, a bird pressed into a dark slab, trilobites and ribbed ammonites. Few of them, with long
 * bare stretches between, broken and half sunk in the stone: how a real cliff looks, not a display case.
 * Each is drawn flat facing +z, then turned to its face.
 */
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { skin } from './giants';
import type { Kit, P3 } from './kit';
import { BOTTOM, HALF, broken, ground, rng } from './sim';

const BONE = 'e3cfb8', OLD = 'c3a08a', SHELL = 'd8ab83', PIT = '2a1c58', SLAB = '7d6cc0', CHIP = '9a8bd2';
type Draw = (k: Kit) => void | Generator;
const curve = (n: number, f: (t: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** The paler stone a find sits in, chipped away round it by hand: no two edges alike. */
const slab = (k: Kit, w: number, h: number, seed: number, color = SLAB) => {
  const r = rng(seed), n = 19, m = 5, deep = [0.016, 0.022, 0.014, 0.004, -0.03], rim = Array.from({ length: n }, () => 0.88 + 0.2 * r()), pos: number[] = [], v = Array.from({ length: m }, (_, q) => Array.from({ length: n }, (_, i): P3 => { const a = ((i + (q % 2) * 0.5) / n) * Math.PI * 2, d = ((q + 1) / m) * (q > 2 ? rim[i] : 0.9 + 0.2 * r()); return [Math.cos(a) * w * d, Math.sin(a) * h * d, deep[q] + (q < 4 ? (r() - 0.5) * 0.014 : 0)]; }));
  for (let i = 0; i < n; i++) { const l = (i + 1) % n; pos.push(0, 0, 0.016, ...v[0][i], ...v[0][l]); for (let q = 0; q < m - 1; q++) pos.push(...v[q][i], ...v[q + 1][i], ...v[q + 1][l], ...v[q][i], ...v[q + 1][l], ...v[q][l]); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); k.add(g, color, { ao: 0.2 });
};
/** A row of back bones, each with its spike, some knocked out of line. */
const spine = (k: Kit, at: (t: number) => P3, n: number, size: (t: number) => number, seed: number, gaps: number[] = []) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    if (gaps.includes(i)) continue;
    const t = i / (n - 1), [x, y, z] = at(t), [a, b] = at(Math.min(1, t + 0.02)), [c, d] = at(Math.max(0, t - 0.02)), turn = Math.atan2(b - d, a - c) + (r() - 0.5) * 0.24, s = size(t);
    k.ball([s * 0.52, s * 0.62, s * 0.6], i % 3 ? BONE : OLD, { at: [x, y, z], rot: [0, 0, turn], seg: 7 });
    k.box([s * 0.42, s * 1.15, s * 0.4], BONE, { at: [x - Math.sin(turn) * s * 0.95, y + Math.cos(turn) * s * 0.95, z], rot: [0, 0, turn + 0.3], r: s * 0.12 });
  }
};
const rib = (k: Kit, [x, y]: P3, len: number, lean: number, down = -1) => k.tube(curve(4, (u) => [x + lean * Math.sin(u * 1.9) * len, y + down * (0.02 + len * u), 0.012 + 0.03 * Math.sin(u * 3)]), [0.016, 0.019, 0.017, 0.013, 0.006], len > 0.2 ? BONE : OLD, 5);
/** An arm that ends in a fan of finger bones, each finger in pieces. */
const paddle = (k: Kit, x: number, y: number, aim: number, s: number) => {
  const go = (px: number, py: number, a: number, l: number): [number, number] => [px + Math.cos(a) * l * s, py + Math.sin(a) * l * s];
  const bone = (px: number, py: number, a: number, l: number, w: number) => { const [qx, qy] = go(px, py, a, l * 0.9), [mx, my] = go(px, py, a, l * 0.45); k.tube([[px, py, 0.01], [mx, my, 0.016], [qx, qy, 0.01]], [w * s, w * 0.62 * s, w * 0.95 * s], BONE, 6); return go(px, py, a, l); };
  k.ball([0.085 * s, 0.07 * s, 0.03], OLD, { at: [x, y, 0], rot: [0, 0, aim], seg: 8 });
  const [ex, ey] = bone(x, y, aim, 0.24, 0.042);
  for (let f = 0; f < 5; f++) { const a = aim + (f - 2) * 0.2; let [px, py] = go(ex, ey, aim + (f - 2) * 0.62, 0.055); [px, py] = bone(px, py, a * 0.6 + aim * 0.4, 0.11, 0.021); for (let i = 0; i < 4 - (f % 4 === 0 ? 1 : 0); i++) [px, py] = bone(px, py, a + i * 0.05, 0.075 - i * 0.009, 0.0155 - i * 0.002); }
};
const teeth = (k: Kit, from: [number, number], to: [number, number], n: number, l: number, down: boolean) => { for (let i = 0; i < n; i++) if (i % 5 !== 3) { const u = i / (n - 1); k.cone(0.0115, l * (0.8 + 0.35 * ((i * 7) % 3) / 2), 'f6ead6', { at: [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, 0.018], rot: [0, 0, down ? Math.PI : 0], seg: 5 }); } };

/** The fish that was learning to walk: a flat crocodile head, a neck, ribs and a wrist in its fin. */
const walker: Draw = (k) => {
  slab(k, 1.32, 0.5, 31);
  const at = (t: number): P3 => [-0.42 + 1.6 * t, 0.1 + 0.1 * Math.sin(t * 3.4) - 0.13 * t, 0.012];
  spine(k, at, 21, (t) => 0.066 - 0.028 * t, 5, [15, 18]);
  for (let i = 0; i < 13; i++) { const t = 0.08 + i * 0.066, l = (i % 6 === 4 ? 0.12 : 0.27) * (1 - 0.5 * t); rib(k, at(t), l, 0.55); if (i % 4 !== 1) rib(k, [at(t)[0], at(t)[1] + 0.05, 0], l * 0.55, 0.9, 1); }
  k.extrude([[-1.16, -0.03], [-1.13, 0.045], [-0.98, 0.115], [-0.76, 0.2], [-0.56, 0.25], [-0.45, 0.22], [-0.42, 0.1], [-0.44, -0.04], [-0.62, -0.045], [-0.9, -0.05]], 0.03, BONE, 0.022, { rot: [0, 0, 0] });
  k.extrude([[-1.14, -0.085], [-0.8, -0.1], [-0.5, -0.085], [-0.4, -0.05], [-0.4, -0.13], [-0.56, -0.18], [-0.9, -0.165], [-1.12, -0.125]], 0.024, OLD, 0.016);
  teeth(k, [-1.1, -0.066], [-0.68, -0.07], 11, 0.032, true);
  k.ball([0.055, 0.037, 0.03], PIT, { at: [-0.77, 0.108, 0.03], rot: [0, 0, 0.3], seg: 10, ao: 0 }).ball([0.036, 0.022, 0.028], PIT, { at: [-0.66, 0.196, 0.026], rot: [0, 0, 0.3], seg: 9, ao: 0 }).ball([0.018, 0.01, 0.02], PIT, { at: [-1.07, 0.04, 0.034], seg: 7, ao: 0 });
  for (const c of [[[-0.98, 0.09], [-0.9, 0.03], [-0.8, 0.02], [-0.62, 0.03]], [[-0.66, 0.15], [-0.58, 0.08], [-0.6, 0.0]], [[-0.55, 0.22], [-0.52, 0.12], [-0.46, 0.07]]]) k.tube(c.map(([x, y]): P3 => [x, y, 0.036]), c.map((_, i) => (i ? 0.005 : 0.002)), '8d6a6c', 4, { ao: 0 });   // cracks between the skull plates
  k.tube([[-0.4, 0.2, 0.02], [-0.34, 0.04, 0.032], [-0.36, -0.14, 0.02]], [0.03, 0.04, 0.026], BONE, 7);   // shoulder
  paddle(k, -0.33, -0.12, -0.75, 1.0);
};
/** A sea lizard: the long toothed head, what is left of its neck, and one paddle lying loose. */
const lizard: Draw = (k) => {
  k.extrude([[-0.72, -0.02], [-0.68, 0.035], [-0.42, 0.1], [-0.2, 0.17], [-0.06, 0.2], [0.08, 0.15], [0.13, 0.05], [0.1, -0.02], [-0.1, -0.012], [-0.36, -0.03]], 0.05, BONE, 0.02);
  k.extrude([[-0.7, -0.105], [-0.3, -0.1], [0.0, -0.085], [0.17, -0.02], [0.22, -0.09], [0.08, -0.185], [-0.3, -0.175], [-0.66, -0.15]], 0.04, OLD, 0.016);
  teeth(k, [-0.67, -0.06], [-0.2, -0.05], 12, 0.05, true); teeth(k, [-0.64, -0.075], [-0.22, -0.072], 10, 0.042, false);
  k.ball([0.05, 0.045, 0.03], PIT, { at: [-0.1, 0.1, 0.045], seg: 10, ao: 0 }).ball([0.038, 0.05, 0.03], PIT, { at: [0.035, 0.07, 0.045], rot: [0, 0, 0.4], seg: 10, ao: 0 }).ball([0.075, 0.012, 0.03], PIT, { at: [-0.36, 0.055, 0.04], rot: [0, 0, 0.22], seg: 9, ao: 0 });
  const at = (t: number): P3 => [0.2 + 0.68 * t, 0.06 + 0.19 * Math.sin(t * 1.9), 0.012];
  spine(k, at, 11, (t) => 0.068 - 0.012 * t, 8, [8]);
  for (const [t, l] of [[0.45, 0.13], [0.6, 0.2], [0.72, 0.27], [0.86, 0.24], [0.98, 0.3]]) rib(k, at(t), l, 0.75);
  paddle(k, 0.74, -0.2, -0.35, 0.92);
};
/** Pressed flat, wings out, its feathers still a dark shadow in the stone. */
const bird: Draw = (k) => {
  slab(k, 0.5, 0.6, 12, CHIP);
  const RED = 'e08a5c', shadow: [number, number][] = [[0.1, 0.5], [0.19, 0.44], [0.12, 0.33], [0.11, 0.22], [0.29, 0.25], [0.38, 0.1], [0.36, -0.12], [0.25, -0.37], [0.17, -0.42], [0.13, -0.24], [0.05, -0.16], [-0.01, -0.3], [-0.06, -0.17], [-0.15, -0.2], [-0.2, -0.38], [-0.28, -0.36], [-0.38, -0.1], [-0.38, 0.1], [-0.29, 0.25], [-0.1, 0.22], [-0.07, 0.34], [-0.02, 0.46]];
  k.extrude(shadow, 0.012, '35286e', 0.006, { at: [0, 0, 0.018] });
  const b = (pts: [number, number][], w: number) => k.tube(pts.map(([x, y]): P3 => [x, y, 0.034]), pts.map((_, i) => w * (i % 2 ? 0.75 : 1)), RED, 5, { ao: 0 });
  k.ball([0.05, 0.034, 0.024], RED, { at: [0.07, 0.4, 0.034], rot: [0, 0, 0.75], seg: 9 }).cone(0.024, 0.13, RED, { at: [0.135, 0.465, 0.034], rot: [0, 0, -0.82], seg: 6 }).ball(0.012, PIT, { at: [0.078, 0.413, 0.056], seg: 6, ao: 0 });
  b([[0.045, 0.37], [0.0, 0.3], [0.01, 0.2]], 0.015); k.ball([0.05, 0.13, 0.03], RED, { at: [0.0, 0.08, 0.03], seg: 9 }).ball([0.032, 0.06, 0.024], RED, { at: [-0.005, -0.09, 0.03], seg: 8 });
  for (const s of [-1, 1]) {
    b([[s * 0.03, 0.17], [s * 0.1, 0.05], [s * 0.15, 0.04]], 0.014); b([[s * 0.15, 0.04], [s * 0.22, 0.12], [s * 0.27, 0.2]], 0.011); b([[s * 0.16, 0.025], [s * 0.24, 0.11], [s * 0.285, 0.185]], 0.008); b([[s * 0.28, 0.19], [s * 0.34, 0.13], [s * 0.37, 0.05]], 0.009);
    for (let i = 0; i < 4; i++) b([[s * 0.04, 0.13 - i * 0.045], [s * 0.085, 0.095 - i * 0.045], [s * 0.06, 0.05 - i * 0.045]], 0.0055);
    b([[s * 0.02, -0.11], [s * 0.115, -0.12 - 0.02 * s]], 0.013); b([[s * 0.115, -0.12 - 0.02 * s], [s * 0.12, -0.25], [s * 0.1, -0.37]], 0.011); for (const f of [-1, 0, 1]) b([[s * 0.1, -0.37], [s * 0.1 + f * 0.04, -0.43]], 0.007);
  }
};
/** A ribbed coil. `fine` is for the big one: the small ones in a heap need far fewer points. */
const coil = (k: Kit, x: number, y: number, s: number, turn: number, tint: string, n: number, sides: number, flip = 1) => {
  const at = (t: number) => { const a = t * 2.7 * Math.PI * 2, r = 0.042 * Math.exp(a * 0.108); return [r * Math.cos(a + turn) * flip, r * Math.sin(a + turn), r]; };
  k.ball([0.15 * s, 0.15 * s, 0.03 * s], OLD, { at: [x, y, 0], seg: 10 });
  const dark = new Color('#' + tint).multiplyScalar(0.62).getHexString();
  skin(k, Array.from({ length: n + 1 }, (_, i) => { const [a, b, r] = at(i / n), w = r * s * (i === n ? 0.12 : 0.345) * (i % 2 ? 1.03 : 0.93), c = a / r, d = b / r; return Array.from({ length: sides }, (_, q): P3 => { const e = (q / sides) * Math.PI * 2, o = Math.cos(e) * w; return [x + a * s + c * o, y + b * s + d * o, 0.026 * s + Math.sin(e) * w * 0.8]; }); }), (i) => (i % 2 ? tint : dark));
};
const ammonite: Draw = (k) => { slab(k, 0.44, 0.4, 44); coil(k, 0, 0, 1.15, 0.5, SHELL, 150, 8); };
/** A heap of them that settled together in one hollow. */
const heap: Draw = function* (k) {
  slab(k, 0.72, 0.46, 3);
  const r = rng(21), put: number[][] = [];
  for (let t = 0; t < 1500 && put.length < 24; t++) {
    const s = put.length < 5 ? 0.6 + r() * 0.2 : 0.24 + r() * 0.26, a = r() * 6.3, d = Math.sqrt(r()) * 0.84, x = Math.cos(a) * 0.62 * d, y = Math.sin(a) * 0.38 * d;
    if (put.some(([p, q, o]) => Math.hypot(p - x, q - y) < (o + s) * 0.19)) continue;
    yield; put.push([x, y, s]); coil(k, x, y, s, r() * 6.3, ['e6c79a', SHELL, 'cfa27c', 'ead3b0'][put.length % 4], s > 0.5 ? 96 : 60, 5, r() < 0.5 ? 1 : -1);
  }
};
/** Three long lobes, a rib for every segment, and a broad head shield with two eyes. */
const bug = (k: Kit, x: number, y: number, turn: number, s: number, n: number) => {
  const c = Math.cos(turn), q = Math.sin(turn), at = (a: number, b: number, z: number): P3 => [x + (a * c - b * q) * s, y + (a * q + b * c) * s, z * s];
  k.ball([0.2 * s, 0.34 * s, 0.03 * s], 'a5806f', { at: at(0, -0.02, 0), rot: [0, 0, turn], seg: 12 });
  for (let i = 0; i < n; i++) {
    const u = i / 12, b = 0.12 - u * 0.44, w = 0.2 * Math.sqrt(1 - (u * 0.86) ** 2);
    k.ball([0.05 * (1 - 0.6 * u) * s, 0.021 * s, 0.05 * s], BONE, { at: at(0, b, 0.018), rot: [0, 0, turn], seg: 7 });
    for (const e of [-1, 1]) k.tube([at(e * 0.05 * (1 - 0.5 * u), b, 0.028), at(e * w * 0.72, b - 0.012, 0.045), at(e * w * 1.05, b - 0.055, 0.004)], [0.013 * s, 0.0155 * s, 0.007 * s], i % 2 ? SHELL : BONE, 5);
  }
  k.ball([0.215 * s, 0.125 * s, 0.05 * s], SHELL, { at: at(0, 0.2, 0), rot: [0, 0, turn], seg: 14 }).ball([0.062 * s, 0.1 * s, 0.075 * s], BONE, { at: at(0, 0.2, 0.012), rot: [0, 0, turn], seg: 10 });
  for (const e of [-1, 1]) k.ball([0.028 * s, 0.036 * s, 0.03 * s], PIT, { at: at(e * 0.115, 0.2, 0.045), rot: [0, 0, turn + e * 0.4], seg: 8, ao: 0 });
};
const trilobites: Draw = (k) => { slab(k, 0.62, 0.34, 9); bug(k, -0.24, 0.0, 1.15, 0.8, 12); bug(k, 0.3, 0.02, 0.62, 0.72, 9); };
/** The joke, for whoever turns it all the way round. */
const controller: Draw = (k) => {
  k.box([0.62, 0.27, 0.09], 'cdbcc0', { r: 0.03 }).box([0.12, 0.04, 0.03], PIT, { at: [-0.17, 0, 0.045], r: 0.006 }).box([0.04, 0.12, 0.03], PIT, { at: [-0.17, 0, 0.045], r: 0.006 });
  for (const x of [0.1, 0.19]) k.cyl(0.033, 0.033, 0.03, 'c4525f', { at: [x, 0, 0.045], rot: [Math.PI / 2, 0, 0], seg: 14 });
};

/** face: which side; u: along it; y: height; turn: roll in the rock; s: size; w, h: room it needs. */
const FINDS: [Draw, 'x+' | 'x-' | 'z+' | 'z-', number, number, number, number, number, number][] = [
  [walker, 'z-', -0.75, -4.0, -0.09, 1.35, 1.45, 0.6], [bird, 'z-', -1.7, -1.75, 0.2, 0.95, 0.45, 0.5], [controller, 'z-', 1.95, -5.62, 0.24, 0.62, 0.22, 0.13],
  [heap, 'x-', -0.7, -4.35, 0.12, 1.25, 0.75, 0.5], [ammonite, 'x-', -1.55, -1.7, 0.1, 1.15, 0.42, 0.4],
  [trilobites, 'z+', 1.35, -5.68, -0.07, 0.86, 0.45, 0.26], [ammonite, 'z+', -1.75, -5.74, 1.7, 0.6, 0.22, 0.2],
  [lizard, 'x+', 0.1, -5.62, 0.05, 1.0, 0.75, 0.32],
];

export function* fossils(k: Kit) {
  k.dry = true;
  for (const [draw, face, u, y, turn, s, w, h] of FINDS) {
    // Lies flat on the rock wherever the break has left it: the way the rock faces is read from a wide patch round the spot.
    const f = face[1] === '+' ? HALF : -HALF, on = (du: number, dy: number) => new Vector3(...(face[0] === 'z' ? broken(u + du, y + dy, f) : broken(f, y + dy, u + du)));
    const wide = [on(w * 0.8, 0), on(-w * 0.8, 0), on(0, h * 0.8), on(0, -h * 0.8)], n = wide[0].clone().sub(wide[1]).cross(wide[2].clone().sub(wide[3])).normalize(); if ((face[0] === 'z' ? n.z : n.x) * f < 0) n.negate();
    const p = on(0, 0); p.addScaledVector(n, 0.02 + wide.reduce((m, q) => m + q.sub(p).dot(n), 0) / 5); const at: P3 = [p.x, p.y, p.z];
    yield; yield* k.grow(at, function* () { yield* draw(k) ?? []; }, { yaw: Math.atan2(n.x, n.z), tilt: [Math.asin(-n.y), 0, turn], scale: s * 0.8, box: false });
  }
  k.dry = false;
}

/** For the self-check: every find has to lie inside the rock, not poke into the water. */
export const buried = () => FINDS.every(([, face, u, y, , , w, h]) => [-w, 0, w].every((d) => {
  const p = u + d, f = face[1] === '+' ? HALF : -HALF, top = face[0] === 'z' ? ground(p, f) : ground(f, p);
  const ok = Math.abs(p) < HALF && y + h < top && y - h > BOTTOM;
  if (!ok) console.log(face, u, y, 'pokes out', { p, top });
  return ok;
}));
