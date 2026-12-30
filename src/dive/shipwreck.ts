/**
 * An old wooden sailing ship, from the owner's photos: heeled over on the sand with its side stove in, ribs showing, one mast
 * leaning with rags still on the yard, one snapped. Like everything people made down here it is broken but readable.
 * Drawn bow along +x, keel at y = 0, about 2 long, then heeled and turned.
 */
import { CORALS } from './coral';
import { skin } from './giants';
import type { Kit, P3 } from './kit';
import { PAL } from './palette';
import { SHIP, clamp, ground, rng } from './sim';

const OAK = ['96656c', '835a6c', 'a57470', '775069'], BARE = '6b4d68', RAG = ['d9cbe0', 'b9a5cc'], IRON = '4a3a5c';

const beam = (u: number) => 0.33 * (u > 0.15 ? Math.sqrt(Math.max(0, 1 - ((u - 0.15) / 0.86) ** 2.3)) : 1 - 0.28 * ((0.15 - u) / 1.15) ** 2);
const keel = (u: number) => 0.55 * Math.max(0, u - 0.55) ** 2 * 1.6 + 0.12 * Math.max(0, -u - 0.7);
const rail = (u: number) => 0.4 + 0.17 * u * u + (u < -0.52 ? 0.15 : 0);
/** A spot on the hull: u from stern -1 to bow 1, v from keel 0 to rail 1, side -1 / 1. */
const hull = (u: number, v: number, s: number, out = 0): P3 => [u + 0.16 * v * Math.max(0, u - 0.6), keel(u) + (rail(u) - keel(u)) * v, s * (beam(u) * Math.min(1, v * 1.02) ** 0.42 + out)];
const N = 22, ROWS = 9, U = (i: number) => -1 + (2 * i) / N;

