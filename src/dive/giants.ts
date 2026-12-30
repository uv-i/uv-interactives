/**
 * The big animals: a humpback in the open water behind the sub (whale.ts decides what it does),
 * a tiger shark that patrols the reef, and a great hammerhead circling the arcade machine on the sea floor. Plus the turtles.
 * RULE (owner): one real species each, copied from photos, never a mix of several. All face +x and are bent by the shader (flex in shaders.ts): the spine
 * follows the path they swim, with a wave running down to the tail.
 * why a humpback and not a blue whale: blue whales almost never breach, and the calls in
 * sound.ts already slide like a humpback's. why no more than these: more bodies and the sub stops leading.
 */
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { Kit, type P3 } from './kit';
import { PAL } from './palette';

export const whole = (draw: (k: Kit) => void, opts: Parameters<Kit['prop']>[2] = {}) => { const k = new Kit(); k.prop([0, 0, 0], () => draw(k), opts); return k.build(); };
/** Rows of numbers, first column = x, with smooth rows added in between, or a bend shows as corners. */
export const smooth = (rows: number[][], per = 4) => {
  const n = rows.length, out: number[][] = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < per; j++) {
    const u = j / per, [a, b, c, d] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(n - 1, i + 2)]], h = c[0] - b[0], u2 = u * u, u3 = u2 * u;
    out.push(b.map((_, q) => (q ? (2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * ((c[q] - a[q]) / (c[0] - a[0])) * h + (3 * u2 - 2 * u3) * c[q] + (u3 - u2) * ((d[q] - b[q]) / (d[0] - b[0])) * h : b[0] + h * u)));
  }
  return [...out, rows[n - 1]];
};
/** One closed skin over loops of points, each point with its own colour. */
export const skin = (k: Kit, loops: P3[][], paint: (i: number, j: number) => string, glow = 0, sway = 0) => {
  const m = loops[0].length, pos = loops.flat(2), idx: number[] = [], rgb: number[] = [], c = new Color();
  loops.forEach((l, i) => l.forEach((_, j) => { c.set('#' + paint(i, j)); rgb.push(c.r, c.g, c.b); }));
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < m; j++) { const l = (j + 1) % m; idx.push(i * m + j, i * m + l, (i + 1) * m + j, (i + 1) * m + j, i * m + l, (i + 1) * m + l); }
  let vol = 0; const at = (i: number) => new Vector3(...loops[Math.floor(i / m)][i % m]);
  for (let i = 0; i < idx.length; i += 3) vol += at(idx[i]).dot(at(idx[i + 1]).cross(at(idx[i + 2])));
  if (vol < 0) idx.reverse();   // mirrored fins come out inside-out otherwise
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3)); g.setIndex(idx); g.computeVertexNormals();
  k.add(g, 'ffffff', { ao: glow ? 0 : 0.1, glow, sway });
};
type Along = (u: number) => number;
/** One level blade across the body, tip to tip. Everything is a function of u: 0 in the middle, 1 at the tips. */
const blade = (k: Kit, steps: number, span: number, lead: Along, trail: Along, thick: Along, y: Along, paint: (u: number, up: number, front: number) => string) => {
  const R = 10, at = (i: number) => (i / steps) * 2 - 1, an = (j: number) => (j / R) * Math.PI * 2;
  skin(k, Array.from({ length: steps + 1 }, (_, i) => {
    const q = at(i), u = Math.abs(q), f = lead(u), b = trail(u), half = Math.max(0.002, (f - b) / 2);
    return Array.from({ length: R }, (_, j): P3 => [(f + b) / 2 + half * Math.cos(an(j)), y(u) + thick(u) * Math.sin(an(j)), q * span]);
  }), (i, j) => paint(Math.abs(at(i)), Math.sin(an(j)), Math.cos(an(j))));
};
const BELLY = 'f0eaff';

