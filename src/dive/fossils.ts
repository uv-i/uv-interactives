/**
 * What is buried in the cut rock. A few finds in loose groups with long bare stretches
 * between them, broken and half sunk in the stone, lying along its layers: how a real
 * cliff looks, not a display case. Each is drawn flat facing +z, then turned to its face.
 */
import type { Kit, P3 } from './kit';
import { BOTTOM, HALF, ground } from './sim';

const BONE = 'd8c4bd', SHELL = 'd9a58e', PIT = '30216b';
type Draw = (k: Kit) => void;
const curve = (n: number, f: (t: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** What is left of something big: a run of spine and a few ribs, some snapped short. */
const ribs: Draw = (k) => {
  const spine = (t: number): P3 => [-0.75 + 1.45 * t, 0.16 * Math.sin(t * 2.7), -0.01 - 0.05 * t * t];
  [0, 0.09, 0.19, 0.28, 0.37, 0.47, 0.56, 0.71, 0.86].forEach((t, i) => { const [x, y, z] = spine(t), s = 0.062 - 0.024 * t; k.ball([s * 0.72, s, s], BONE, { at: [x, y, z], rot: [0, 0, i * 0.4], seg: 8 }); });
  for (const [t, l, lean] of [[0.05, 0.3, 0.1], [0.15, 0.52, 0.16], [0.25, 0.6, 0.13], [0.34, 0.27, 0.2], [0.44, 0.5, 0.1], [0.53, 0.2, 0.24]]) {
    const [x, y] = spine(t); k.tube(curve(6, (u) => [x + lean * Math.sin(u * 2.4), y - 0.03 - l * u, 0.035 * Math.sin(u * 3)]), [0.024, 0.026, 0.024, 0.022, 0.019, 0.015, 0.009], BONE, 6);
  }
};
const skull: Draw = (k) => {
  k.ball([0.2, 0.135, 0.09], BONE, { seg: 14 }).ball([0.17, 0.07, 0.07], BONE, { at: [0.23, -0.035, 0], seg: 12 }).ball([0.045, 0.05, 0.03], PIT, { at: [0.03, 0.025, 0.075], seg: 9, ao: 0 }).ball([0.022, 0.016, 0.02], PIT, { at: [0.33, 0.0, 0.05], seg: 7, ao: 0 });
  k.tube([[-0.06, -0.15, 0], [0.12, -0.17, 0.015], [0.36, -0.125, 0]], [0.03, 0.027, 0.014], BONE, 6);
};
const femur: Draw = (k) => { k.tube([[-0.24, 0, 0], [0, 0.015, 0], [0.2, 0, 0]], [0.04, 0.03, 0.036], BONE, 7); for (const s of [-1, 1]) k.ball(0.05, BONE, { at: [-0.26, s * 0.035, 0], seg: 8 }); };
const shell: Draw = (k) => {
  const at = (t: number) => { const a = t * 2.6 * Math.PI * 2, r = 0.045 * Math.exp(a * 0.108); return [r * Math.cos(a), r * Math.sin(a), r]; };
  k.tube(curve(54, (t) => { const [x, y] = at(t); return [x, y, 0]; }), Array.from({ length: 55 }, (_, i) => at(i / 54)[2] * 0.29), SHELL, 8);
};
/** A fish broken off behind the head. */
const fish: Draw = (k) => {
  k.tube([[-0.3, 0.02, 0], [0.02, 0.03, 0], [0.3, 0, 0]], [0.01, 0.02, 0.024], BONE, 6);
  for (let i = 0; i < 7; i++) { const x = -0.22 + i * 0.066; for (const s of [-1, 1]) if (i !== 2 || s > 0) k.tube([[x, 0.02, 0], [x - 0.045, s * (0.07 + 0.016 * i), 0.01]], [0.012, 0.006], BONE, 5); }
  k.extrude([[0.27, -0.13], [0.5, -0.03], [0.5, 0.02], [0.28, 0.14], [0.33, 0.01]], 0.05, BONE, 0.012).ball(0.022, PIT, { at: [0.38, 0.04, 0.035], seg: 7 });
};
/** A pocket of gems growing out of the rock. */
const gems: Draw = (k) => {
  k.lump([0.3, 0.1, 0.05], PIT, 2, 0.12, () => 0.4, { at: [0, -0.07, 0], ao: 0 });
  [[-0.02, 0.3, 0.06, 0.05], [0.13, 0.2, 0.05, -0.42], [-0.15, 0.22, 0.05, 0.4], [0.23, 0.11, 0.035, -0.8], [-0.24, 0.1, 0.034, 0.85]].forEach(([x, h, r, lean], i) => {
    const c = ['4fe0c0', 'ff6fa3', '4fe0c0', 'ffc23c', 'ff6fa3'][i], up = (d: number): P3 => [x - Math.sin(lean) * d, -0.06 + Math.cos(lean) * d, 0.02];
    k.cyl(r * 0.85, r, h, c, { at: up(h / 2), rot: [0, 0, lean], glow: 0.35, seg: 6, flat: true }).cone(r, r * 1.5, c, { at: up(h + r * 0.75), rot: [0, 0, lean], glow: 0.35, seg: 6 });
  });
};
/** The joke, for whoever turns it all the way round. */
const controller: Draw = (k) => {
  k.box([0.62, 0.27, 0.09], 'cdbcc0', { r: 0.03 }).box([0.12, 0.04, 0.03], PIT, { at: [-0.17, 0, 0.045], r: 0.006 }).box([0.04, 0.12, 0.03], PIT, { at: [-0.17, 0, 0.045], r: 0.006 });
  for (const x of [0.1, 0.19]) k.cyl(0.033, 0.033, 0.03, 'c4525f', { at: [x, 0, 0.045], rot: [Math.PI / 2, 0, 0], seg: 14 });
};

/** face: which side; u: along it; y: height; turn: roll in the rock; s: size; w, h: room it needs. */
const FINDS: [Draw, 'x+' | 'x-' | 'z+' | 'z-', number, number, number, number, number, number][] = [
  // the back: one animal, come apart, low down on one side
  [ribs, 'z-', -1.35, -4.05, -0.12, 1.0, 0.8, 0.62], [skull, 'z-', -0.2, -4.32, -0.5, 1.0, 0.4, 0.26], [femur, 'z-', -0.62, -4.95, 0.22, 0.95, 0.3, 0.1],
  [controller, 'z-', 1.95, -5.62, 0.24, 0.62, 0.22, 0.13],
  // the left side: shells that settled together, the big one on top
  [shell, 'x-', -0.5, -2.35, 0.6, 1.35, 0.38, 0.38], [shell, 'x-', 0.05, -2.8, 2.4, 0.5, 0.15, 0.15], [shell, 'x-', -0.78, -2.95, 4.1, 0.36, 0.11, 0.11],
  // the front: just enough to notice
  [shell, 'z+', -0.95, -5.76, 1.7, 0.62, 0.18, 0.18], [gems, 'z+', 1.55, -5.62, -0.16, 0.95, 0.32, 0.34], [skull, 'x+', 1.3, -5.45, 0.32, 0.8, 0.32, 0.2], [fish, 'x+', -1.25, -5.72, -0.1, 0.72, 0.36, 0.12],
];
const YAW = { 'z+': 0, 'x+': Math.PI / 2, 'z-': Math.PI, 'x-': -Math.PI / 2 };

export function fossils(k: Kit) {
  for (const [draw, face, u, y, turn, s] of FINDS) {
    const f = HALF + 0.008, at: P3 = face === 'z+' ? [u, y, f] : face === 'z-' ? [u, y, -f] : face === 'x+' ? [f, y, u] : [-f, y, u];
    k.prop(at, () => draw(k), { yaw: YAW[face], tilt: [0, 0, turn], scale: s * 0.8, box: false });
  }
}

/** For the self-check: every find has to lie inside the rock, not poke into the water. */
export const buried = () => FINDS.every(([, face, u, y, , , w, h]) => [-w, 0, w].every((d) => {
  const p = u + d, f = face[1] === '+' ? HALF : -HALF, top = face[0] === 'z' ? ground(p, f) : ground(f, p);
  const ok = Math.abs(p) < HALF && y + h < top && y - h > BOTTOM;
  if (!ok) console.log(face, u, y, 'pokes out', { p, top });
  return ok;
}));
