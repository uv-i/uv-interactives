/**
 * The player's submarine: one streamlined hull with a lion worked into its skin.
 * The rules it follows, taken from real low-drag hulls: a teardrop with its widest point about
 * 38% back, nothing on the skin that is not faired or swept aft, a cross of fins ahead of a
 * ducted propeller. So the mane is a collar of flush scales, the ears are low blisters, the
 * eyes are the headlights, and the tail tuft is the tip of the top fin.
 * The arms are separate so they can move: see `arms` in engine.ts. Nose along +x.
 */
import { BufferAttribute, BufferGeometry, Euler, LatheGeometry, Quaternion, Vector2, Vector3 } from 'three';
import { Kit, type P3 } from './kit';
import { PAL } from './palette';

const X: P3 = [0, 0, Math.PI / 2], ORANGE = 'ef7f2e', RUST = 'd9601f', STEEL = '43368f', DARK = PAL.dark, GOLD = PAL.sub, CREAM = PAL.cream, LAMP = PAL.lamp;
const curve = (n: number, f: (t: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const same = (n: number, r: number) => Array(n).fill(r) as number[];

/* ---- the hull: a body of revolution. Angles run from the top (0) round the side (pi / 2). */
const NOSE = 0.95, STERN = -0.95, WIDE = 0.38, R = 0.45, END = 0.13;
const radius = (x: number) => {
  const t = (NOSE - x) / (NOSE - STERN);
  return t < WIDE ? R * Math.max(0, 1 - ((WIDE - t) / WIDE) ** 2.2) ** (1 / 2.2) : R + (END - R) * ((t - WIDE) / (1 - WIDE)) ** 1.9;
};
const at = (x: number, a: number, out = 0): P3 => [x, Math.cos(a) * (radius(x) + out), Math.sin(a) * (radius(x) + out)];
/** Rotation that stands a part's own y axis along `d`. */
const facing = (d: P3): P3 => { const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...d).normalize())); return [e.x, e.y, e.z]; };
const normal = (x: number, a: number): P3 => [-(radius(x + 0.01) - radius(x - 0.01)) / 0.02, Math.cos(a), Math.sin(a)];
/** A patch lying on the hull: f gives x, angle and height above the skin for u, v in 0..1. */
function skin(nu: number, nv: number, f: (u: number, v: number) => P3) {
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(...f(i / nu, j / nv)));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.getAttribute('normal'); let out = 0;
  for (let i = 0; i < n.count; i++) out += n.getY(i) * pos[i * 3 + 1] + n.getZ(i) * pos[i * 3 + 2];
  if (out < 0) { g.setIndex([...idx].reverse()); g.computeVertexNormals(); }
  return g;
}

/** Between the eyes, which are the headlights; one eye; the propeller; a shoulder; a wrist. */
export const LAMP_AT: P3 = [0.72, 0.16, 0], EYE: P3 = [0.7, 0.165, 0.335], SCREW_AT: P3 = [-1.05, 0, 0];
export const SHOULDER: P3 = [0.2, -0.27, 0.37], WRIST: P3 = [0.86, -0.12, 0.04];