/**
 * A humpback and only a humpback (owner's photos): flat knobbly head, mouth line dropping under the eye, grooved white
 * throat, flippers a third of its length with a bumpy front edge, a small hooked fin on a hump, a tail stock that is
 * deep but thin, and one flat notched fluke. A blue whale has short smooth flippers: do not mix them.
 */
const HUMPBACK = smooth([   // x, top, bottom, half width
  [0.95, 0.03, 0.02, 0.006], [0.935, 0.055, -0.025, 0.05], [0.86, 0.078, -0.085, 0.098], [0.7, 0.1, -0.16, 0.145], [0.5, 0.132, -0.212, 0.183], [0.28, 0.17, -0.235, 0.21],
  [0.05, 0.188, -0.225, 0.212], [-0.17, 0.186, -0.185, 0.182], [-0.36, 0.16, -0.125, 0.132], [-0.53, 0.125, -0.066, 0.082], [-0.67, 0.093, -0.024, 0.046], [-0.79, 0.066, 0.008, 0.026], [-0.86, 0.046, 0.026, 0.008],
]);
/** A point on a body: x along it, up -1 (belly) .. 1 (back), side -1 / 1. */
export const onBody = (shape: number[][]) => (x: number, up: number, side: number, out = 0): P3 => {
  let i = 0; while (i < shape.length - 2 && shape[i + 1][0] > x) i++;
  const a = shape[i], b = shape[i + 1], u = (x - a[0]) / (b[0] - a[0]), [top, low, w] = [1, 2, 3].map((q) => a[q] + (b[q] - a[q]) * u), flat = Math.sqrt(1 - up * up);
  return [x, (top + low) / 2 + up * ((top - low) / 2 + out), side * flat * (w + out)];
};
const onWhale = onBody(HUMPBACK);
const HIDE = '3f4db0', KNOB = '6c79d6', GROOVE = '9f97d2';

export const buildWhale = () => whole((k) => {
  coat(k, HUMPBACK, HUMPBACK.map(([x]) => x), (x) => parted(x > 0.93 ? -0.9 : -0.42 - 0.42 * Math.max(0, 0.35 - x) + (0.11 * Math.sin(x * 29) + 0.05 * Math.sin(x * 53)) * (x > 0.35 ? 0.35 : 1), 6, 12), (_, n) => (n < 6 ? BELLY : HIDE));
  for (const s of [-1, 1]) {
    for (const up of [-0.55, -0.72, -0.86, -0.96]) k.tube([0.86, 0.72, 0.56, 0.4, 0.24, 0.1].map((x) => onWhale(x, up, s)), [0.002, 0.006, 0.007, 0.007, 0.006, 0.002], GROOVE, 5, { ao: 0 });
    k.tube([[0.935, 0.3], [0.86, 0.28], [0.76, 0.24], [0.66, 0.16], [0.58, 0], [0.53, -0.24]].map(([x, up]) => onWhale(x, up, s)), [0.003, 0.006, 0.007, 0.007, 0.007, 0.003], '232a6b', 5, { ao: 0 });   // mouth
    k.ball(0.021, 'ffffff', { at: onWhale(0.515, 0.02, s, -0.006), seg: 10, ao: 0 }).ball(0.015, PAL.dark, { at: onWhale(0.52, 0.02, s, 0.004), seg: 8, ao: 0 });
    for (const [x, up] of [[0.88, 0.62], [0.8, 0.62], [0.72, 0.6], [0.63, 0.6], [0.9, -0.05], [0.83, -0.02], [0.75, -0.08]]) k.ball(0.0115, KNOB, { at: onWhale(x, up, s), seg: 6, ao: 0 });
    // Flipper: hangs down, out and back, white under and along its bumpy front edge.
    const d = new Vector3(-0.42, -0.5, s * 0.75).normalize(), chord = new Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), thick = new Vector3().crossVectors(d, chord).multiplyScalar(s), root = new Vector3(0.36, -0.1, s * 0.15);
    const S = 26, R = 12;
    skin(k, Array.from({ length: S + 1 }, (_, i) => {
      const u = i / S, wide = (0.07 + 0.014 * Math.sin(u * 3.1)) * Math.sqrt(Math.max(0.004, 1 - u ** 5)) * (1 - 0.45 * u), knob = 0.009 * Math.sin(u * 50) * Math.min(1, u * 5) * (1 - u ** 6);
      const mid = root.clone().addScaledVector(d, 0.62 * u).addScaledVector(chord, -0.09 * u * u);
      return Array.from({ length: R }, (_, j): P3 => { const a = (j / R) * Math.PI * 2, front = Math.cos(a); return mid.clone().addScaledVector(chord, front * wide + Math.max(0, front) * knob).addScaledVector(thick, Math.sin(a) * 0.022 * (1 - 0.6 * u)).toArray(); });
    }), (i, j) => { const a = (j / R) * Math.PI * 2; return Math.sin(a) < -0.2 || (Math.cos(a) > 0.9 && i > 3) ? BELLY : HIDE; });
  }
  k.ball([0.05, 0.02, 0.03], HIDE, { at: [0.43, 0.145, 0], seg: 10 });   // blowhole guard
  k.ball([0.13, 0.03, 0.035], HIDE, { at: [-0.27, 0.172, 0], seg: 12 }).extrude([[0.07, 0], [0, 0.036], [-0.06, 0.062], [-0.045, 0.03], [-0.05, 0]], 0.012, HIDE, 0.006, { at: [-0.28, 0.182, 0] });
  // The fluke is one level blade from tip to tip: two separate paddles looked twisted from most angles.
  blade(k, 40, 0.34, (u) => -0.7 - 0.27 * u ** 1.5, (u) => -0.868 - 0.066 * Math.min(1, u / 0.22) ** 0.7 - 0.06 * u * u + 0.005 * Math.sin(u * 44) * (1 - u),
    (u) => 0.02 * (1 - u) ** 0.8 + 0.004, (u) => 0.037 + 0.02 * u * u, (u, up, front) => (up < -0.5 && Math.abs(front) < 0.7 && u > 0.12 && u < 0.85 ? BELLY : HIDE));
});

