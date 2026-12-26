import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Boats and the ship are built from boxes and rods in code, not modelled in Blender.
 *
 * why: each vessel becomes exactly TWO draw calls (a lit body + its glowing
 * lights) however many parts it has, needs no download, and can be reshaped
 * by editing numbers.
 * Rejected: Blender models exported as glb — better silhouettes, but a
 * modelling/export round-trip per tweak and extra network weight.
 * Upgrade path: swap `buildBoat` / `buildShip` for glb loaders; callers only
 * need `{ body, lights }`.
 *
 * Local axes for every vessel: +z = bow, +y = up, y = 0 is the waterline.
 */
export interface VesselGeometry {
  /** Lit by the scene (vertex-coloured). */
  body: BufferGeometry;
  /** Windows and lamps — drawn unlit so they glow. */
  lights: BufferGeometry;
}

type P3 = [number, number, number];
type Pick = string | ((x: number, y: number, z: number) => string);

const _c = new Color();
const UP = new Vector3(0, 1, 0);

/**
 * Colour a geometry PER FACE (`pick` receives the face's centre).
 * why per face, not per vertex: vertex colours blend across a triangle, which
 * turns a painted stripe into a gradient. Un-sharing the vertices keeps
 * stripes and bands hard-edged, like the rest of the low-poly world.
 */
function paint(src: BufferGeometry, pick: Pick): BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    _c.set(typeof pick === 'string' ? pick : pick(x, y, z));
    for (let k = 0; k < 3; k++) col.set([_c.r, _c.g, _c.b], (i + k) * 3);
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, color: Pick) {
  return paint(new BoxGeometry(w, h, d).translate(x, y, z), color);
}

/** A thin bar between two points: railings, masts, booms, davits. */
function rod(a: P3, b: P3, r: number, color: string) {
  const A = new Vector3(...a), B = new Vector3(...b);
  const g = new CylinderGeometry(r, r, A.distanceTo(B), 5);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return paint(g, color);
}

/** Posts along `pts` (deck level) joined by a top rail and a mid rail. */
function railing(pts: P3[], h: number, r: number, color: string): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  pts.forEach((p, i) => {
    out.push(rod(p, [p[0], p[1] + h, p[2]], r, color));
    const q = pts[i + 1];
    if (!q) return;
    out.push(rod([p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], r, color));
    out.push(rod([p[0], p[1] + h * 0.5, p[2]], [q[0], q[1] + h * 0.5, q[2]], r * 0.8, color));
  });
  return out;
}

interface HullPaint { bottom: string; side: string; stripe: string; rail: string; deck: string }

/**
 * A hull: a subdivided box squeezed into a pointed bow, a narrow keel and a
 * rising bow line, painted in bands (anti-fouling red below the waterline,
 * hull colour, a thin stripe, a pale rail). `draft` = how much sits under water.
 */
function hull(len: number, beam: number, height: number, draft: number, segZ: number, c: HullPaint) {
  // Painted while it is still a plain box, so the bands follow the hull's own
  // lines after it is bent (the bow rises; a world-height test would not).
  const g = paint(new BoxGeometry(beam, height, len, 2, 6, segZ), (_x, y) => {
    const u = y / height + 0.5;                        // 0 keel … 1 deck
    if (u > 0.999) return c.deck;                      // the top face
    if (u < draft / height + 0.08) return c.bottom;
    if (u > 0.84) return c.rail;
    if (u > 0.67) return c.stripe;
    return c.side;
  });
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getZ(i) / (len / 2);                 // -1 stern … 1 bow
    const u = pos.getY(i) / height + 0.5;
    const bow = t > 0.3 ? 1 - Math.pow((t - 0.3) / 0.7, 1.6) * 0.96 : 1;
    const stern = t < -0.75 ? 1 - ((-t - 0.75) / 0.25) * 0.25 : 1;
    const keel = 0.5 + 0.5 * u;
    pos.setX(i, pos.getX(i) * bow * stern * keel);
    pos.setY(i, pos.getY(i) + Math.pow(Math.max(0, t), 2) * height * 0.22 * u);
    pos.setZ(i, pos.getZ(i) + u * Math.max(0, t) * len * 0.04);
  }
  g.translate(0, height / 2 - draft, 0);
  g.computeVertexNormals();
  return g;
}

/** A window: a small quad on a wall. side: 'x+' | 'x-' | 'z+' | 'z-'. */
function pane(w: number, h: number, x: number, y: number, z: number, side: string, color: string) {
  const g = new PlaneGeometry(w, h);
  if (side === 'x+') g.rotateY(Math.PI / 2);
  else if (side === 'x-') g.rotateY(-Math.PI / 2);
  else if (side === 'z-') g.rotateY(Math.PI);
  return paint(g.translate(x, y, z), color);
}

