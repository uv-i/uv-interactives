/**
 * The small life, each a real species copied from the owner's photos: golden angelfish, oriental sweetlips, schooling
 * bannerfish, a white-spotted jellyfish and a blue one with a warm heart. All fish face +x and are about 0.4 long.
 * Drawn dozens of times each, so keep one fish under 3000 points.
 */
import { coat, fin, hide, skin, smooth, whole, type Paint } from './giants';
import type { Kit, P3 } from './kit';
import { PAL } from './palette';

const toy = (draw: (k: Kit) => void) => whole(draw, { box: false });
const eyes = (k: Kit, on: ReturnType<typeof hide>, x: number, up: number, r: number, ring = 'ffffff') => { for (const s of [-1, 1]) k.ball(r, ring, { at: on(x, up, s, -r * 0.55), seg: 8, ao: 0 }).ball(r * 0.66, PAL.dark, { at: on(x + r * 0.15, up, s, r * 0.05), seg: 6, ao: 0 }); };
/** Cuts the corners of an outline, twice: a hand-typed polygon becomes a curve. */
const round = (pts: [number, number][]) => { for (let q = 0; q < 2; q++) pts = pts.flatMap(([x, y], i): [number, number][] => { const [u, v] = pts[(i + 1) % pts.length]; return [[x * 0.8 + u * 0.2, y * 0.8 + v * 0.2], [x * 0.2 + u * 0.8, y * 0.2 + v * 0.8]]; }); return pts; };
const both = (k: Kit, pts: [number, number][], color: string, thick = 0.006) => k.extrude(round(pts), thick, color, 0);
const oar = (k: Kit, at: P3, size: number, color: string) => { for (const s of [-1, 1]) k.ball([size, size * 0.5, size * 0.1], color, { at: [at[0], at[1], s * at[2]], rot: [0, s * 0.7, -0.45], seg: 8, ao: 0 }); };

/** Deep oval body, blue band behind the eye, long fins swept back, yellow fan of a tail. */
export const buildGolden = () => toy((k) => {
  const G = 'ffa126', paint: Paint = (x, up) => (x > 0.13 ? 'ffb640' : up > 0.75 ? 'ff8a1c' : G);
  const on = hide(k, smooth([[0.205, 0.006, -0.006, 0.004], [0.172, 0.034, -0.03, 0.02], [0.12, 0.076, -0.064, 0.031], [0.04, 0.11, -0.1, 0.037], [-0.05, 0.1, -0.096, 0.032], [-0.12, 0.056, -0.056, 0.018], [-0.17, 0.027, -0.027, 0.008]], 3), 14, paint);
  fin(k, { root: [-0.02, 0.09, 0], tip: [-0.2, 0.165, 0], wide: 0.24, bow: 0.05, bite: 0.0, thick: 0.007 }, (u) => (u > 0.55 ? 'ff7d1a' : G), 8, 6);
  fin(k, { root: [-0.04, -0.085, 0], tip: [-0.19, -0.155, 0], wide: 0.2, bow: 0.045, bite: 0.0, thick: 0.007 }, (u) => (u > 0.55 ? 'ff7d1a' : G), 8, 6);
  both(k, [[-0.155, 0.02], [-0.2, 0.05], [-0.265, 0.085], [-0.25, 0.03], [-0.247, 0], [-0.25, -0.03], [-0.265, -0.085], [-0.2, -0.05], [-0.155, -0.02]], 'ffd84a');
  for (const s of [-1, 1]) k.tube([0.95, 0.6, 0.2, -0.2, -0.6, -0.85].map((up) => on(0.092 + 0.03 * (1 - up * up) - 0.012 * up, up, s, 0.001)), [0.004, 0.009, 0.01, 0.01, 0.008, 0.003], '5fc8ff', 4, { ao: 0 });
  eyes(k, on, 0.15, 0.32, 0.0135); oar(k, [0.035, -0.02, 0.046], 0.036, 'ffcf5a');
});

