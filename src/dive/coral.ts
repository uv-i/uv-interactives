/**
 * The reef, from the owner's photos: staghorn with pale tips, table coral, stacked plates, a red sea fan with orange veins,
 * sea rods, anemones, brain coral, cauliflower coral and a red sponge. Each fits a footprint about 0.25 round, standing on y = 0.
 * There are a hundred of these: keep one under 4000 points.
 */
import { Color, Vector3 } from 'three';
import { skin } from './giants';
import type { Kit, P3 } from './kit';

type Rand = () => number;
const mix = (a: string, b: string, t: number) => new Color('#' + a).lerp(new Color('#' + b), t).getHexString();
const pick = <T,>(r: Rand, a: T[]) => a[Math.floor(r() * a.length)], span = (r: Rand, a: number, b: number) => a + r() * (b - a);
/** Loops round the upright axis: [radius, height], with its own wobble per angle. */
const turned = (k: Kit, rows: [number, number][], N: number, wob: (a: number, i: number) => number, paint: (i: number, j: number) => string, at: P3 = [0, 0, 0], tilt: [number, number] = [0, 0]) =>
  skin(k, rows.map(([r, y], i) => Array.from({ length: N }, (_, j): P3 => { const a = (j / N) * Math.PI * 2, q = r * wob(a, i), x = Math.cos(a) * q, z = Math.sin(a) * q; return [at[0] + x, at[1] + y + x * tilt[0] + z * tilt[1], at[2] + z]; })), paint);