/** A fin from the body out to its tip, one curved blade. Front and back edge run along x, so it can sweep back.
 *  bow: how far the front edge bulges, bite: how deep the back edge is cut in. */
interface Fin { root: P3; tip: P3; wide: number; bow?: number; bite?: number; thick?: number; notch?: boolean }
export const fin = (k: Kit, f: Fin, paint: (u: number, back: number, side: number) => string, S = 14, R = 10) => {
  const [r, t] = [new Vector3(...f.root), new Vector3(...f.tip)], d = t.clone().sub(r).setX(0).normalize(), out = new Vector3(1, 0, 0).cross(d);
  skin(k, Array.from({ length: S + 1 }, (_, i) => {
    const u = i / S, bend = Math.sin(Math.PI * u ** 0.8), a = r.x + f.wide / 2 + (t.x - r.x - f.wide / 2) * u + (f.bow ?? 0) * bend, b = r.x - f.wide / 2 + (t.x - r.x + f.wide / 2 - 0.014) * u + (f.bite ?? 0) * bend + (f.notch && u > 0.8 && u < 0.88 ? 0.03 : 0);
    return Array.from({ length: R }, (_, j): P3 => { const q = (j / R) * Math.PI * 2; return [(a + b) / 2 + ((a - b) / 2) * Math.cos(q), r.y + (t.y - r.y) * u, r.z + (t.z - r.z) * u].map((v, n) => v + out.toArray()[n] * Math.sin(q) * (f.thick ?? 0.016) * (1 - 0.75 * u)) as P3; });
  }), (i, j) => { const q = (j / R) * Math.PI * 2; return paint(i / S, -Math.cos(q), Math.sin(q)); });
};
const pair = (f: Fin, s: number): Fin => ({ ...f, root: [f.root[0], f.root[1], f.root[2] * s], tip: [f.tip[0], f.tip[1], f.tip[2] * s] });
export type Paint = (x: number, up: number, j: number) => string;
/** The body as one skin, N points round. */
export const hide = (k: Kit, shape: number[][], N: number, paint: Paint) => {
  const on = onBody(shape), turn = (j: number) => (j / N) * Math.PI * 2;
  skin(k, shape.map(([x]) => Array.from({ length: N }, (_, j) => on(x, Math.sin(turn(j)), Math.cos(turn(j)) < 0 ? -1 : 1))), (i, j) => paint(shape[i][0], Math.sin(turn(j)), j));
  return on;
};

