import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Boats and the ship are built from boxes in code, not modelled in Blender.
 *
 * why: each vessel becomes exactly TWO draw calls (a lit body + its glowing
 * lights), needs no download, and can be reshaped by editing numbers.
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

const _c = new Color();

/** Give every vertex a colour; `pick` receives the vertex position. */
function paint(g: BufferGeometry, pick: string | ((x: number, y: number, z: number) => string)): BufferGeometry {
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    _c.set(typeof pick === 'string' ? pick : pick(pos.getX(i), pos.getY(i), pos.getZ(i)));
    col.set([_c.r, _c.g, _c.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
  return paint(new BoxGeometry(w, h, d).translate(x, y, z), color);
}

/**
 * A hull: a subdivided box squeezed into a pointed bow, a narrow keel and a
 * rising bow line. `draft` = how much sits under the water.
 */
function hull(len: number, beam: number, height: number, draft: number, segZ: number, colors: [string, string]) {
  const g = new BoxGeometry(beam, height, len, 2, 2, segZ);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getZ(i) / (len / 2);                 // -1 stern … 1 bow
    const u = pos.getY(i) / height + 0.5;              // 0 keel … 1 deck
    const bow = t > 0.3 ? 1 - Math.pow((t - 0.3) / 0.7, 1.6) * 0.96 : 1;
    const stern = t < -0.75 ? 1 - ((-t - 0.75) / 0.25) * 0.25 : 1;
    const keel = 0.5 + 0.5 * u;
    pos.setX(i, pos.getX(i) * bow * stern * keel);
    pos.setY(i, pos.getY(i) + Math.pow(Math.max(0, t), 2) * height * 0.22 * u);
    pos.setZ(i, pos.getZ(i) + u * Math.max(0, t) * len * 0.04);
  }
  g.translate(0, height / 2 - draft, 0);
  g.computeVertexNormals();
  const deckY = height - draft - 0.001;
  return paint(g, (_x, y) => (y >= deckY - height * 0.1 ? colors[1] : colors[0]));
}

/** A window: a small quad on a wall. side: 'x+' | 'x-' | 'z+' | 'z-'. */
function pane(w: number, h: number, x: number, y: number, z: number, side: string, color: string) {
  const g = new PlaneGeometry(w, h);
  if (side === 'x+') g.rotateY(Math.PI / 2);
  else if (side === 'x-') g.rotateY(-Math.PI / 2);
  else if (side === 'z-') g.rotateY(Math.PI);
  return paint(g.translate(x, y, z), color);
}

const WARM = '#ffcf85';

/** Small fishing boat: dark hull, pale deck line, white cabin, red roof, lit windows. */
export function buildBoat(): VesselGeometry {
  const body = [
    hull(4.6, 1.7, 1.0, 0.35, 6, ['#232d3a', '#d8d4c8']),
    box(1.05, 0.85, 1.35, 0, 1.07, -0.55, '#e4e0d4'),          // cabin
    box(1.3, 0.12, 1.65, 0, 1.55, -0.55, '#a8332a'),           // roof
    paint(new CylinderGeometry(0.03, 0.03, 0.9, 5).translate(0, 2.05, -0.9), '#3a3a3a'), // mast
    paint(new TorusGeometry(0.17, 0.055, 5, 10).rotateY(Math.PI / 2).translate(0.56, 1.05, -0.9), '#d8552c'), // life ring
    box(0.5, 0.3, 0.6, 0, 0.8, 1.0, '#6b4a2e'),                // crate on the foredeck
  ];
  const lights = [
    pane(0.7, 0.34, 0, 1.18, 0.131, 'z+', WARM),
    pane(0.75, 0.34, 0.531, 1.18, -0.4, 'x+', WARM),
    pane(0.75, 0.34, -0.531, 1.18, -0.4, 'x-', WARM),
    pane(0.5, 0.3, 0, 1.18, -1.231, 'z-', WARM),
    paint(new SphereGeometry(0.08, 6, 5).translate(0, 2.52, -0.9), '#fff1c4'), // masthead lamp
  ];
  return { body: mergeGeometries(body)!, lights: mergeGeometries(lights)! };
}

/** Deterministic 0..1 so the same windows are dark on every visit. */
function rand(i: number) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }

/** Big multi-deck ship: long hull, three stepped decks, bridge, funnel, rows of lit windows. */
export function buildShip(): VesselGeometry {
  const L = 34, B = 7;
  // [width, height, length, centre z, floor y]
  const decks: [number, number, number, number, number][] = [
    [6.0, 1.7, 21, -2.0, 2.4],
    [5.2, 1.6, 16, -2.5, 4.1],
    [4.4, 1.5, 11, -3.0, 5.7],
  ];
  const body: BufferGeometry[] = [
    hull(L, B, 3.6, 1.2, 12, ['#18213a', '#c9ccd4']),
    ...decks.map(([w, h, d, z, y]) => box(w, h, d, 0, y + h / 2, z, '#d6d8de')),
    box(5.4, 1.4, 3.6, 0, 7.9, 1.4, '#e2e4ea'),                                   // bridge
    paint(new CylinderGeometry(1.0, 1.25, 3.0, 8).translate(0, 8.7, -5.5), '#a02c26'), // funnel
    paint(new CylinderGeometry(1.03, 1.0, 0.7, 8).translate(0, 10.5, -5.5), '#16181c'), // funnel cap
    paint(new CylinderGeometry(0.06, 0.06, 3.2, 5).translate(0, 10.2, 1.4), '#2a2a2a'), // mast
  ];

  const lights: BufferGeometry[] = [];
  let n = 0;
  const row = (y: number, halfW: number, z0: number, z1: number, step: number, w: number, h: number) => {
    for (let z = z0; z <= z1; z += step) {
      for (const s of [1, -1]) {
        if (rand(++n) < 0.22) continue; // some cabins are dark
        lights.push(pane(w, h, s * (halfW + 0.01), y, z, s > 0 ? 'x+' : 'x-', WARM));
      }
    }
  };
  row(1.75, 3.45, -11, 5, 1.5, 0.42, 0.42);                                  // portholes in the hull
  decks.forEach(([w, h, d, z, y]) => row(y + h * 0.55, w / 2, z - d / 2 + 1, z + d / 2 - 1, 1.25, 0.6, 0.55));
  for (let x = -2; x <= 2; x += 1) lights.push(pane(0.7, 0.5, x, 8.05, 3.21, 'z+', '#cfe6ff')); // bridge glass
  lights.push(
    paint(new SphereGeometry(0.16, 6, 5).translate(2.9, 8.2, 1.4), '#ff3b30'),   // port = red
    paint(new SphereGeometry(0.16, 6, 5).translate(-2.9, 8.2, 1.4), '#35e06a'),  // starboard = green
    paint(new SphereGeometry(0.2, 6, 5).translate(0, 11.9, 1.4), '#ffffff'),     // masthead
  );
  return { body: mergeGeometries(body)!, lights: mergeGeometries(lights)! };
}
