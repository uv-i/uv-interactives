/**
 * The two big animals: a humpback in the open water behind the sub (whale.ts decides what it does),
 * and a great white that patrols the reef. Both face +x and are bent by the shader (flex in shaders.ts): the spine
 * follows the path they swim, with a wave running down to the tail.
 * why a humpback and not a blue whale: blue whales almost never breach, and the calls in
 * sound.ts already slide like a humpback's. why only two: more bodies and the sub stops leading.
 */
import { Kit, type P3 } from './kit';
import { PAL } from './palette';

const whole = (draw: (k: Kit) => void) => { const k = new Kit(); k.prop([0, 0, 0], () => draw(k)); return k.build(); };
/** A body as rings: x, height of the middle, radius. Rings are added in between, or a bend shows as corners. */
const loft = (k: Kit, rings: [number, number, number][], color: string, z = 1) => {
  const n = rings.length, fine: [number, number, number][] = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) {
    const u = j / 4, [a, b, c, d] = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[Math.min(n - 1, i + 2)]], h = c[0] - b[0], u2 = u * u, u3 = u2 * u;
    const f = (q: 1 | 2) => (2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * ((c[q] - a[q]) / (c[0] - a[0])) * h + (3 * u2 - 2 * u3) * c[q] + (u3 - u2) * ((d[q] - b[q]) / (d[0] - b[0])) * h;
    fine.push([b[0] + h * u, f(1), Math.max(0.004, f(2))]);
  }
  fine.push(rings[n - 1]);
  k.tube(fine.map(([x, y]): P3 => [x, y, 0]), fine.map((r) => r[2]), color, 14, { ao: 0.2, scale: [1, 1, z] });
};
const BACK = '4a5fc4', BELLY = 'f0eaff', GREY = '7f93c9';

export const buildWhale = () => whole((k) => {
  loft(k, [[1, 0.03, 0.01], [0.95, 0.03, 0.09], [0.8, 0.03, 0.17], [0.5, 0.02, 0.25], [0.15, 0, 0.275], [-0.2, 0.01, 0.22], [-0.5, 0.03, 0.13], [-0.74, 0.04, 0.07], [-0.84, 0.04, 0.045], [-0.94, 0.04, 0.026]], BACK, 1.05);
  loft(k, [[0.97, -0.03, 0.01], [0.9, -0.05, 0.08], [0.7, -0.075, 0.15], [0.45, -0.085, 0.195], [0.15, -0.075, 0.21], [-0.12, -0.03, 0.15], [-0.3, 0.02, 0.05]], BELLY, 1.12);
  for (const z of [-0.12, -0.06, 0, 0.06, 0.12]) k.tube([[0.86, -0.125, z * 0.6], [0.6, -0.232 + z * z * 2.2, z], [0.3, -0.29 + z * z * 2.2, z], [0.08, -0.268 + z * z * 2.2, z * 0.9]], [0.004, 0.009, 0.009, 0.003], 'b7aee0', 5, { ao: 0 });   // throat pleats
  for (const s of [-1, 1]) {
    k.ball(0.026, 'ffffff', { at: [0.66, 0.01, s * 0.222], seg: 10, ao: 0 }).ball(0.017, PAL.dark, { at: [0.672, 0.012, s * 0.24], seg: 8, ao: 0 });
    // Fins sweep back: tips point at the tail, so the yaw is minus on the +z side.
    // The long knobbly flippers are what make it a humpback.
    k.ball([0.1, 0.022, 0.32], BACK, { at: [0.28, -0.14, s * 0.42], rot: [s * 0.42, s * -0.5, 0], seg: 12 }).ball([0.06, 0.018, 0.2], BELLY, { at: [0.265, -0.162, s * 0.42], rot: [s * 0.42, s * -0.5, 0], seg: 10 });
  }
  k.extrude([[-0.12, 0], [0.09, 0], [-0.13, 0.09]], 0.02, BACK, 0.008, { at: [-0.28, 0.19, 0] });
  for (const s of [-1, 1]) k.ball([0.09, 0.018, 0.22], BACK, { at: [-0.95, 0.04, s * 0.16], rot: [0, s * -0.55, 0], seg: 12 });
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