/** A thicket of antlers, each finger ending pale. */
const staghorn = (k: Kit, r: Rand) => {
  const c = pick(r, ['a77bf0', 'd9a27c', 'e57fa6', '8fa6f5']), tip = 'fff1e2';
  const go = (p: Vector3, d: Vector3, rad: number, len: number, depth: number) => {
    const q = p.clone().addScaledVector(d, len * 0.55), e = q.clone().addScaledVector(d.clone().add(new Vector3(0, 0.25, 0)).normalize(), len * 0.45);
    k.tube([p.toArray(), q.toArray(), e.toArray()], [rad, rad * 0.86, rad * 0.72], mix(c, tip, depth ? 0 : 0.25), 5, { ao: 0, sway: 0.07 });
    if (!depth) { k.ball(rad * 0.74, tip, { at: e.toArray(), seg: 5, ao: 0, sway: 0.07 }); return; }
    const turn = r() * 6.3; for (let i = 0; i < (depth > 1 ? 3 : 2); i++) { const a = turn + i * (depth > 1 ? 2.1 : 3.1); go(i % 2 ? q : e, d.clone().multiplyScalar(0.8).add(new Vector3(Math.cos(a) * 0.75, 0.42, Math.sin(a) * 0.75)).normalize(), rad * 0.74, len * span(r, 0.65, 0.95), depth - 1); }
  };
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); go(new Vector3(Math.cos(a) * 0.05, -0.04, Math.sin(a) * 0.05), new Vector3(Math.cos(a) * 0.65, 1, Math.sin(a) * 0.65).normalize(), 0.04, 0.24, 2); }
};
/** A wide flat top on a short trunk, knobbly round the rim. Sometimes a second, smaller deck. */
const table = (k: Kit, r: Rand) => {
  const c = pick(r, ['c79a6d', '8c78dc', '55bfa0']), rim = mix(c, 'fff3df', 0.65);
  const deck = (y: number, R: number, x: number) => {
    const p = r() * 6, tilt: [number, number] = [span(r, -0.1, 0.1), span(r, 0, 0.16)], wob = (a: number) => 1 + 0.1 * Math.sin(a * 3 + p) + 0.045 * Math.sin(a * 17 + p);
    turned(k, [[0.03, y - 0.13], [0.05, y - 0.07], [R * 0.6, y - 0.012], [R, y + 0.012], [R * 0.99, y + 0.03], [R * 0.7, y + 0.034], [R * 0.3, y + 0.026], [0.004, y + 0.022]], 34, wob, (i, j) => (i === 3 || i === 4 ? rim : i < 3 ? mix(c, '4a3a80', 0.35) : j % 3 ? c : mix(c, 'ffffff', 0.18)), [x, 0, 0], tilt);
    for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = R * Math.sqrt(r()) * 0.88, X = Math.cos(a) * d, Z = Math.sin(a) * d; k.ball([0.012, 0.018, 0.012], rim, { at: [x + X, y + 0.036 + X * tilt[0] + Z * tilt[1], Z], seg: 5, ao: 0 }); }
  };
  const y = span(r, 0.26, 0.36); k.tube([[0, -0.05, 0], [0.01, y * 0.5, 0], [0, y - 0.05, 0]], [0.09, 0.05, 0.055], mix(c, '4a3a80', 0.3), 9);
  deck(y, span(r, 0.28, 0.36), 0); if (r() < 0.55) deck(y + 0.13, span(r, 0.16, 0.21), 0.06);
};
/** Shelves growing over each other, pale along the edge. */
const plates = (k: Kit, r: Rand) => {
  const c = pick(r, ['d6ae7c', '66c49c', 'ae86ee', 'e58a78']), rim = mix(c, 'fff6e6', 0.75);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + r(), R = 0.17 - i * 0.011, p = r() * 6, y = 0.03 + i * 0.037;
    turned(k, [[0.02, y - 0.05], [R * 0.7, y - 0.008], [R, y + 0.008], [R * 0.97, y + 0.02], [R * 0.6, y + 0.014], [0.004, y + 0.006]], 18, (t) => 1 + 0.13 * Math.sin(t * 2 + p) + 0.05 * Math.sin(t * 7 + p), (q) => (q === 2 || q === 3 ? rim : q < 2 ? mix(c, '4a3a80', 0.35) : c), [Math.cos(a) * (0.1 - i * 0.008), 0, Math.sin(a) * (0.1 - i * 0.008)], [Math.cos(a) * -0.28, Math.sin(a) * -0.28]);
  }
};
/** One flat fan of lobes facing the way out of the rock, with a branching vein up each. */
const fan = (k: Kit, r: Rand) => {
  const [skinC, edge, vein] = pick(r, [['d63a34', 'f2705a', 'ffa24a'], ['d63a34', 'f2705a', 'ffa24a'], ['9a45cf', 'c983ee', 'f0c4ff']]);
  const n = 6; for (let i = 0; i < n; i++) {
    const lean = (i - (n - 1) / 2) * 0.36 + span(r, -0.08, 0.08), len = 0.62 - Math.abs(lean) * 0.2 + span(r, -0.06, 0.06), wide = span(r, 0.085, 0.115), z = (i % 2 ? 0.014 : -0.014), S = 14;
    const mid = (u: number): [number, number] => { const a = lean * (0.75 + 0.45 * u); return [Math.sin(a) * len * u, Math.cos(a) * len * u - 0.03]; };
    // Lobed outline: narrow at the foot, scalloped toward the top.
    const w = (u: number) => wide * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.93)) ** 0.7 * (0.55 + 0.75 * u) * (1 + 0.09 * Math.sin(u * 21 + i));
    skin(k, Array.from({ length: S + 1 }, (_, s) => { const u = s / S, [x, y] = mid(u), a = lean * (0.75 + 0.9 * u), W = w(u), cup = 0.035 * u * u; return ([[-1, 0], [-0.75, 1], [0, 1], [0.75, 1], [1, 0], [0.75, -1], [0, -1], [-0.75, -1]] as const).map(([p, q]): P3 => [x + Math.cos(a) * W * p, y - Math.sin(a) * W * p, z + 0.005 * q + cup * p * p]); }), (s, j) => (j % 4 === 0 || s > S - 2 ? edge : skinC), 0, 0.13);
    k.tube([0, 0.3, 0.6, 0.88].map((u): P3 => [...mid(u), z]), [0.017, 0.013, 0.009, 0.003], vein, 5, { sway: 0.13, ao: 0 });
    for (let v = 0; v < 5; v++) { const u = 0.28 + v * 0.13, s = v % 2 ? 1 : -1, a = lean * (0.75 + 0.9 * u) + s * 0.75, [x, y] = mid(u), L = w(u + 0.1) * 0.95; k.tube([[x, y, z], [x + Math.sin(a) * L * 0.55, y + Math.cos(a) * L * 0.55, z], [x + Math.sin(a - s * 0.25) * L, y + Math.cos(a - s * 0.25) * L, z + 0.01]], [0.0085, 0.0075, 0.0055], vein, 4, { sway: 0.13, ao: 0 }); }
  }
};
/** Soft upright fingers, all leaning with the water. */
const rods = (k: Kit, r: Rand) => {
  const c = pick(r, ['d9cf6a', 'e8b07a', 'c58cf0']), tip = mix(c, 'fffbe0', 0.5);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, d = 0.045 * Math.sqrt(i), h = span(r, 0.24, 0.5) * (1 - d), b = 0.05 + 0.5 * d, x = Math.cos(a) * d, z = Math.sin(a) * d, R = span(r, 0.017, 0.023), e: P3 = [x + Math.cos(a) * b * 0.6, h, z + Math.sin(a) * b * 0.6]; k.tube([[x, -0.03, z], [x + Math.cos(a) * b * 0.45, h * 0.45, z + Math.sin(a) * b * 0.45], e], [R, R * 1.05, R * 0.9], c, 6, { sway: 0.2, ao: 0.4 }).ball([R * 0.95, R * 1.3, R * 0.95], tip, { at: e, seg: 6, sway: 0.2, ao: 0 }); }
};
/** A short soft column crowned with waving arms, each ending in a bead. */
const anemone = (k: Kit, r: Rand) => {
  const [c, t] = pick(r, [['f0609f', 'ffd3e6'], ['ee7a3c', 'ffe3a6'], ['7b5fe0', 'c9f0ff']]);
  k.cyl(0.115, 0.13, 0.13, mix(c, '4a2a80', 0.25), { at: [0, 0.05, 0], seg: 14, ao: 0.4 });
  for (let i = 0; i < 38; i++) { const a = i * 2.39996, d = 0.13 * Math.sqrt((i + 0.5) / 38), out = 0.35 + d * 6, h = span(r, 0.1, 0.16), p: P3 = [Math.cos(a) * d, 0.11, Math.sin(a) * d], q: P3 = [p[0] + Math.cos(a) * h * out * 0.42, 0.11 + h * 0.6, p[2] + Math.sin(a) * h * out * 0.42], e: P3 = [p[0] + Math.cos(a) * h * out * 0.85, 0.11 + h, p[2] + Math.sin(a) * h * out * 0.85]; k.tube([p, q, e], [0.012, 0.0105, 0.009], c, 4, { sway: 0.4, ao: 0.3 }).ball(0.0135, t, { at: e, seg: 5, sway: 0.4, ao: 0 }); }
};
/** A dome with winding grooves. */
const brain = (k: Kit, r: Rand) => {
  const [c, g] = pick(r, [['d9a94a', '8f5f34'], ['e88a5c', 'a4483f'], ['7fce8e', '2f8a78'], ['e78fb8', '9a4488']]), p = r() * 9, S = 17, N = 40, R = span(r, 0.2, 0.25);
  const maze = (a: number, u: number) => Math.sin(a * 9 + p + 2.2 * Math.sin(u * 11 + a * 2)) * Math.cos(u * 12 + 1.4 * Math.sin(a * 5 + p));
  skin(k, Array.from({ length: S + 1 }, (_, i) => { const u = i / S, q = u * 1.75; return Array.from({ length: N }, (_, j): P3 => { const a = (j / N) * Math.PI * 2, f = R * (1 + 0.05 * Math.sin(a * 2 + p) + (maze(a, u) > 0 ? 0 : -0.045)); return [Math.sin(q) * Math.cos(a) * f, Math.max(-0.04, Math.cos(q) * f * 0.8), Math.sin(q) * Math.sin(a) * f]; }); }), (i, j) => (maze((j / N) * Math.PI * 2, i / S) > 0 ? c : g));
};
/** Stubby knobs packed into a ball. */
const cauliflower = (k: Kit, r: Rand) => {
  const c = pick(r, ['ff8f66', 'f3c79b', 'ef7fb0', '9f8cf5']), t = mix(c, 'fff8ea', 0.6); k.ball([0.12, 0.09, 0.12], mix(c, '4a2a80', 0.4), { at: [0, 0.04, 0], seg: 10 });
  for (let i = 0; i < 40; i++) { const u = (i + 0.5) / 44, a = i * 2.39996, up = 1 - u * 1.02, s = Math.sqrt(Math.max(0, 1 - up * up)), d = new Vector3(Math.cos(a) * s, up * 0.85 + 0.05, Math.sin(a) * s), L = span(r, 0.17, 0.205); k.tube([d.clone().multiplyScalar(0.07).toArray(), d.clone().multiplyScalar(L).toArray()], [0.018, 0.023], c, 5, { ao: 0 }).ball(0.0245, t, { at: d.multiplyScalar(L).toArray(), seg: 5, ao: 0 }); }
};
/** Red lumps with dark mouths. */
const sponge = (k: Kit, r: Rand) => {
  for (let i = 0; i < 5; i++) { const a = i * 1.4 + r(), d = i ? 0.12 : 0, h = span(r, 0.13, 0.26), R = span(r, 0.06, 0.085); turned(k, [[R * 1.1, -0.04], [R * 1.15, h * 0.4], [R, h * 0.85], [R * 0.72, h], [R * 0.45, h - 0.012], [0.003, h - 0.05]], 14, (t, q) => 1 + 0.09 * Math.sin(t * 3 + i + q), (q) => (q > 3 ? '5b1f4a' : q === 3 ? 'f2796a' : 'cf4348'), [Math.cos(a) * d, 0, Math.sin(a) * d]); }
};

/** tall: needs open water above, so it stays out of the lanes and off the cut faces. */
export const CORALS: Record<string, { grow: (k: Kit, r: Rand) => void; tall?: boolean; room: number }> = {
  staghorn: { grow: staghorn, tall: true, room: 0.3 }, table: { grow: table, tall: true, room: 0.34 }, fan: { grow: fan, tall: true, room: 0.26 }, plates: { grow: plates, room: 0.24 }, rods: { grow: rods, room: 0.2 },
  anemone: { grow: anemone, room: 0.2 }, brain: { grow: brain, room: 0.24 }, cauliflower: { grow: cauliflower, room: 0.21 }, sponge: { grow: sponge, room: 0.2 },
};
