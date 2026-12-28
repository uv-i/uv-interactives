/**
 * The big animals: a humpback in the open water behind the sub (whale.ts decides what it does),
 * a great white that patrols the reef, and a hammerhead circling the arcade machine on the sea floor. All face +x and are bent by the shader (flex in shaders.ts): the spine
 * follows the path they swim, with a wave running down to the tail.
 * why a humpback and not a blue whale: blue whales almost never breach, and the calls in
 * sound.ts already slide like a humpback's. why no more than these: more bodies and the sub stops leading.
 */
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { Kit, type P3 } from './kit';
import { PAL } from './palette';

const whole = (draw: (k: Kit) => void) => { const k = new Kit(); k.prop([0, 0, 0], () => draw(k)); return k.build(); };
/** Rows of numbers, first column = x, with smooth rows added in between, or a bend shows as corners. */
const smooth = (rows: number[][]) => {
  const n = rows.length, out: number[][] = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) {
    const u = j / 4, [a, b, c, d] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(n - 1, i + 2)]], h = c[0] - b[0], u2 = u * u, u3 = u2 * u;
    out.push(b.map((_, q) => (q ? (2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * ((c[q] - a[q]) / (c[0] - a[0])) * h + (3 * u2 - 2 * u3) * c[q] + (u3 - u2) * ((d[q] - b[q]) / (d[0] - b[0])) * h : b[0] + h * u)));
  }
  return [...out, rows[n - 1]];
};
/** A round body as rings: x, height of the middle, radius. */
const loft = (k: Kit, rings: [number, number, number][], color: string, z = 1) => {
  const f = smooth(rings);
  k.tube(f.map(([x, y]): P3 => [x, y, 0]), f.map((r) => Math.max(0.004, r[2])), color, 14, { ao: 0.2, scale: [1, 1, z] });
};
/** One closed skin over loops of points, each point with its own colour. */
const skin = (k: Kit, loops: P3[][], paint: (i: number, j: number) => string) => {
  const m = loops[0].length, pos = loops.flat(2), idx: number[] = [], rgb: number[] = [], c = new Color();
  loops.forEach((l, i) => l.forEach((_, j) => { c.set('#' + paint(i, j)); rgb.push(c.r, c.g, c.b); }));
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < m; j++) { const l = (j + 1) % m; idx.push(i * m + j, i * m + l, (i + 1) * m + j, (i + 1) * m + j, i * m + l, (i + 1) * m + l); }
  let vol = 0; const at = (i: number) => new Vector3(...loops[Math.floor(i / m)][i % m]);
  for (let i = 0; i < idx.length; i += 3) vol += at(idx[i]).dot(at(idx[i + 1]).cross(at(idx[i + 2])));
  if (vol < 0) idx.reverse();   // mirrored fins come out inside-out otherwise
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3)); g.setIndex(idx); g.computeVertexNormals();
  k.add(g, 'ffffff', { ao: 0.1 });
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
const BELLY = 'f0eaff', GREY = '7f93c9';

/**
 * A humpback and only a humpback (owner's photos): flat knobbly head, mouth line dropping under the eye, grooved white
 * throat, flippers a third of its length with a bumpy front edge, a small hooked fin on a hump, a tail stock that is
 * deep but thin, and one flat notched fluke. A blue whale has short smooth flippers: do not mix them.
 */
const HUMPBACK = smooth([   // x, top, bottom, half width
  [0.95, 0.03, 0.02, 0.006], [0.935, 0.055, -0.025, 0.05], [0.86, 0.078, -0.085, 0.098], [0.7, 0.1, -0.16, 0.145], [0.5, 0.132, -0.212, 0.183], [0.28, 0.17, -0.235, 0.21],
  [0.05, 0.188, -0.225, 0.212], [-0.17, 0.186, -0.185, 0.182], [-0.36, 0.16, -0.125, 0.132], [-0.53, 0.125, -0.066, 0.082], [-0.67, 0.093, -0.024, 0.046], [-0.79, 0.066, 0.008, 0.026], [-0.86, 0.046, 0.026, 0.008],
]);
/** A point on the body: x along it, up -1 (belly) .. 1 (back), side -1 / 1. */
const onWhale = (x: number, up: number, side: number, out = 0): P3 => {
  let i = 0; while (i < HUMPBACK.length - 2 && HUMPBACK[i + 1][0] > x) i++;
  const a = HUMPBACK[i], b = HUMPBACK[i + 1], u = (x - a[0]) / (b[0] - a[0]), [top, low, w] = [1, 2, 3].map((q) => a[q] + (b[q] - a[q]) * u), flat = Math.sqrt(1 - up * up);
  return [x, (top + low) / 2 + up * ((top - low) / 2 + out), side * flat * (w + out)];
};
const HIDE = '3f4db0', KNOB = '6c79d6', GROOVE = '9f97d2';