export function* shipwreck(k: Kit) {
  const r = rng(17), at: P3 = [SHIP.x, ground(SHIP.x, SHIP.z) - 0.07, SHIP.z];
  // Planks: each row runs bow to stern and stops where the side is stove in. Port took the hit; the rail is gnawed all along.
  const gone = (u: number, v: number, s: number) => {
    const bite = (a: number, b: number, w: number, h: number) => ((u - a) / w) ** 2 + ((v - b) / h) ** 2 < 0.85 + 0.35 * Math.sin(u * 31 + v * 17);
    return (s > 0 ? bite(0.1, 0.72, 0.36, 0.48) || bite(-0.62, 0.42, 0.13, 0.2) : bite(-0.12, 0.95, 0.3, 0.32) || bite(0.52, 0.5, 0.1, 0.17)) || (v > 0.86 && Math.sin(u * 9 + s * 2) > 0.15);
  };
  yield* k.grow(at, function* () {
    for (const s of [-1, 1]) for (let q = 0; q < ROWS; q++) {
      yield;
      const v0 = q / ROWS, v1 = (q + 0.93) / ROWS; let run: number[] = [];
      const lay = () => {
        if (run.length > 1) { const c = OAK[Math.floor(r() * 4)], ragged = () => (r() - 0.5) * 0.05; skin(k, run.map((i, n) => { const u = clamp(U(i) + (n === 0 || n === run.length - 1 ? ragged() : 0), -1, 1); return [hull(u, v0, s, 0.012), hull(u, v1, s, 0.016), hull(u, v1, s, -0.012), hull(u, v0, s, -0.012)]; }), () => c); }
        run = [];
      };
      for (let i = 0; i <= N; i++) if (gone(U(i), (v0 + v1) / 2, s)) lay(); else run.push(i);
      lay();
    }
    yield;
    // Ribs stand up out of the hole; keel, stem and the rail that is left.
    for (let i = 1; i < N; i += 1.5) { const u = U(i); for (const s of [-1, 1]) { const top = 0.78 + 0.26 * Math.abs(Math.sin(i * 2.3 + s)); k.tube([0.02, 0.2, 0.45, 0.7, 1].map((v) => hull(u, v * top, s, -0.022)), [0.022, 0.021, 0.019, 0.017, 0.011], BARE, 5, { ao: 0 }); } }
    k.tube([-1.02, -0.5, 0, 0.5, 0.8, 0.95].map((u): P3 => [u, keel(u) - 0.01, 0]).concat([[1.08, 0.44, 0], [1.1, 0.62, 0]]), [0.03, 0.034, 0.034, 0.034, 0.032, 0.03, 0.027, 0.02], BARE, 6, { ao: 0 });
    // The deck, half its boards fallen in.
    for (let i = 0; i < 17; i++) { const u = -0.94 + i * 0.105, w = beam(u) * 1.75; if (i > 6 && i < 11 && i !== 8) continue; const y = rail(u) * (u < -0.52 ? 0.83 : 0.72), cut = 0.62 + 0.38 * r(); k.box([0.088, 0.02, w * cut], OAK[i % 4], { at: [u, y + (r() - 0.5) * 0.02, (1 - cut) * w * 0.5 * (i % 2 ? 1 : -1)], rot: [(r() - 0.5) * 0.12, (r() - 0.5) * 0.08, 0], r: 0.005 }); }
    // The stern: a flat back with three dark windows, one frame still hanging.
    const back = [-0.29, 0.29].flatMap((z) => (z < 0 ? [[z * 0.45, 0.12], [z, 0.36]] : [[z, 0.36], [z * 0.45, 0.12]])) as [number, number][];
    k.extrude([back[0], back[1], [-0.27, 0.72], [-0.1, 0.78], [0.02, 0.71], [0.13, 0.77], [0.25, 0.68], back[2], back[3]], 0.035, OAK[1], 0.006, { at: [-1.0, 0, 0], rot: [0, -Math.PI / 2, 0] });
    for (const z of [-0.16, 0, 0.16]) k.box([0.03, 0.11, 0.095], PAL.dark, { at: [-1.022, 0.49, z], rot: [z * 0.4, 0, 0], r: 0.008 }).box([0.035, 0.015, 0.12], OAK[2], { at: [-1.025, 0.425, z], rot: [z ? 0 : 0.3, 0, 0], r: 0.004 });
    yield;
    // Masts: the main one leans with its yard and rags, the fore one is a stump with its top lying across the deck.
    const M = (h: number): P3 => [-0.12 - h * 0.2, 0.12 + h, h * 0.05];
    k.tube([M(0), M(0.5), M(0.98), M(1.26)], [0.036, 0.031, 0.024, 0.013], BARE, 7, { ao: 0 });
    k.tube([[-0.42, 1.02, -0.47], [-0.32, 1.05, 0], [-0.24, 0.92, 0.4]], [0.012, 0.02, 0.01], BARE, 6, { ao: 0 }).tube([[-0.26, 0.66, -0.33], [-0.23, 0.71, 0.02], [-0.2, 0.73, 0.27]], [0.009, 0.016, 0.01], BARE, 6, { ao: 0 });
    k.cyl(0.085, 0.07, 0.05, OAK[2], { at: M(0.8), rot: [0.05, 0, 0.2], seg: 10 });   // what is left of the lookout
    k.tube([[0.46, 0.1, 0.01], [0.5, 0.42, 0.015], [0.52, 0.66, 0.03]], [0.033, 0.03, 0.02], BARE, 7, { ao: 0 }).tube([[0.62, 0.5, -0.36], [0.4, 0.45, 0.02], [0.22, 0.28, 0.42]], [0.012, 0.022, 0.028], BARE, 6, { ao: 0 });
    k.tube([[0.95, 0.52, 0], [1.2, 0.66, 0.01], [1.42, 0.76, 0.02]], [0.026, 0.021, 0.01], BARE, 6, { ao: 0 });
    // Rags: strips of sail torn to different lengths, still moving.
    for (let i = 0; i < 8; i++) { const z = -0.42 + i * 0.1, l = 0.12 + 0.26 * Math.abs(Math.sin(i * 2.6 + 1)), y = 1.045 - 0.1 * Math.max(0, z), x = -0.33 + z * 0.2, w = 0.043; if (i === 4) continue; skin(k, [0, 0.35, 0.7, 1].map((t): P3[] => { const q = w * (1 - 0.55 * t * ((i % 3) / 2)), b = 0.05 * Math.sin(t * 2.4 + i); return [[x + b, y - l * t, z - q], [x + b + 0.008, y - l * t, z], [x + b, y - l * t, z + q], [x + b - 0.008, y - l * t, z]]; }), () => RAG[i % 2], 0, 0.12); }
    // Rigging that has not rotted through yet.
    for (const [a, b] of [[M(1.2), [1.3, 0.71, 0.01]], [M(1.2), [-0.95, 0.74, -0.2]], [M(0.95), [-0.2, 0.42, -0.31]], [M(0.95), [0.02, 0.42, -0.32]], [[-0.42, 1.02, -0.47], [-0.62, 0.6, -0.3]]] as [P3, P3][]) k.tube([a, a.map((v, i) => (v + b[i]) / 2 - (i === 1 ? 0.05 : 0)) as P3, b], [0.0045, 0.0045, 0.0045], IRON, 4, { ao: 0 });
    yield;
    // The reef has moved in.
    for (const [kind, u, v, s, size] of [['staghorn', 0.72, 0.98, -1, 0.42], ['cauliflower', -0.45, 1, -1, 0.42], ['sponge', -0.8, 1.02, 1, 0.45], ['rods', 0.32, 0.36, 0, 0.6], ['anemone', -0.05, 0.3, 0, 0.55]] as [string, number, number, number, number][]) {
      const [x, y, z] = hull(u, v, s, -0.03); k.on([x, y - 0.02, z], size, () => CORALS[kind].grow(k, r));
    }
    for (let i = 0; i < 34; i++) { const u = -0.95 + r() * 1.8, v = 0.12 + r() * 0.5, s = r() < 0.5 ? 1 : -1; if (gone(u, v, s)) continue; const a = 0.009 + r() * 0.012; k.ball([a, a, a * 0.8], i % 3 ? PAL.cream : 'c9b6e8', { at: hull(u, v, s, 0.018), seg: 5, ao: 0 }); }
  }, { yaw: SHIP.yaw, tilt: [0.3, 0, 0.035] });
  yield;
  // What spilled out of the hole: loose planks, a barrel, the anchor on its chain. Each lies on its own bit of floor.
  const lie = (dx: number, dz: number, up: number, yaw: number, draw: () => void, tilt: P3 = [0, 0, 0]) => { const x = SHIP.x + dx, z = SHIP.z + dz; if (Math.abs(ground(x, z) - at[1]) < 0.3) k.prop([x, ground(x, z) + up, z], draw, { yaw, tilt }); };
  for (const [x, z, yaw, l] of [[0.52, 0.3, 0.4, 0.34], [0.62, -0.05, 1.7, 0.26], [0.48, -0.42, 2.4, 0.3], [0.44, 0.62, 1.1, 0.28], [0.18, 1.12, 0.1, 0.22]]) lie(x, z, 0.02, yaw, () => k.box([l, 0.022, 0.06], OAK[Math.floor(r() * 4)], { r: 0.006 }), [0.1, 0, 0.12]);
  lie(0.6, 0.5, 0.05, 0.7, () => { for (const [x, w] of [[-0.07, 0.062], [0, 0.074], [0.07, 0.062]]) k.cyl(w, w, 0.066, OAK[2], { at: [x, 0, 0], rot: [0, 0, Math.PI / 2], seg: 11 }); for (const x of [-0.036, 0.036]) k.cyl(0.072, 0.072, 0.014, IRON, { at: [x, 0, 0], rot: [0, 0, Math.PI / 2], seg: 11 }); });
  lie(0.42, 0.95, 0.05, 0.5, () => { k.tube([[0, 0.3, 0], [0, 0, 0]], [0.016, 0.02], IRON, 6).tube([[-0.13, 0.09, 0], [-0.08, 0.02, 0], [0, -0.01, 0], [0.08, 0.02, 0], [0.13, 0.09, 0]], [0.008, 0.017, 0.022, 0.017, 0.008], IRON, 6).box([0.17, 0.022, 0.022], OAK[1], { at: [0, 0.25, 0], rot: [0, 1.57, 0], r: 0.006 }); }, [0.95, 0, 0.2]);
}