/** Dark and white lines from nose to tail, a yellow face, yellow fins with dark spots. They swim packed together. */
export const buildSweetlips = () => toy((k) => {
  const Y = 'ffcf2e', INK = '38458a';
  const shape = smooth([[0.205, 0.01, -0.012, 0.008], [0.186, 0.032, -0.03, 0.024], [0.14, 0.069, -0.054, 0.038], [0.07, 0.088, -0.07, 0.044], [-0.03, 0.08, -0.066, 0.037], [-0.12, 0.05, -0.044, 0.02], [-0.18, 0.026, -0.026, 0.009]], 3), ups = [-1, -0.8, -0.62, -0.34, -0.339, -0.1, -0.099, 0.16, 0.161, 0.42, 0.421, 0.66, 0.661, 0.88, 0.881, 1];   // three broad lines a side and a dark back
  const on = coat(k, shape, shape.map(([x]) => x), () => ups, (x, n) => (n > 13 || n === 4 || n === 5 || n === 8 || n === 9 || n === 12 ? INK : n > 3 && x > 0.125 ? Y : 'ffffff'));
  fin(k, { root: [0.0, 0.074, 0], tip: [-0.13, 0.115, 0], wide: 0.24, bow: 0.02, thick: 0.006 }, (u) => (u > 0.7 ? INK : Y), 6, 6);
  fin(k, { root: [-0.08, -0.05, 0], tip: [-0.14, -0.1, 0], wide: 0.09, bow: 0.012, thick: 0.006 }, () => Y, 5, 6);
  both(k, [[-0.165, 0.02], [-0.215, 0.05], [-0.265, 0.066], [-0.245, 0.0], [-0.265, -0.066], [-0.215, -0.05], [-0.165, -0.02]], Y);
  for (const [x, y] of [[-0.2, 0.018], [-0.205, -0.02], [-0.232, 0.04], [-0.234, -0.042], [-0.226, 0.0]]) k.ball([0.0065, 0.0065, 0.005], INK, { at: [x, y, 0], seg: 5, ao: 0 });
  k.ball([0.012, 0.012, 0.016], 'ffc9b8', { at: [0.2, -0.012, 0], seg: 8, ao: 0 });   // the big pale lips it is named after
  eyes(k, on, 0.145, 0.42, 0.014, Y); oar(k, [0.05, -0.022, 0.05], 0.04, Y);
});

/** A tall thin disc: two slanted black bands on white, yellow at the back, and a long white streamer. */
export const buildBanner = () => toy((k) => {
  const INK = '29336e', Y = 'ffd93b';
  const shape = smooth([[0.2, 0.006, -0.006, 0.005], [0.17, 0.022, -0.018, 0.014], [0.13, 0.06, -0.045, 0.024], [0.06, 0.125, -0.11, 0.031], [-0.03, 0.142, -0.14, 0.028], [-0.1, 0.094, -0.1, 0.017], [-0.15, 0.03, -0.03, 0.007]], 5), xs = [0.2, 0.185, 0.17, 0.15, 0.13, 0.112, 0.0952, 0.0948, 0.075, 0.055, 0.0352, 0.0348, 0.01, -0.012, -0.0348, -0.0352, -0.058, -0.08, -0.0998, -0.1002, -0.12, -0.136, -0.15];
  const on = coat(k, shape, xs, () => [-1, -0.93, -0.78, -0.5, -0.17, 0.17, 0.5, 0.78, 0.93, 1], (x, _, up) => ((x > 0.035 && x < 0.095) || (x > -0.1 && x < -0.035) ? INK : x <= -0.1 && up > 0 ? Y : x > 0.16 && up > 0.3 ? INK : 'ffffff'),
    (x) => 0.055 * Math.min(1, Math.max(0, (0.17 - x) / 0.07), Math.max(0, (x + 0.15) / 0.05)));   // the rows lean with the bands
  both(k, [[-0.03, 0.13], [-0.12, 0.125], [-0.15, 0.06], [-0.13, 0.03], [-0.06, 0.1]], Y); both(k, [[0.0, -0.13], [-0.09, -0.19], [-0.115, -0.13], [-0.1, -0.08]], INK);
  both(k, [[-0.135, 0.02], [-0.175, 0.042], [-0.215, 0.058], [-0.205, 0.0], [-0.215, -0.058], [-0.175, -0.042], [-0.135, -0.02]], Y);
  const plume = smooth([[0.04, 0.12, 0.017], [0.0, 0.2, 0.0145], [-0.07, 0.27, 0.012], [-0.16, 0.31, 0.01], [-0.25, 0.315, 0.006]], 3); k.tube(plume.map(([x, y]): P3 => [x, y, 0]), plume.map((p) => p[2]), 'ffffff', 6, { ao: 0 });
  eyes(k, on, 0.137, 0.3, 0.0125); oar(k, [0.05, -0.03, 0.038], 0.032, Y);
});

const mid = (a: string, b: string) => [0, 2, 4].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('');
/** Loops round the upright axis, top to rim and back up inside: a jellyfish's bell. */
const bell = (k: Kit, given: [number, number, string][], ruffle: number, folds: number, N = 36) => { const rows = given.flatMap((r, i): typeof given => { const a = given[i - 1] ?? r, b = given[i + 1], c = given[i + 2] ?? b; return b ? [r, [(9 * (r[0] + b[0]) - a[0] - c[0]) / 16, (9 * (r[1] + b[1]) - a[1] - c[1]) / 16, mid(r[2], b[2])]] : [r]; }); return skin(k, rows.map(([r, y]) => Array.from({ length: N }, (_, j): P3 => {
  const a = (j / N) * Math.PI * 2, edge = Math.max(0, r - 0.13) / 0.07; return [Math.cos(a) * r * (1 + ruffle * edge * Math.cos(a * folds)), y + ruffle * 0.12 * edge * Math.cos(a * folds), Math.sin(a) * r * (1 + ruffle * edge * Math.cos(a * folds))]; })), (i) => rows[i][2], 0.85); };