export const buildWhale = () => whole((k) => {
  const N = 30, turn = (j: number) => (j / N) * Math.PI * 2;
  skin(k, HUMPBACK.map(([x]) => Array.from({ length: N }, (_, j) => onWhale(x, Math.sin(turn(j)), Math.cos(turn(j)) < 0 ? -1 : 1))), (i, j) => {
    const x = HUMPBACK[i][0], ragged = 0.13 * Math.sin(x * 29 + j * 1.7) + 0.08 * Math.sin(x * 53 - j);
    return x < 0.93 && Math.sin(turn(j)) < -0.42 - 0.42 * Math.max(0, 0.35 - x) + ragged * (x > 0.35 ? 0.35 : 1) ? BELLY : HIDE;
  });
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

export const buildShark = () => whole((k) => {
  loft(k, [[0.72, 0.02, 0.005], [0.64, 0.02, 0.05], [0.45, 0.01, 0.12], [0.15, 0, 0.155], [-0.2, 0.01, 0.11], [-0.52, 0.02, 0.035], [-0.6, 0.02, 0.02]], GREY, 0.88);
  loft(k, [[0.6, -0.015, 0.02], [0.45, -0.04, 0.085], [0.15, -0.045, 0.125], [-0.18, -0.02, 0.09], [-0.42, 0.005, 0.03]], BELLY, 0.92);
  k.extrude([[-0.13, 0], [0.12, 0], [-0.12, 0.23]], 0.02, GREY, 0.008, { at: [0.06, 0.135, 0] });
  k.extrude([[0.05, 0.03], [-0.2, 0.24], [-0.13, 0.02], [-0.17, -0.14], [0.05, -0.02]], 0.018, GREY, 0.008, { at: [-0.54, 0.02, 0] });
  for (const s of [-1, 1]) {
    k.ball(0.021, PAL.dark, { at: [0.47, 0.035, s * 0.1], seg: 8, ao: 0 });
    k.ball([0.075, 0.014, 0.19], GREY, { at: [0.16, -0.07, s * 0.2], rot: [s * 0.35, s * -0.6, 0], seg: 10 });
    for (let i = 0; i < 3; i++) k.box([0.008, 0.075, 0.008], '5a6ba3', { at: [0.3 - i * 0.035, 0.01, s * (0.121 + i * 0.004)], r: 0.003 });
    k.tube([[0.585, -0.045, s * 0.03], [0.5, -0.062, s * 0.088], [0.42, -0.04, s * 0.112]], [0.004, 0.007, 0.004], PAL.dark, 5, { ao: 0 });   // a small smile: it is a toy
  }
});

/** Low, slim, tall fin, and the head: one wide blade with an eye at each tip. */
const TIDE = '5b70a6';
export const buildHammerhead = () => whole((k) => {
  loft(k, [[0.66, 0.0, 0.03], [0.56, 0.0, 0.07], [0.38, 0.01, 0.105], [0.12, 0.01, 0.125], [-0.18, 0.015, 0.09], [-0.48, 0.025, 0.035], [-0.62, 0.03, 0.018]], TIDE, 0.9);
  loft(k, [[0.6, -0.025, 0.02], [0.4, -0.032, 0.075], [0.12, -0.035, 0.1], [-0.18, -0.01, 0.07], [-0.4, 0.01, 0.025]], BELLY, 0.92);
  blade(k, 28, 0.27, (u) => 0.735 - 0.025 * Math.cos(u * 9) * (1 - u) - 0.1 * u * u, (u) => 0.57 - 0.03 * u, (u) => 0.036 * (1 - u * u) + 0.02, () => 0, (u, up) => (up < -0.3 ? BELLY : TIDE));
  k.extrude([[-0.1, 0], [0.12, 0], [-0.02, 0.2], [-0.12, 0.31], [-0.11, 0.14]], 0.018, TIDE, 0.008, { at: [0.12, 0.11, 0] });
  k.extrude([[0.05, 0], [-0.05, 0], [-0.07, 0.07]], 0.012, TIDE, 0.006, { at: [-0.36, 0.055, 0] });
  k.extrude([[0.06, 0.02], [-0.12, 0.2], [-0.27, 0.31], [-0.17, 0.12], [-0.11, 0.0], [-0.13, -0.11], [0.03, -0.02]], 0.016, TIDE, 0.007, { at: [-0.56, 0.03, 0] });
  for (const s of [-1, 1]) {
    k.ball([0.034, 0.03, 0.022], 'ffffff', { at: [0.59, 0, s * 0.268], seg: 10, ao: 0 }).ball(0.017, PAL.dark, { at: [0.6, 0.003, s * 0.284], seg: 8, ao: 0 });
    k.ball([0.065, 0.013, 0.16], TIDE, { at: [0.2, -0.06, s * 0.18], rot: [s * 0.3, s * -0.6, 0], seg: 10 });
    for (let i = 0; i < 4; i++) k.box([0.007, 0.06, 0.008], '43548a', { at: [0.42 - i * 0.032, 0.005, s * (0.091 + i * 0.004)], r: 0.003 });
  }
});