/** A body painted in clean areas. ups(x): where each point sits from belly to back, with two a hair apart where a colour changes: a hard edge.
 *  why: seen small, a marking one point wide, or one that crosses the rows of points at a slant, breaks up into steps and looks like a low
 *  resolution. A narrow blend is worse still: thinner than a pixel, its colour is guessed from outside the strip and sparkles. */
export const coat = (k: Kit, shape: number[][], xs: number[], ups: (x: number) => number[], paint: (x: number, n: number, up: number) => string, slant: (x: number) => number = () => 0) => {
  const on = onBody(shape), M = ups(0).length, loop = Array.from({ length: 2 * M - 2 }, (_, j) => (j < M ? [j, 1] : [2 * M - 2 - j, -1])), all = xs.map(ups);
  skin(k, xs.map((x, i) => loop.map(([n, side]) => on(x + slant(x) * all[i][n], all[i][n], side))), (i, j) => paint(xs[i], loop[j][0], all[i][loop[j][0]])); return on;
};
/** Points from belly to back that meet in a hard edge at that height: low of them under it, high above. */
const parted = (edge: number, low: number, high: number) => { const a = Math.asin(Math.max(-0.97, Math.min(0.97, edge))), h = Math.PI / 2; return [...Array.from({ length: low }, (_, i) => Math.sin(-h + ((a + h) * i) / (low - 1))), ...Array.from({ length: high }, (_, i) => Math.sin(a + 0.002 + ((h - a - 0.002) * i) / (high - 1)))]; };

/**
 * A tiger shark and only a tiger shark (owner's photos): blunt square snout, heavy front and a thin tail stock, dark bars
 * that break up and fade down the flank, a ragged line where the white belly starts, and a tail whose long upper half has
 * a notch near the tip. A great white is pointed, plain grey and has an even tail: do not mix them.
 */