export function buildSub() {
  const k = new Kit();
  k.prop([0, 0, 0], () => {
    k.add(skin(48, 60, (u, v) => [NOSE + (STERN - NOSE) * v ** 1.35, u * Math.PI * 2, 0]), GOLD, { ao: 0.12 });
    k.add(skin(24, 50, (u, v) => [0.93 - 1.86 * v ** 1.2, Math.PI * (0.66 + 0.68 * u), 0.006]), ORANGE, { ao: 0.2 });   // belly

    /* the mane: two rows of scales, each lying on the skin with its tip swept aft */
    const row = (n: number, x0: number, len: number, half: number, lift: number, turn: number, c: string) => {
      for (let i = 0; i < n; i++) k.add(skin(8, 10, (u, v) => { const s = u * 2 - 1; return [x0 - len * v + 0.045 * (1 - s * s) * (1 - v), ((i + turn) / n) * Math.PI * 2 + s * half * Math.sqrt(1 - v ** 3), 0.004 + (lift * Math.min(1, v * 5) * (0.4 + 0.6 * v)) * (1 - s ** 4) * (1 - v ** 9)]; }), c, { ao: 0 });
    };
    row(13, 0.36, 0.4, 0.27, 0.032, 0.5, RUST); row(13, 0.44, 0.3, 0.27, 0.055, 0, ORANGE);

    /* the face: eyes that are headlights, a muzzle blended into the bow, a dark sonar nose */
    for (const s of [-1, 1]) {
      const e: P3 = [EYE[0], EYE[1], s * EYE[2]], d: P3 = [0.62, 0.1, s * 0.78], rot = facing(d), off = (n: number): P3 => [e[0] + d[0] * n, e[1] + d[1] * n, e[2] + d[2] * n];
      k.ball([0.2, 0.125, 0.09], GOLD, { at: [e[0] - 0.09, e[1], e[2] - s * 0.015], rot: [0, s * 0.42, 0], seg: 20, ao: 0 });                       // fairing behind the lamp
      k.cyl(0.118, 0.112, 0.07, STEEL, { at: off(0.0), rot, seg: 26 }).ball([0.092, 0.035, 0.092], 'fff0b8', { at: off(0.036), rot, glow: 1, seg: 20, ao: 0 });
      k.ball([0.15, 0.036, 0.075], ORANGE, { at: [e[0] - 0.02, e[1] + 0.098, e[2] - s * 0.03], rot: [s * 0.55, s * 0.62, -0.42], seg: 18, ao: 0 });      // brow: the lion's look, and a glare shield
      k.ball([0.17, 0.1, 0.115], CREAM, { at: [0.825, -0.115, s * 0.095], rot: [0, -s * 0.3, -0.12], seg: 22, ao: 0 });
      for (const [a, b] of [[0.25, 0.1], [-0.1, -0.15], [0.35, -0.35]]) k.ball(0.011, DARK, { at: [0.85 + a * 0.1, -0.115 + b * 0.1, s * (0.2 - a * 0.045)], seg: 6, ao: 0 });   // whisker dots
      k.ball([0.15, 0.055, 0.075], GOLD, { at: at(0.42, s * 0.62, 0.035), rot: [s * 0.62, 0, 0.3], seg: 18, ao: 0 }).ball([0.08, 0.03, 0.045], 'ffb0a0', { at: at(0.49, s * 0.62, 0.066), rot: [s * 0.62, 0, 0.05], seg: 14, ao: 0 });   // ears
    }
    k.ball([0.06, 0.05, 0.085], DARK, { at: [0.955, -0.02, 0], rot: [0, 0, -0.25], seg: 18, ao: 0 });

    /* glass canopy, low and drawn out aft */
    k.ball([0.47, 0.13, 0.235], STEEL, { at: [-0.22, 0.375, 0], rot: [0, 0, 0.07], seg: 30, ao: 0 }).ball([0.42, 0.175, 0.2], '6f86e8', { at: [-0.21, 0.4, 0], rot: [0, 0, 0.07], glow: 0.25, seg: 30, ao: 0.3 });
    for (const dx of [-0.17, 0.02, 0.2]) { const q = Math.sqrt(1 - (dx / 0.42) ** 2); k.tube(curve(12, (t) => [-0.21 + dx, 0.4 + dx * 0.07 + 0.176 * q * Math.sin(t * Math.PI), 0.202 * q * Math.cos(t * Math.PI)]), same(13, 0.011), GOLD, 6, { ao: 0 }); }
    for (const s of [-1, 1]) k.tube(curve(8, (t) => { const dx = 0.27 - 0.5 * t, q = Math.sqrt(1 - (dx / 0.42) ** 2); return [-0.21 + dx, 0.4 + dx * 0.07 + 0.15 * q, s * 0.107 * q]; }), [0.002, 0.009, 0.011, 0.011, 0.011, 0.011, 0.011, 0.009, 0.002], 'ffffff', 6, { glow: 0.9, ao: 0 });

    for (const s of [-1, 1]) {
      const side = s * Math.PI / 2;
      for (const [x, r] of [[-0.12, 0.092], [-0.37, 0.082]]) { const rot = facing(normal(x, side)); k.cyl(r * 1.28, r * 1.22, 0.05, STEEL, { at: at(x, side, -0.004), rot, seg: 26 }).cyl(r, r, 0.056, LAMP, { at: at(x, side, 0), rot, glow: 0.95, seg: 26 }); }
      for (let i = 0; i < 5; i++) k.add(skin(3, 4, (u, v) => [-0.53 - i * 0.06 + 0.034 * u - 0.05 * v, s * (1.42 + 0.3 * v), 0.006]), i % 2 ? CREAM : DARK, { ao: 0 });   // hazard stripes, painted on
      k.add(skin(2, 40, (u, v) => [0.02 - 0.86 * v, s * (2.0 + 0.05 * u), 0.009]), CREAM, { ao: 0 });
      // ballast pods: small torpedoes tucked under the hull
      k.ball([0.42, 0.085, 0.085], STEEL, { at: [-0.2, -0.465, s * 0.235], seg: 26, ao: 0 }).cyl(0.088, 0.088, 0.05, GOLD, { at: [-0.12, -0.465, s * 0.235], rot: X, seg: 24 }).cyl(0.08, 0.08, 0.035, GOLD, { at: [-0.34, -0.465, s * 0.235], rot: X, seg: 24 });
      k.ball([0.13, 0.12, 0.075], GOLD, { at: [SHOULDER[0] - 0.05, SHOULDER[1], s * (SHOULDER[2] - 0.05)], rot: [-s * 0.6, 0, 0], seg: 18, ao: 0 });      // shoulder fairing
    }

    // plating seams, thin enough to vanish at play size
    for (const x of [-0.24, -0.5, -0.74]) k.add(skin(48, 1, (u, v) => [x - 0.007 * v, u * Math.PI * 2, 0.0075]), 'c98412', { ao: 0 });

    /* tail: four swept fins into the propeller's duct. The top one carries the tuft. */
    for (let i = 0; i < 4; i++) {
      const rot: P3 = [i * Math.PI / 2, 0, 0], top = i === 0;
      k.extrude([[-0.5, 0.24], [-0.86, top ? 0.48 : 0.36], [-1.0, top ? 0.5 : 0.36], [-0.97, 0.24], [-0.94, 0.08]], 0.03, ORANGE, 0.012, { rot, ao: 0 });
      if (top) k.ball([0.13, 0.06, 0.04], RUST, { at: [-0.98, 0.52, 0], rot: [0, 0, -0.32], seg: 16, ao: 0 });
    }
    const duct = new LatheGeometry([[0.262, -0.11], [0.275, 0.06], [0.295, 0.105], [0.318, 0.09], [0.322, 0.03], [0.285, -0.11], [0.262, -0.11]].map(([r, y]) => new Vector2(r, y)), 40);
    k.add(duct, GOLD, { at: [-1.04, 0, 0], rot: [0, 0, -Math.PI / 2], ao: 0 });
    k.cyl(0.05, 0.125, 0.16, STEEL, { at: [-1.0, 0, 0], rot: [0, 0, -Math.PI / 2], seg: 22 });
  }, { box: GOLD });   // a gold box from the start: the player must never be lost among the grey ones
  return k.build();
}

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