function lamp(r: number, p: P3, color: string) {
  return paint(new SphereGeometry(r, 6, 5).translate(...p), color);
}

const WARM = '#ffcf85';
const WHITE = '#e9ecf2';
const FRAME = '#2a3348';   // dark band the windows sit in

/** Small fishing boat: banded hull, cabin with trim, mast and boom, deck gear, lit windows. */
export function buildBoat(): VesselGeometry {
  const body: BufferGeometry[] = [
    hull(4.6, 1.7, 1.0, 0.35, 8, { bottom: '#7a2e24', side: '#27394d', stripe: '#c9a227', rail: '#e8e2d2', deck: '#8a6a45' }),
    // cabin: walls, dark window band, roof with a trim line, door
    box(1.05, 0.85, 1.35, 0, 1.07, -0.55, '#e4e0d4'),
    box(1.07, 0.4, 1.37, 0, 1.18, -0.55, FRAME),
    box(1.34, 0.1, 1.7, 0, 1.55, -0.55, '#a8332a'),
    box(1.18, 0.06, 1.52, 0, 1.47, -0.55, '#f3efe4'),
    box(0.36, 0.62, 0.03, 0.2, 0.98, -1.24, '#5b3d26'),
    // on the roof: radar bar, horn, exhaust stack
    box(0.5, 0.06, 0.1, 0, 1.72, -0.3, '#d9dde3'),
    rod([0, 1.6, -0.3], [0, 1.7, -0.3], 0.04, '#3a3a3a'),
    rod([-0.35, 1.5, -1.05], [-0.35, 2.0, -1.05], 0.06, '#2b2b2b'),
    // mast, cross-arm, cargo boom and its stay
    rod([0, 1.6, -0.9], [0, 2.75, -0.9], 0.035, '#3a3a3a'),
    rod([-0.32, 2.35, -0.9], [0.32, 2.35, -0.9], 0.025, '#3a3a3a'),
    rod([0, 1.75, -0.9], [0, 2.3, -2.05], 0.03, '#6b4a2e'),
    rod([0, 2.7, -0.9], [0, 2.3, -2.05], 0.012, '#1c1c1c'),
    // aft deck: net winch, fish crates, a coil of floats
    paint(new CylinderGeometry(0.2, 0.2, 0.7, 8).rotateZ(Math.PI / 2).translate(0, 0.9, -1.75), '#4a4f55'),
    box(0.08, 0.36, 0.08, -0.4, 0.83, -1.75, '#2f3338'),
    box(0.08, 0.36, 0.08, 0.4, 0.83, -1.75, '#2f3338'),
    // foredeck: crates and a hatch
    box(0.5, 0.3, 0.6, -0.18, 0.82, 0.95, '#2f6f9e'),
    box(0.42, 0.24, 0.5, 0.3, 0.79, 0.6, '#c9a227'),
    box(0.42, 0.22, 0.5, -0.16, 1.08, 0.95, '#b8552c'),
    // hatch: stands clear of the sloping deck (a 0.06 slab cut through it at a
    // shallow angle and flickered)
    box(0.5, 0.14, 0.5, 0, 0.76, 1.55, '#6b4a2e'),
    // life ring on the cabin, fenders (old tyres) over the side
    paint(new TorusGeometry(0.17, 0.055, 5, 10).rotateY(Math.PI / 2).translate(0.56, 1.05, -0.9), '#d8552c'),
    ...[-1.2, 0.2].flatMap((z) => [0.8, -0.8].map((x) =>
      paint(new TorusGeometry(0.13, 0.055, 5, 9).rotateY(Math.PI / 2).translate(x, 0.33, z), '#15171a'))),
    // orange floats along the stern rail
    ...[-0.45, -0.15, 0.15, 0.45].map((x) => paint(new SphereGeometry(0.09, 6, 5).translate(x, 0.76, -2.15), '#f26a1b')),
    // bow rail
    ...railing([[0.62, 0.72, 1.2], [0.42, 0.78, 1.75], [0.12, 0.86, 2.3]], 0.34, 0.02, WHITE),
    ...railing([[-0.62, 0.72, 1.2], [-0.42, 0.78, 1.75], [-0.12, 0.86, 2.3]], 0.34, 0.02, WHITE),
    // stern flag
    rod([0.6, 0.65, -2.2], [0.6, 1.35, -2.2], 0.018, '#3a3a3a'),
    box(0.02, 0.2, 0.32, 0.6, 1.24, -2.37, '#c2352d'),
  ];
  const lights = [
    // panes sit 0.015 off the wall band (was 0.006: too close to tell apart far away)
    pane(0.7, 0.3, 0, 1.18, 0.15, 'z+', WARM),
    pane(0.36, 0.3, 0.55, 1.18, -0.2, 'x+', WARM),
    pane(0.36, 0.3, 0.55, 1.18, -0.75, 'x+', WARM),
    pane(0.36, 0.3, -0.55, 1.18, -0.2, 'x-', WARM),
    pane(0.36, 0.3, -0.55, 1.18, -0.75, 'x-', WARM),
    pane(0.3, 0.26, -0.25, 1.18, -1.25, 'z-', WARM),
    lamp(0.07, [0, 2.8, -0.9], '#fff1c4'),          // masthead
    lamp(0.05, [0.62, 1.64, -0.1], '#ff3b30'),      // port = red
    lamp(0.05, [-0.62, 1.64, -0.1], '#35e06a'),     // starboard = green
    lamp(0.06, [0, 1.42, -1.3], '#ffd9a0'),         // work light over the aft deck
  ];
  return { body: mergeGeometries(body)!, lights: mergeGeometries(lights)! };
}