const TIGER = smooth([   // x, top, bottom, half width
  [0.75, 0.012, 0.004, 0.012], [0.738, 0.034, -0.022, 0.078], [0.68, 0.062, -0.052, 0.116], [0.55, 0.1, -0.088, 0.137], [0.4, 0.134, -0.12, 0.15], [0.22, 0.163, -0.145, 0.156], [0.05, 0.168, -0.152, 0.15],
  [-0.15, 0.142, -0.135, 0.12], [-0.35, 0.1, -0.088, 0.077], [-0.5, 0.069, -0.036, 0.043], [-0.6, 0.053, -0.008, 0.026], [-0.67, 0.044, 0.012, 0.01],
], 7);
const GREY = '7384ae', BAR = '5f6f9b', SLIT = '3f4a7c';   // the bars are only a shade darker (owner)
export const buildShark = () => whole((k) => {
  const on = coat(k, TIGER, TIGER.map(([x]) => x), (x) => parted(-0.34 + 0.07 * Math.sin(x * 41) + 0.04 * Math.sin(x * 83), 6, 12), (x, n, up) => {
    if (n < 6) return BELLY;
    const bar = Math.sin(x * 78 + 0.7 * Math.sin(up * 5 + x * 9)), broken = Math.sin(x * 31 + up * 11);
    return x < 0.36 && up > -0.12 + 0.14 * Math.sin(x * 17) && bar > 0.15 + (up < 0.55 ? 0.35 * broken : -0.1) ? BAR : GREY;
  });
  const plain = (u: number, back: number) => (u > 0.86 || (back > 0.6 && u > 0.5) ? '4d5a8c' : GREY);
  fin(k, { root: [0.06, 0.135, 0], tip: [-0.1, 0.4, 0], wide: 0.29, bow: 0.05, bite: 0.045 }, plain);
  fin(k, { root: [-0.075, 0.137, 0], tip: [-0.165, 0.158, 0], wide: 0.05, thick: 0.007 }, plain);   // the loose corner behind the big fin
  fin(k, { root: [-0.43, 0.075, 0], tip: [-0.53, 0.15, 0], wide: 0.11, bow: 0.012, bite: 0.03, thick: 0.01 }, plain);
  fin(k, { root: [-0.45, -0.04, 0], tip: [-0.55, -0.125, 0], wide: 0.1, bow: 0.012, bite: 0.03, thick: 0.01 }, plain);
  fin(k, { root: [-0.62, 0.032, 0], tip: [-0.99, 0.37, 0], wide: 0.2, bow: 0.055, bite: 0.03, thick: 0.02, notch: true }, plain);
  fin(k, { root: [-0.61, 0.018, 0], tip: [-0.74, -0.18, 0], wide: 0.17, bow: 0.03, bite: 0.025, thick: 0.014 }, plain);
  for (const s of [-1, 1]) {
    fin(k, pair({ root: [0.27, -0.085, 0.11], tip: [0.05, -0.215, 0.43], wide: 0.23, bow: 0.05, bite: 0.045, thick: 0.02 }, s), (u, back, side) => (side * s > 0.3 ? BELLY : plain(u, back)));
    fin(k, pair({ root: [-0.27, -0.095, 0.035], tip: [-0.37, -0.165, 0.13], wide: 0.1, bow: 0.012, bite: 0.03, thick: 0.009 }, s), (_, __, side) => (side * s > 0.3 ? BELLY : GREY));
    k.ball(0.021, 'e9ecff', { at: on(0.61, 0.3, s, -0.008), seg: 10, ao: 0 }).ball(0.0165, PAL.dark, { at: on(0.614, 0.3, s, 0.001), seg: 8, ao: 0 });
    k.tube([[0.715, -0.97], [0.69, -0.72], [0.64, -0.56], [0.585, -0.5], [0.545, -0.58]].map(([x, up]) => on(x, up, s, 0.001)), [0.005, 0.007, 0.007, 0.006, 0.003], '46355f', 5, { ao: 0 });   // wide, low mouth
    k.ball([0.008, 0.005, 0.006], PAL.dark, { at: on(0.712, -0.42, s), seg: 6, ao: 0 });
    for (let i = 0; i < 5; i++) k.tube([0.42, 0.1, -0.24].map((up) => on(0.4 - i * 0.03 - 0.012 * up, up, s, 0.001)), [0.002, 0.005, 0.002], SLIT, 4, { ao: 0 });
  }
});

/**
 * A great hammerhead and only that (owner's photos): nearly straight front edge with a dent in the middle, an eye at each
 * tip, a very tall hooked fin, slim plain body in warm grey fading to pale underneath, long tail. No bars: those are the tiger's.
 */