/** A frilled ribbon hanging down: its width swings in and out and it twists as it goes. */
const frill = (k: Kit, a: number, out: number, long: number, wide: number, color: [string, string]) => {
  const S = 30; skin(k, Array.from({ length: S + 1 }, (_, i) => {
    const u = i / S, r = out * (1 - 0.35 * u) + 0.018 * Math.sin(u * 9 + a * 3), t = a + 1.3 * u + 0.5 * Math.sin(u * 26), w = wide * (0.55 + 0.45 * Math.sin(u * 44 + a)) * (1 - 0.75 * u) + 0.002, c: P3 = [Math.cos(a) * r, -0.01 - long * u, Math.sin(a) * r];
    return [[1, 0], [0, 0.004], [-1, 0], [0, -0.004]].map(([p, q]): P3 => [c[0] + Math.cos(t) * w * p - Math.sin(t) * q, c[1], c[2] + Math.sin(t) * w * p + Math.cos(t) * q]);
  }), (i, j) => color[j % 2 ? 1 : i % 3 ? 0 : 1], 1, 0.09);
};

/** Blue dome dusted with white dots, frilly arms in a clump, a few strings ending in little clubs. */
export const buildSpotJelly = () => toy((k) => {
  const D = '2f78ea', L = '7cc0ff';
  bell(k, [[0.002, 0.15, L], [0.05, 0.146, L], [0.1, 0.128, '559bff'], [0.145, 0.096, D], [0.176, 0.052, D], [0.192, 0.005, '3f8bff'], [0.198, -0.032, 'a8dcff'], [0.183, -0.038, 'a8dcff'], [0.14, 0.02, '1f56c0'], [0.07, 0.07, '1f56c0'], [0.002, 0.085, '1f56c0']], 0.05, 16);
  for (let i = 0; i < 64; i++) { const u = (i + 0.7) / 66, a = i * 2.39996, r = 0.193 * Math.sqrt(u), y = 0.151 - 0.02 * u - 0.14 * u ** 2.3; k.ball(0.0052 + 0.002 * (i % 3), 'ffffff', { at: [Math.cos(a) * r, y, Math.sin(a) * r], seg: 5, glow: 1, ao: 0 }); }
  for (let i = 0; i < 10; i++) frill(k, i * 0.628, 0.06 + 0.035 * (i % 2), 0.2 + 0.05 * (i % 3), 0.066, [L, 'e4f6ff']);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, long = 0.34 + 0.07 * (i % 3), pts: P3[] = [0, 0.14, 0.28, 0.43, 0.57, 0.72, 0.86, 1].map((u) => [Math.cos(a) * (0.06 + 0.06 * u), -0.1 - long * u, Math.sin(a) * (0.06 + 0.06 * u)]); k.tube(pts, [0.006, 0.0056, 0.0052, 0.0048, 0.0045, 0.0042, 0.004, 0.004], L, 4, { glow: 1, sway: 0.09, ao: 0 }).ball([0.013, 0.02, 0.013], 'd8f2ff', { at: pts[3], seg: 6, glow: 1, sway: 0.09, ao: 0 }); }
});

/** A blue bell lit warm from inside, ruffled arms down the middle, and many long threads. */
export const buildBellJelly = () => toy((k) => {
  const B = '3d8cff', W = 'ffb257';
  bell(k, [[0.002, 0.13, '6db4ff'], [0.05, 0.126, '7ab8ff'], [0.09, 0.112, 'ffc27a'], [0.125, 0.09, W], [0.155, 0.055, '8f9cf0'], [0.176, 0.01, B], [0.188, -0.04, B], [0.196, -0.07, 'b5e2ff'], [0.18, -0.072, 'b5e2ff'], [0.13, 0.01, '6f7be0'], [0.06, 0.06, W], [0.002, 0.07, W]], 0.07, 12);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.tube(([[0.06, 0.124], [0.13, 0.087], [0.172, 0.022], [0.191, -0.05]] as const).map(([r, y]): P3 => [Math.cos(a) * r, y + 0.002, Math.sin(a) * r]), [0.001, 0.0028, 0.0032, 0.002], 'c4e8ff', 4, { glow: 1, ao: 0 }); }   // ribs
  for (let i = 0; i < 4; i++) frill(k, i * 1.571, 0.045, 0.62 + 0.09 * (i % 2), 0.05, ['58a6ff', 'cdeaff']);
  for (let i = 0; i < 16; i++) { const a = i * 0.3927 + 0.1, long = 0.6 + 0.3 * ((i * 7) % 5) / 5; k.tube([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((u): P3 => [Math.cos(a) * (0.185 - 0.05 * u + 0.012 * Math.sin(u * 7 + i)), -0.06 - long * u, Math.sin(a) * (0.185 - 0.05 * u + 0.012 * Math.cos(u * 6 + i))]), [0.0036, 0.0034, 0.0032, 0.003, 0.0027, 0.0024, 0.002, 0.0015, 0.001], '9fd2ff', 3, { glow: 1, sway: 0.09, ao: 0 }); }
});