/** Deterministic 0..1 so the same windows are dark on every visit. */
function rand(i: number) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }

/** Big multi-deck ship: banded hull, three stepped decks with railings, lifeboats, bridge, funnel, masts. */
export function buildShip(): VesselGeometry {
  const L = 34, B = 7;
  // [width, height, length, centre z, floor y]
  const decks: [number, number, number, number, number][] = [
    [6.0, 1.7, 21, -2.0, 2.4],
    [5.2, 1.6, 16, -2.5, 4.1],
    [4.4, 1.5, 11, -3.0, 5.7],
  ];
  const body: BufferGeometry[] = [
    hull(L, B, 3.6, 1.2, 14, { bottom: '#7a2a24', side: '#1b2742', stripe: '#1b2742', rail: '#e4e6ec', deck: '#8b7557' }),
  ];

  // Each deck: walls, a dark band for the windows, a roof slab that overhangs
  // (the overhang's shadow line is what makes the decks read as layers).
  decks.forEach(([w, h, d, z, y]) => {
    body.push(
      box(w, h, d, 0, y + h / 2, z, '#d6d8de'),
      box(w + 0.03, h * 0.46, d - 0.8, 0, y + h * 0.55, z, FRAME),
      box(w + 0.7, 0.14, d + 0.7, 0, y + h + 0.07, z, '#aab0bd'),
    );
    // railing round the roof = the walkway of the deck above
    const rz: number[] = [];
    for (let s = z - d / 2; s <= z + d / 2 + 0.01; s += d / Math.round(d / 2.2)) rz.push(s);
    for (const side of [1, -1]) {
      body.push(...railing(rz.map((s): P3 => [side * (w / 2 + 0.28), y + h + 0.14, s]), 0.6, 0.04, WHITE));
    }
  });

  // Main-deck railing: straight along the sides, then following the bow in.
  // Bow points = the hull's own outline at deck level (see `hull`).
  const bowLine: P3[] = [[3.0, 2.58, 8.6], [2.45, 2.7, 11.3], [1.62, 2.86, 14.0], [0.7, 3.05, 16.7], [0.05, 3.19, 18.3]];
  for (const side of [1, -1]) {
    const pts: P3[] = [];
    for (let z = -15.5; z <= 6.01; z += 2.15) pts.push([side * 3.3, 2.4, z]);
    body.push(...railing([...pts, ...bowLine.map(([x, y, z]): P3 => [side * x, y, z])], 0.7, 0.045, WHITE));
  }
  body.push(...railing([[-3.0, 2.4, -16.8], [0, 2.4, -16.8], [3.0, 2.4, -16.8]], 0.7, 0.045, WHITE)); // across the stern

  // Lifeboats hanging on davits beside the second deck
  for (const side of [1, -1]) {
    for (const z of [-8.2, -4.6, -1.0]) {
      const x = side * 3.45;
      body.push(
        box(0.75, 0.5, 2.3, x, 4.75, z, '#e86a1c'),
        box(0.8, 0.14, 2.4, x, 5.06, z, '#f4f1ea'),
        rod([side * 2.7, 5.95, z - 0.9], [x, 5.45, z - 0.9], 0.05, '#3b4252'),
        rod([side * 2.7, 5.95, z + 0.9], [x, 5.45, z + 0.9], 0.05, '#3b4252'),
      );
    }
  }

  body.push(
    // bridge with wings, window band and roof
    box(5.4, 1.4, 3.6, 0, 7.9, 1.4, '#e2e4ea'),
    box(5.43, 0.56, 3.63, 0, 8.05, 1.4, FRAME),
    box(7.6, 0.16, 1.5, 0, 7.28, 2.2, '#aab0bd'),
    box(5.9, 0.14, 4.1, 0, 8.67, 1.4, '#aab0bd'),
    // radar mast: pole, cross-arm, scanner bar, dome
    rod([0, 8.7, 1.4], [0, 12.0, 1.4], 0.08, '#2a2a2a'),
    rod([-1.1, 10.6, 1.4], [1.1, 10.6, 1.4], 0.05, '#2a2a2a'),
    box(1.5, 0.12, 0.22, 0, 9.5, 1.4, '#d9dde3'),
    paint(new SphereGeometry(0.42, 8, 6).translate(1.6, 9.05, 0.4), '#eef0f4'),
    // funnel: red with a white band and a black cap, two vents beside it
    paint(new CylinderGeometry(1.0, 1.25, 3.0, 10).translate(0, 8.7, -5.5), (_x, y) => (y > 9.2 && y < 9.75 ? '#f1f1ee' : '#a02c26')),
    paint(new CylinderGeometry(1.03, 1.0, 0.7, 10).translate(0, 10.5, -5.5), '#16181c'),
    ...[1.5, -1.5].flatMap((x) => [
      rod([x, 7.2, -7.6], [x, 8.1, -7.6], 0.16, '#d6d8de'),
      paint(new SphereGeometry(0.26, 7, 5).translate(x, 8.2, -7.6), '#d6d8de'),
    ]),
    // foredeck: cargo hatch, containers, foremast with a crane boom
    box(3.4, 0.3, 2.6, 0, 2.75, 10.2, '#6f7684'),
    box(1.5, 0.9, 2.2, -0.85, 3.35, 10.2, '#b8452d'),
    box(1.5, 0.9, 2.2, 0.85, 3.35, 10.2, '#2f7d9e'),
    box(1.4, 0.8, 1.6, 0, 3.3, 12.7, '#d9a441'),
    rod([0, 2.9, 14.6], [0, 8.6, 14.6], 0.09, '#2a2a2a'),
    rod([0, 4.2, 14.6], [0, 6.4, 11.0], 0.06, '#c9a227'),
    rod([0, 8.4, 14.6], [0, 6.4, 11.0], 0.02, '#1c1c1c'),
    // aft deck: small deckhouse, tender, flag staff
    box(3.2, 1.0, 2.2, 0, 2.9, -14.4, '#d6d8de'),
    box(3.5, 0.12, 2.5, 0, 3.46, -14.4, '#aab0bd'),
    rod([0, 2.4, -16.7], [0, 4.7, -16.7], 0.05, '#2a2a2a'),
    box(0.04, 0.6, 1.0, 0, 4.35, -17.25, '#c2352d'),
  );

  const lights: BufferGeometry[] = [];
  let n = 0;
  const row = (y: number, halfW: number, z0: number, z1: number, step: number, w: number, h: number) => {
    for (let z = z0; z <= z1; z += step) {
      for (const s of [1, -1]) {
        if (rand(++n) < 0.22) continue; // some cabins are dark
        lights.push(pane(w, h, s * (halfW + 0.03), y, z, s > 0 ? 'x+' : 'x-', WARM));
      }
    }
  };
  row(1.75, 3.45, -11, 5, 1.5, 0.42, 0.42);                                  // portholes in the hull
  decks.forEach(([w, h, d, z, y]) => row(y + h * 0.55, w / 2, z - d / 2 + 1, z + d / 2 - 1, 1.25, 0.6, 0.5));
  for (let x = -2; x <= 2; x += 1) lights.push(pane(0.7, 0.42, x, 8.05, 3.23, 'z+', '#cfe6ff')); // bridge glass, front
  for (const s of [1, -1]) lights.push(pane(2.6, 0.42, s * 2.73, 8.05, 1.4, s > 0 ? 'x+' : 'x-', '#cfe6ff')); // and sides

  // String of lamps from the bow mast over the masthead and funnel to the stern
  const string: P3[] = [[0, 8.6, 14.6], [0, 12.0, 1.4], [0, 11.0, -5.5], [0, 4.7, -16.7]];
  for (let i = 0; i < string.length - 1; i++) {
    const a = string[i], b = string[i + 1];
    const steps = Math.round(Math.hypot(b[1] - a[1], b[2] - a[2]) / 1.15);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const sag = Math.sin(t * Math.PI) * 0.5;       // the line hangs between its ends
      lights.push(lamp(0.1, [0, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t], k % 2 ? '#ffd27a' : '#fff4d6'));
    }
  }
  lights.push(
    lamp(0.16, [3.8, 7.6, 2.2], '#ff3b30'),    // port = red (bridge wing tip)
    lamp(0.16, [-3.8, 7.6, 2.2], '#35e06a'),   // starboard = green
    lamp(0.2, [0, 12.1, 1.4], '#ffffff'),      // masthead
    lamp(0.14, [0, 8.7, 14.6], '#ffffff'),     // foremast
  );
  return { body: mergeGeometries(body)!, lights: mergeGeometries(lights)! };
}