const HAMMER = smooth([
  [0.7, 0.012, 0.0, 0.03], [0.62, 0.04, -0.035, 0.07], [0.5, 0.075, -0.065, 0.092], [0.34, 0.108, -0.09, 0.11], [0.16, 0.128, -0.102, 0.114], [-0.04, 0.12, -0.092, 0.1], [-0.24, 0.092, -0.06, 0.07], [-0.44, 0.066, -0.02, 0.038], [-0.58, 0.052, 0.006, 0.022], [-0.66, 0.044, 0.02, 0.009],
]);
const SLATE = '9a8fa6', SHADE = '6b6180';
export const buildHammerhead = () => whole((k) => {
  const on = coat(k, HAMMER, HAMMER.map(([x]) => x), () => parted(-0.3, 5, 11), (_, n, up) => (n < 5 ? BELLY : up > 0.5 ? SHADE : SLATE)), tone = (u: number, back: number) => (u > 0.8 || back > 0.8 ? SHADE : SLATE);
  blade(k, 44, 0.3, (u) => 0.775 - 0.022 * Math.exp(-((u / 0.1) ** 2)) - 0.012 * Math.exp(-(((u - 0.55) / 0.09) ** 2)) - 0.035 * u ** 4 - 0.04 * Math.max(0, u - 0.93) / 0.07, (u) => 0.655 - 0.1 * Math.exp(-((u / 0.24) ** 2)) + 0.012 * u + 0.05 * Math.max(0, u - 0.95) / 0.05,
    (u) => 0.026 + 0.018 * Math.exp(-((u / 0.3) ** 2)) + 0.006 * u ** 3 - 0.018 * Math.max(0, u - 0.94) / 0.06, (u) => 0.008 + 0.012 * u * u, (u, up) => (up < -0.25 ? BELLY : up > 0.8 || u > 0.9 ? SHADE : SLATE));
  fin(k, { root: [0.15, 0.1, 0], tip: [-0.09, 0.46, 0], wide: 0.24, bow: 0.07, bite: 0.05 }, tone);
  fin(k, { root: [-0.4, 0.068, 0], tip: [-0.52, 0.15, 0], wide: 0.1, bow: 0.012, bite: 0.035, thick: 0.01 }, tone);
  fin(k, { root: [-0.42, -0.02, 0], tip: [-0.54, -0.115, 0], wide: 0.1, bow: 0.012, bite: 0.035, thick: 0.01 }, tone);
  fin(k, { root: [-0.61, 0.035, 0], tip: [-1.04, 0.36, 0], wide: 0.19, bow: 0.05, bite: 0.03, notch: true }, tone);
  fin(k, { root: [-0.6, 0.024, 0], tip: [-0.75, -0.15, 0], wide: 0.16, bow: 0.03, bite: 0.025, thick: 0.014 }, tone);
  for (const s of [-1, 1]) {
    fin(k, pair({ root: [0.27, -0.06, 0.08], tip: [0.08, -0.17, 0.33], wide: 0.2, bow: 0.04, bite: 0.04, thick: 0.018 }, s), (u, back, side) => (side * s > 0.3 && u < 0.8 ? BELLY : tone(u, back)));
    fin(k, pair({ root: [-0.2, -0.055, 0.03], tip: [-0.32, -0.14, 0.12], wide: 0.1, bow: 0.01, bite: 0.035, thick: 0.009 }, s), tone);
    k.ball([0.026, 0.024, 0.016], 'f6f0ff', { at: [0.7, 0.02, s * 0.293], seg: 10, ao: 0 }).ball(0.0145, PAL.dark, { at: [0.706, 0.021, s * 0.303], seg: 8, ao: 0 }).ball([0.008, 0.006, 0.014], PAL.dark, { at: [0.753, 0.012, s * 0.235], seg: 6, ao: 0 });
    k.tube([[0.63, 0.0], [0.615, 0.03], [0.58, 0.05], [0.55, 0.053]].map(([x, z]): P3 => [x, -0.038 - (0.63 - x) * 0.3, s * z]), [0.005, 0.007, 0.006, 0.003], '46355f', 5, { ao: 0 });
    for (let i = 0; i < 5; i++) k.tube([0.35, 0.05, -0.25].map((up) => on(0.42 - i * 0.027 - 0.012 * up, up, s, 0.001)), [0.002, 0.0045, 0.002], SHADE, 4, { ao: 0 });
  }
});

/**
 * A sea turtle, nose along +x, in two parts: the body, and one front flipper along +z that pivots at the shoulder.
 * Olive shell shaped like a drop, big plates with pale seams, dark scales with pale edges on the limbs, pale throat (owner's photos).
 */
