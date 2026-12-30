/**
 * The player's submarine, from the owner's photos of modern two-seaters: one big glass bubble bolted to a collar, a shell that
 * sweeps back from it, four ducted thrusters, two skids. The glass is frosted and the sub drives itself; it is old and has been
 * repaired more than once (plates and rust are shapes, so they cost nothing). The lamps hang under the chin so they light the claw and the drill.
 * The arms are separate so they can move (see `arms` in engine.ts), and so is the glass (it needs its own material). Nose along +x.
 */
import { BufferGeometry, Color, LatheGeometry, SphereGeometry, Vector2 } from 'three';
import { skin, smooth } from './giants';
import { Kit, type P3 } from './kit';
import { PAL } from './palette';

const X: P3 = [0, 0, Math.PI / 2], ORANGE = 'ef7f2e', STEEL = '43368f', DARK = PAL.dark, GOLD = PAL.sub, CREAM = PAL.cream, LAMP = PAL.lamp;
type Along = (t: number) => number;
const curve = (n: number, f: (t: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Outline of a rust patch, 1 = its size: lumpy, never the same twice, never a star. */
export const ragged = (q: number, seed: number) => 0.84 + 0.13 * Math.sin(q * 2 + seed) + 0.1 * Math.sin(q * 3 + seed * 3.1) + 0.07 * Math.sin(q * 5 + seed * 7) + 0.05 * Math.sin(q * 8 + seed * 2);
/** Rust from the outside in: how much of the patch, how far it stands out, colour. */
export const RUST: [number, number, string][] = [[1.35, 1, 'd39a35'], [1, 1.7, '9a5630'], [0.55, 2.4, '7a3f33']];
/** Gold gone dull: 0 = as painted, 1 = filthy. */
const grime = (n: number) => { const c = new Color('#' + GOLD), g = new Color('#8a5a2c'); return c.lerp(g, Math.min(1, Math.max(0, n))).getHexString(); };
/** The bubble: middle, radius, and how far the collar leans back. */
const B: P3 = [0.42, 0.13, 0], BR = 0.44, LEAN = 0.2, BACK = 0.07;
/** A point in the collar's own frame: `f` forward along its axis, `r` out from it, `a` round it (0 = up). */
const rim = (f: number, r: number, a: number): P3 => { const u = Math.cos(a) * r; return [B[0] + f * Math.cos(LEAN) - u * Math.sin(LEAN), B[1] + f * Math.sin(LEAN) + u * Math.cos(LEAN), Math.sin(a) * r]; };

/** The shell, collar to tail: x, middle, up, down, half width, squareness, lean. */
const SHELL = smooth([[0.35, 0.13, 0.45, 0.45, 0.45, 2, 1], [0.24, 0.13, 0.49, 0.47, 0.48, 2.1, 0.95], [0.02, 0.12, 0.5, 0.46, 0.5, 2.3, 0.75], [-0.26, 0.11, 0.42, 0.41, 0.46, 2.5, 0.5], [-0.55, 0.12, 0.3, 0.32, 0.37, 2.6, 0.25], [-0.82, 0.15, 0.19, 0.2, 0.25, 2.6, 0], [-1.0, 0.17, 0.1, 0.1, 0.15, 2.4, 0]].map(([x, ...r]) => [-x, ...r]), 6).map(([x, ...r]) => [-x, ...r]);
const onShell = (row: number[], a: number, out = 0): P3 => {
  const [x, mid, up, down, wide, sq, lean] = row, c = Math.cos(a), s = Math.sin(a), f = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / sq), y = f(c) * ((c > 0 ? up : down) + out);
  return [x - y * Math.sin(LEAN) * lean, mid + y, f(s) * (wide + out)];
};

/** Lamps under the chin and the point between them; the four propellers with their size; a shoulder; a wrist. */
export const LAMP_AT: P3 = [0.62, -0.34, 0], EYE: P3 = [0.62, -0.35, 0.15];
export const SCREWS: [P3, number][] = [1, -1].flatMap((s): [P3, number][] => [[[0.16, -0.1, s * 0.62], 0.4], [[-0.8, 0.13, s * 0.42], 0.52]]);
export const SHOULDER: P3 = [0.3, -0.32, 0.4], WRIST: P3 = [0.86, -0.12, 0.04];

export function* buildSub() {
  const k = new Kit(), N = 72;
  yield* k.grow([0, 0, 0], function* () {
    /* shell: gold over a dark keel. Stripes are thin skins laid on top, so their edges stay sharp. */
    const low = (t: number) => (118 - 16 * t) * Math.PI / 180;   // where the keel starts, measured from the top
    skin(k, [...SHELL.map((row) => Array.from({ length: N }, (_, j) => onShell(row, (j / N) * Math.PI * 2))), Array.from({ length: N }, () => [-1.03, 0.17, 0] as P3)], (i, j) => (Math.abs(((j / N) * 360 + 180) % 360 - 180) * Math.PI / 180 > low(i / SHELL.length) ? STEEL : grime(0.16 + 0.2 * Math.sin(j * 1.9) * Math.sin(j * 0.7 + 1) + 0.24 * Math.max(0, -Math.cos((j / N) * Math.PI * 2)) + 0.018 * Math.max(0, i - 12))));   // streaks run down it, worst low and aft
    const stripe = (i0: number, i1: number, mid: Along, half: Along, lift: number, c: string, across = 3) => skin(k, SHELL.slice(i0, i1 + 1).map((row, i) => {
      const t = i / (i1 - i0), w = half(t), over = Array.from({ length: across }, (_, q) => (q / (across - 1)) * 2 - 1); return [...over.map((q) => onShell(row, mid(t) + q * w, lift)), onShell(row, mid(t) + w, -0.004), onShell(row, mid(t) - w, -0.004)];
    }), () => c);
    yield; const swell = (h: number) => (t: number) => h * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.6 + 0.002, end = SHELL.length - 1;
    stripe(2, end - 3, () => 0, (t) => 0.36 - 0.16 * t, 0.006, DARK, 11);
    for (const s of [-1, 1]) {
      stripe(0, end, (t) => s * low(t * 0.97), () => 0.05, 0.007, ORANGE);
      stripe(3, 25, (t) => s * (1.5 - 0.22 * t), swell(0.045), 0.007, CREAM); stripe(9, 17, (t) => s * (1.12 - 0.1 * t), swell(0.1), 0.009, DARK, 5);   // a flash, and a scoop ahead of the rear thruster
    }

    yield;
    /* collar: a dark ring, bolted all round; two bolts are long gone */
    k.add(new LatheGeometry([[0.415, 0.02], [0.445, 0.055], [0.482, 0.045], [0.495, 0], [0.49, -0.05], [0.44, -0.06], [0.415, 0.02]].map(([r, y]) => new Vector2(r, y)), 56), DARK, { at: rim(-BACK, 0, 0), rot: [0, 0, LEAN - Math.PI / 2], ao: 0 });
    for (let i = 0; i < 20; i++) if (i !== 3 && i !== 14) k.ball(0.013, CREAM, { at: rim(-BACK + 0.05, 0.464, (i / 20) * Math.PI * 2), seg: 6, ao: 0 });

    /* behind the frosted glass there is only a bulkhead: nobody drives this, and nothing says so */
    k.cyl(0.43, 0.43, 0.03, STEEL, { at: rim(-BACK - 0.02, 0, 0), rot: [0, 0, LEAN - Math.PI / 2], seg: 44, ao: 0 });
    k.add(new SphereGeometry(BR * 1.004, 40, 10, 0, Math.PI * 2, 2.15, Math.PI - 2.15), GOLD, { at: B, ao: 0.1 });   // the bowl it sits in

    yield;
    /* repairs: plates riveted over old holes, none of them quite the right colour */
    for (const [i0, i1, mid, half, c] of [[5, 11, 0.72, 0.15, 'e0a044'], [15, 21, -0.95, 0.17, 'd9913a'], [19, 23, 1.75, 0.13, 'b9825a'], [6, 10, -1.62, 0.12, 'e6b45a']] as [number, number, number, number, string][]) {
      stripe(i0, i1, (t) => mid + 0.03 * t, (t) => half * (1 - 0.12 * t), 0.012, c, 5);
      for (const n of [i0, (i0 + i1) >> 1, i1]) for (const q of [-0.8, 0.8]) k.ball(0.0095, STEEL, { at: onShell(SHELL[n === i0 ? n : n === i1 ? n - 1 : n], mid + q * half, 0.015), seg: 6, ao: 0 });
    }

    /* where the paint has gone: ragged rust, in a halo of dirty gold. At (station, angle), so big. */
    yield; const blot = (i: number, a: number, size: number, seed: number) => { for (const [grow, out1, c] of RUST) {
      const lift = 0.004 + out1 * 0.0045;
      const at = (q: number, u: number, out: number) => {
        const w = size * grow * u * ragged(q, seed + grow), n = Math.min(end - 0.01, Math.max(0, i + Math.cos(q) * w * 17)), m = Math.floor(n);
        return onShell(SHELL[m].map((v, x) => v + (SHELL[m + 1][x] - v) * (n - m)), a + Math.sin(q) * w * 2, out);
      };
      skin(k, [[1, -0.004], [1, lift], [0.5, lift], [0.02, lift]].map(([u, out]) => Array.from({ length: 30 }, (_, j) => at(-(j / 30) * Math.PI * 2, u, out))), () => c);
    } };
    for (const [i, a, size, seed] of [[15, 1.66, 0.085, 1], [18.2, 1.5, 0.028, 4], [12.4, 1.78, 0.02, 2], [8, 1.95, 0.036, 2.4], [22, 0.84, 0.055, 3], [24.5, 1.02, 0.02, 6], [20, 0.72, 0.016, 8], [25, 1.5, 0.05, 4.2], [11, 0.92, 0.018, 5], [17, -1.72, 0.08, 6], [20.5, -1.55, 0.024, 1.3], [7, -1.2, 0.042, 7.5], [9.6, -1.32, 0.016, 3], [22, -0.75, 0.05, 8], [13, -0.62, 0.02, 9.3], [6, 2.6, 0.05, 10], [14, -2.5, 0.07, 11]]) blot(i, a, size, seed);

    /* thrusters: a duct on a stub wing, the propellers are separate */
    for (const [at, size] of SCREWS) {
      yield;
      const s = Math.sign(at[2]), r = 0.35 * size, half = r * 0.72, front = at[0] > 0;
      const wall = [[r, -half], [r * 1.02, half * 0.5], [r * 1.12, half], [r * 1.28, half * 0.82], [r * 1.34, half * 0.2], [r * 1.16, -half], [r, -half]].map(([a, b]) => new Vector2(a, b));
      k.add(new LatheGeometry(wall, 36), GOLD, { at, rot: [0, 0, -Math.PI / 2], ao: 0 });
      k.add(new LatheGeometry([[r * 1.3, -half * 0.02], [r * 1.37, 0], [r * 1.37, half * 0.3], [r * 1.3, half * 0.32]].map(([a, b]) => new Vector2(a, b)), 36), STEEL, { at, rot: [0, 0, -Math.PI / 2], ao: 0 });
      for (let i = 0; i < 3; i++) k.box([0.03, r * 2, 0.014], STEEL, { at: [at[0] - half * 0.7, at[1], at[2]], rot: [i * Math.PI / 3, 0, 0], r: 0.004, ao: 0 });
      k.ball([half * 0.9, r * 0.24, r * 0.24], ORANGE, { at, seg: 14, ao: 0 });
      k.ball([front ? 0.2 : 0.24, 0.05, front ? 0.13 : 0.16], GOLD, { at: [at[0] - 0.03, at[1] + 0.01, s * (Math.abs(at[2]) - r * 1.2)], rot: [front ? s * 0.1 : 0, 0, 0], seg: 18, ao: 0 });
    }

    yield;
    /* skids with rubber noses, and what holds them */
    for (const s of [-1, 1]) {
      const z = s * 0.36, foot = smooth([[-0.74, 0.02, 0.02], [-0.66, 0.06, 0.06], [-0.3, 0.075, 0.085], [0.3, 0.08, 0.1], [0.5, 0.075, 0.1], [0.6, 0.05, 0.075], [0.65, 0.012, 0.02]], 9);
      skin(k, foot.map(([x, h, w]) => Array.from({ length: 20 }, (_, j): P3 => { const a = (j / 20) * Math.PI * 2; return [x, -0.47 + 0.05 * Math.max(0, x - 0.3) + Math.cos(a) * h, z + Math.sin(a) * w]; })), (i, j) => (foot[i][0] > 0.4 || foot[i][0] < -0.62 ? DARK : j > 5 && j < 15 ? STEEL : grime(0.22 + 0.3 * Math.sin(i * 0.5 + s) * Math.sin(i * 0.17))));
      for (const x of [0.12, -0.38]) k.box([0.13, 0.2, 0.07], STEEL, { at: [x, -0.35, z * 0.92], rot: [s * 0.25, 0, 0.12], r: 0.025 });
      k.ball([0.1, 0.085, 0.085], GOLD, { at: [SHOULDER[0] - 0.02, SHOULDER[1], s * (SHOULDER[2] - 0.03)], seg: 16, ao: 0 });   // where the arm grows out
      const e: P3 = [EYE[0], EYE[1], s * EYE[2]];
      k.cyl(0.062, 0.088, 0.12, STEEL, { at: [e[0] - 0.055, e[1], e[2]], rot: [0, 0, -Math.PI / 2], seg: 24 }).ball([0.035, 0.074, 0.074], 'fff0b8', { at: e, glow: 1, seg: 18, ao: 0 });
      // two small eyes in the collar's shoulders, as on the real ones
      k.box([0.12, 0.06, 0.05], DARK, { at: rim(-BACK - 0.03, 0.5, s * 0.72), rot: [s * 0.72, 0, LEAN], r: 0.018, ao: 0 }).ball([0.014, 0.02, 0.02], 'fff0b8', { at: rim(-BACK + 0.032, 0.505, s * 0.72), glow: 1, seg: 10, ao: 0 });
    }
    k.box([0.09, 0.05, 0.4], STEEL, { at: [0.52, -0.33, 0], r: 0.02 });

    yield;
    /* on top: hatch, grab rails, mast with its light; behind: two canted fins */
    k.cyl(0.15, 0.13, 0.05, STEEL, { at: [-0.16, 0.6, 0], rot: [0, 0, 0.2], seg: 28, ao: 0 }).ball([0.11, 0.035, 0.11], GOLD, { at: [-0.165, 0.622, 0], rot: [0, 0, 0.2], seg: 20, ao: 0 });
    k.cyl(0.016, 0.022, 0.24, STEEL, { at: [-0.4, 0.62, 0], seg: 10 }).box([0.09, 0.035, 0.035], STEEL, { at: [-0.38, 0.74, 0], r: 0.012 }).ball(0.022, 'ff8f7a', { at: [-0.4, 0.775, 0], glow: 1, seg: 10, ao: 0 });
    for (const s of [-1, 1]) {
      k.tube(curve(8, (t) => { const row = SHELL[Math.round(3 + t * 12)]; return onShell(row, s * 0.52, 0.03 * Math.min(1, Math.sin(t * Math.PI) * 3) - 0.004); }), Array(9).fill(0.011), STEEL, 6, { ao: 0 });
      k.extrude([[-0.56, 0.2], [-0.84, 0.5], [-1.0, 0.53], [-0.98, 0.42], [-0.86, 0.2]], 0.028, ORANGE, 0.011, { at: [0, 0.03, s * 0.05], rot: [s * 0.42, 0, 0], ao: 0 });
    }
  }, { box: GOLD });   // a gold box from the start: the player must never be lost among the grey ones
  return k.build();
}

/** The bubble itself, only as far back as the collar. */
export const buildGlass = (): BufferGeometry => new SphereGeometry(BR, 48, 28, 0, Math.PI * 2, 0, Math.PI - Math.acos(BACK / BR)).rotateZ(LEAN - Math.PI / 2).translate(...B);

const part = (fn: (k: Kit) => void) => { const k = new Kit(); k.prop([0, 0, 0], () => fn(k), { box: false }); return k.build(); };
const joint = (k: Kit, p: P3, r: number) => k.cyl(r, r, 0.12, STEEL, { at: p, rot: [Math.PI / 2, 0, 0], seg: 18 }).cyl(r * 0.5, r * 0.5, 0.14, GOLD, { at: p, rot: [Math.PI / 2, 0, 0], seg: 14 });

/** Shoulder at the origin, elbow below, wrist reaching forward to WRIST. */
export const buildArm = () => part((k) => {
  const e: P3 = [0.3, -0.2, 0.04], bar = (a: P3, b: P3) => k.box([Math.hypot(b[0] - a[0], b[1] - a[1]), 0.085, 0.07], STEEL, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], r: 0.03 });
  bar([0, 0, 0.04], e); bar(e, WRIST); joint(k, [0, 0, 0.04], 0.08); joint(k, e, 0.07); joint(k, WRIST, 0.075);
});
/** One half of the grabber, hinged at the origin. The other is this one turned over (rotation.x = pi). */
export const buildJaw = () => part((k) => {
  k.extrude([[-0.03, 0.01], [0.05, 0.16], [0.24, 0.22], [0.47, 0.16], [0.58, 0.02], [0.48, 0.05], [0.43, 0.085], [0.34, 0.115], [0.24, 0.12], [0.12, 0.06]], 0.12, ORANGE, 0.016);
});
/** The drill bit, turning about x. One bold thread and a two-tone chuck, so you can see how fast it turns. */
export const buildDrill = () => part((k) => {
  k.cyl(0.115, 0.115, 0.1, STEEL, { at: [0.05, 0, 0], rot: X, seg: 20 }).cone(0.1, 0.46, STEEL, { at: [0.33, 0, 0], rot: [0, 0, -Math.PI / 2], seg: 18, flat: false });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box([0.09, 0.05, 0.07], CREAM, { at: [0.05, 0.11 * Math.cos(a), 0.11 * Math.sin(a)], rot: [a, 0, 0], r: 0.015 }); }
  k.tube(curve(44, (t) => { const r = 0.105 * (1 - t) + 0.008; return [0.1 + 0.44 * t, r * Math.cos(t * 15.7), r * Math.sin(t * 15.7)]; }), Array.from({ length: 45 }, (_, i) => 0.03 - 0.0005 * i), GOLD, 7, { ao: 0 });
});