export function* buildTurtle() {
  const star = { box: false, star: true } as const, body = new Kit(), limb = new Kit(), SEAM = 'e2d494', PLATE = ['8d8440', '7a7a3b', '9a8b45'], SCALE = '565c34', PALE = 'f1e7b8';
  /** Which cell a point falls in, and how close it is to that cell's edge. */
  const cell = (cs: number[][], x: number, z: number) => { let a = 9, b = 9, n = 0; cs.forEach(([cx, cz], i) => { const d = Math.hypot(x - cx, z - cz); if (d < a) { b = a; a = d; n = i; } else if (d < b) b = d; }); return { n, edge: b - a }; };
  /** One raised plate, filling its cell but for the seam. lift puts a flat point on the curved surface. */
  const plate = (k: Kit, cs: number[][], n: number, gap: number, inside: (x: number, z: number) => boolean, lift: (x: number, z: number, h: number) => P3, color: string, A = 14, steps = [0.5, 0.86, 1]) => {
    const [cx, cz] = cs[n], pos: number[] = [], ring = steps.map((f, q) => Array.from({ length: A }, (_, i) => {
      const a = (i / A) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let r = 0; while (r < 0.09) { const x = cx + c * (r + 0.0015), z = cz + s * (r + 0.0015), o = cell(cs, x, z); if (o.n !== n || o.edge < gap || !inside(x, z)) break; r += 0.0015; }
      return lift(cx + c * r * f, cz + s * r * f, q === steps.length - 1 && q ? -0.001 : 1); })), mid = lift(cx, cz, 1);
    for (let i = 0; i < A; i++) { const j = (i + 1) % A; pos.push(...mid, ...ring[0][j], ...ring[0][i]); for (let q = 0; q < steps.length - 1; q++) pos.push(...ring[q][i], ...ring[q][j], ...ring[q + 1][i], ...ring[q][j], ...ring[q + 1][j], ...ring[q + 1][i]); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
    const nn = g.getAttribute('normal'), out = lift(cx, cz, 9), way = Math.sign((out[0] - mid[0]) * nn.getX(0) + (out[1] - mid[1]) * nn.getY(0) + (out[2] - mid[2]) * nn.getZ(0));
    if (way < 0) { for (let i = 0; i < pos.length; i += 9) for (let q = 0; q < 3; q++) [pos[i + 3 + q], pos[i + 6 + q]] = [pos[i + 6 + q], pos[i + 3 + q]]; g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); }
    k.add(g, color, { ao: 0 });
  };
  const plates = [0.15, 0.078, 0.0, -0.08, -0.15].map((x) => [x, 0]); for (const s of [-1, 1]) for (const [x, z] of [[0.118, 0.1], [0.04, 0.108], [-0.045, 0.098], [-0.118, 0.07]]) plates.push([x, s * z]);
  const half = (x: number) => { const u = (0.205 - x) / 0.42; return 0.158 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.72) ** 0.62; };   // widest just behind the shoulders, narrow at the tail
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const x = 0.17 - i * 0.0357; plates.push([x, s * half(x) * 0.93]); }   // the small ones round the rim
  const dome = (x: number, z: number) => { const w = Math.max(half(x), 1e-3); return 0.012 + 0.092 * (w / 0.158) ** 0.8 * Math.max(0, 1 - (z / w) ** 2) ** 0.42; };
  const L = 22, N = 28, xs = Array.from({ length: L + 1 }, (_, i) => 0.2049 - 0.4198 * (0.5 - 0.5 * Math.cos((Math.PI * i) / L)));
  yield* body.grow([0, 0, 0], function* () {
    skin(body, xs.map((x) => { const w = half(x); return Array.from({ length: N }, (_, j): P3 => { const a = (j / N) * Math.PI * 2, z = w * Math.cos(a); return [x, Math.sin(a) > 0 ? dome(x, z) : 0.012 + 0.045 * (w / 0.158) * Math.sin(a), z]; }); }), (_, j) => (j > N / 2 ? PALE : SEAM));
    for (let n = 0; n < plates.length; n++) { yield; plate(body, plates, n, 0.0065, (x, z) => Math.abs(x + 0.005) < 0.2085 && Math.abs(z) < half(x) * 0.985, (x, z, h) => [x, dome(x, z) + 0.0035 * h, z], n < 13 ? PLATE[(n * 2) % 3] : PLATE[1]); }
    // Neck, head, beak: chunky, held a little up.
    const scaly = (x: number, y: number, z: number) => (Math.sin(x * 190 + 2 * Math.sin(z * 120)) * Math.sin(z * 170 + y * 150) > -0.25 ? SCALE : PALE), HEAD = smooth([[0.17, 0.035, -0.02, 0.05], [0.215, 0.036, -0.017, 0.037], [0.245, 0.05, -0.017, 0.04], [0.28, 0.062, -0.013, 0.046], [0.315, 0.054, -0.006, 0.036], [0.337, 0.034, 0.0, 0.019], [0.345, 0.018, 0.008, 0.004]].reverse());
    hide(body, HEAD, 18, (x, up, j) => (up < -0.2 ? PALE : x > 0.322 ? 'c9b873' : x < 0.235 ? '9b9660' : scaly(x, up * 0.04, j * 0.02)));
    for (const s of [-1, 1]) {
      const on = onBody(HEAD); body.ball(0.0135, 'fff6cf', { at: on(0.298, 0.4, s, -0.005), seg: 10, ao: 0 }).ball(0.0105, PAL.dark, { at: on(0.3, 0.4, s, 0.001), seg: 8, ao: 0 });
      body.tube([[0.34, 0.05], [0.32, -0.12], [0.295, -0.22]].map(([x, up]) => on(x, up, s, 0.001)), [0.002, 0.0028, 0.002], '5a5230', 4, { ao: 0 });
      yield* paddle(body, [-0.165, 0, s * 0.055], [-0.275, -0.012, s * 0.125], 0.036, 0.012);
    }
    body.cone(0.012, 0.045, SCALE, { at: [-0.225, 0.004, 0], rot: [0, 0, Math.PI / 2], seg: 6 });
  }, star);
  /** A flipper: long, rounded, dark scales with pale edges on both faces. */
  function* paddle(k: Kit, from: P3, to: P3, wide: number, bow: number) {
    const a = new Vector3(...from), d = new Vector3(...to).sub(a), len = d.length(), dir = d.clone().normalize(), up = new Vector3(0, 1, 0), across = up.clone().cross(dir).normalize().multiplyScalar(dir.z < 0 ? -1 : 1), S = 14, R = 12;
    const scales: number[][] = []; for (let u = 0; u < len; u += 0.021) for (let c = -2; c <= 2; c++) scales.push([u + (c % 2 ? 0.0105 : 0), c * 0.019]);
    const w = (u: number) => wide * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08))) * Math.sqrt(Math.max(0.003, 1 - u ** 5)), put = (u: number, c: number, y: number): P3 => a.clone().addScaledVector(d, u).addScaledVector(across, c + bow * Math.sin(Math.PI * u)).addScaledVector(up, y).toArray(), fat = (u: number) => 0.0125 * (1 - 0.7 * u);
    skin(k, Array.from({ length: S + 1 }, (_, i) => Array.from({ length: R }, (_, j): P3 => { const u = i / S, q = (j / R) * Math.PI * 2; return put(u, w(u) * Math.cos(q), Math.sin(q) * fat(u)); })), () => PALE);
    for (const [n, [x, c]] of scales.entries()) { yield; if (Math.abs(c) < w(x / len) * 0.9) for (const f of [1, -1]) plate(k, scales, n, 0.0042, (l, z) => l > 0 && l < len * 0.985 && Math.abs(z) < w(l / len) * 0.94, (l, z, h) => put(l / len, z, f * (fat(l / len) * Math.sqrt(Math.max(0, 1 - (z / w(l / len)) ** 2)) + 0.0014 * h)), SCALE, 7, [1]); }
  }
  yield* limb.grow([0, 0, 0], () => paddle(limb, [0.02, 0, -0.01], [-0.125, 0, 0.27], 0.046, 0.045), star);
  return { body: body.build(), fin: limb.build() };
}
