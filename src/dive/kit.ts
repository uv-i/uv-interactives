/**
 * Geometry builder. Everything in the world is made in code and merged into a
 * handful of buffers: no model files to download, and the seed can vary it.
 * why not Blender glbs: the shapes are simple enough, and 0 KB beats 1 MB on 4G.
 *
 * Every vertex also knows which prop it belongs to (aCenter) and whether it is
 * the finished prop (mode 1), its grey blockout box (mode -1) or neither (0).
 * Mode 2 is a finished prop that keeps its full colour while the poster calms the rest.
 * The shader grows one and shrinks the other as the art flood passes.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, ExtrudeGeometry,
  IcosahedronGeometry, Matrix4, Quaternion, Shape, SphereGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type P3 = [number, number, number];
interface AddOpts { at?: P3; rot?: P3; scale?: P3 | number; flat?: boolean; glow?: number; sway?: number; ao?: number }

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), sc = new Vector3(), col = new Color();

/** three hands a rounded box over with every corner repeated (900 points). Its plain box knows which are the same: 216. */
const BOX = [...new BoxGeometry(1, 1, 1, 5, 5, 5).index!.array], ONCE = Array.from({ length: Math.max(...BOX) + 1 }, (_, i) => BOX.indexOf(i));
function shared(g: BufferGeometry) {
  const out = new BufferGeometry();
  for (const n of ['position', 'normal']) { const a = g.getAttribute(n).array; out.setAttribute(n, new BufferAttribute(new Float32Array(ONCE.flatMap((i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]])), 3)); }
  g.dispose(); return out.setIndex(BOX);
}

export class Kit {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = [];
  private aux: number[] = []; private cen: number[] = []; private idx: number[] = [];   // corners are shared: a third of the points to build and to draw
  private mode = 0; private c: P3 = [0, 0, 0]; private start = 0; private base = new Matrix4();

  /** Everything added inside fn is one prop, centred at `c`, with its own grey box. */
  prop(c: P3, fn: () => void, opts: { yaw?: number; scale?: number; tilt?: P3; box?: boolean | string; star?: boolean } = {}) {
    this.mode = opts.star ? 2 : 1; this.c = c; this.start = this.pos.length;
    const t = opts.tilt ?? [0, 0, 0];
    this.base.compose(v.set(...c), q.setFromEuler(e.set(t[0], t[1] + (opts.yaw ?? 0), t[2])), sc.setScalar(opts.scale ?? 1));
    fn();
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = this.start; i < this.pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], this.pos[i]); hi[k] = Math.max(hi[k], this.pos[i]); }
    this.base.identity();
    if (opts.box !== false && this.pos.length > this.start) {
      this.mode = -1;
      const size = lo.map((l, i) => Math.max(0.05, (hi[i] - l) * (opts.box ? 0.86 : i === 1 ? 0.8 : 0.62))) as P3;
      this.add(new BoxGeometry(...size), typeof opts.box === 'string' ? opts.box : '9aa0ac', { at: [(lo[0] + hi[0]) / 2, lo[1] + size[1] / 2, (lo[2] + hi[2]) / 2], flat: true });
    }
    this.mode = 0; this.c = [0, 0, 0];
  }

  /** Draw something at another spot and size inside the current prop. */
  on(at: P3, scale: number, fn: () => void) { const was = this.base.clone(); this.base.multiply(new Matrix4().makeScale(scale, scale, scale).setPosition(...at)); fn(); this.base.copy(was); }

  add(geo: BufferGeometry, color: string, o: AddOpts = {}) {
    const g = o.flat && geo.index ? geo.toNonIndexed() : geo, first = this.pos.length / 3;   // flat faces cannot share a corner
    const s = o.scale ?? 1;
    m4.compose(v.set(...(o.at ?? [0, 0, 0])), q.setFromEuler(e.set(...(o.rot ?? [0, 0, 0]))), typeof s === 'number' ? sc.setScalar(s) : sc.set(...s));
    g.applyMatrix4(m4.premultiply(this.base));
    if (o.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    // Straight from the arrays, not getX and friends: this loop runs for every vertex in the world while the loader waits.
    const p = g.getAttribute('position').array, n = g.getAttribute('normal').array, count = p.length / 3;
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < p.length; i += 3) { if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; }
    if (g.index) for (const i of g.index.array) this.idx.push(first + i); else for (let i = 0; i < count; i++) this.idx.push(first + i);
    const own = g.getAttribute('color');   // a shape can bring its own colours (the whale's skin)
    const h = Math.max(1e-3, y1 - y0), ao = o.ao ?? 0.25, glow = o.glow ?? 0, sway = o.sway ?? 0, [cx, cy, cz] = this.c, mode = this.mode;
    col.set('#' + color);
    for (let i = 0; i < count; i++) {
      const j = i * 3, y = p[j + 1], up = (y - y0) / h, k = 1 - ao * (1 - up) * (1 - up);   // darker at the foot: cheap contact shade
      this.pos.push(p[j], y, p[j + 2]);
      this.nor.push(n[j], n[j + 1], n[j + 2]);
      if (own) col.setRGB(own.getX(i), own.getY(i), own.getZ(i));
      this.col.push(col.r * k, col.g * k, col.b * k);
      this.aux.push(mode, glow, sway * Math.abs(y - cy));
      this.cen.push(cx, cy, cz);
    }
    geo.dispose(); g.dispose();
    return this;
  }

  /** Raw triangles (terrain, strata), already in world space. */
  tris(pos: number[], colors: number[]) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
    const n = g.getAttribute('normal');
    for (let i = 0; i < pos.length; i += 3) {
      this.idx.push(this.pos.length / 3); this.pos.push(pos[i], pos[i + 1], pos[i + 2]); this.nor.push(n.array[i], n.array[i + 1], n.array[i + 2]);
      this.col.push(colors[i], colors[i + 1], colors[i + 2]); this.aux.push(0, 0, 0); this.cen.push(0, 0, 0);
    }
    g.dispose();
  }

  build() {
    const g = new BufferGeometry(), a = (d: number[]) => new BufferAttribute(new Float32Array(d), 3);
    g.setAttribute('position', a(this.pos)); g.setAttribute('normal', a(this.nor)); g.setAttribute('color', a(this.col));
    g.setIndex(new BufferAttribute(this.pos.length > 196605 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.setAttribute('aAux', a(this.aux)); g.setAttribute('aCenter', a(this.cen));
    return g;
  }

  /* shorthands */
  box(size: P3, color: string, o: AddOpts & { r?: number } = {}) { return this.add(shared(new RoundedBoxGeometry(...size, 2, o.r ?? Math.min(...size) * 0.2)), color, { ao: 0.12, ...o }); }
  cyl(r0: number, r1: number, h: number, color: string, o: AddOpts & { seg?: number } = {}) { return this.add(new CylinderGeometry(r1, r0, h, o.seg ?? 20), color, { ao: 0.12, ...o }); }
  cone(r: number, h: number, color: string, o: AddOpts & { seg?: number } = {}) { return this.add(new ConeGeometry(r, h, o.seg ?? 9), color, { flat: true, ...o }); }
  ball(size: P3 | number, color: string, o: AddOpts & { seg?: number } = {}) { const s = o.seg ?? 16; return this.add(new SphereGeometry(1, s, Math.ceil(s * 0.6)), color, { ...o, scale: size }); }
  /** A rounded rock or brain coral: a lumpy icosphere. */
  lump(size: P3, color: string, detail: number, bump: number, rand: () => number, o: AddOpts = {}) {
    const g = new IcosahedronGeometry(1, detail), p = g.getAttribute('position'), a = rand() * 9, b = rand() * 9;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + bump * (Math.sin(x * 3.1 + a) * Math.cos(z * 2.7 + b) + 0.5 * Math.sin(y * 4.3 + a + b));
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return this.add(g, color, { ...o, scale: size });
  }
  extrude(pts: [number, number][], depth: number, color: string, bevel: number, o: AddOpts = {}) {
    const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, { ao: 0.1, ...o });
  }
  /** A tube along points, each with its own radius. */
  tube(path: P3[], radii: number[], color: string, sides: number, o: AddOpts = {}) {
    const rings: number[][] = [], norms: number[][] = [], t = new Vector3(), side = new Vector3(), up = new Vector3(), prev = new Vector3(0.31, 0.2, 0.93);
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      side.crossVectors(t, prev).normalize(); up.crossVectors(side, t).normalize(); prev.copy(up);
      const r: number[] = [], n: number[] = [];
      for (let k = 0; k < sides; k++) {
        const an = (k / sides) * Math.PI * 2, x = Math.cos(an), y = Math.sin(an);
        const nx = side.x * x + up.x * y, ny = side.y * x + up.y * y, nz = side.z * x + up.z * y;
        n.push(nx, ny, nz); r.push(p[0] + nx * radii[i], p[1] + ny * radii[i], p[2] + nz * radii[i]);
      }
      rings.push(r); norms.push(n);
    });
    const idx: number[] = [];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) { const l = (k + 1) % sides, a = i * sides, b = a + sides; idx.push(a + k, b + l, a + l, a + k, b + k, b + l); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(rings.flat()), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(norms.flat()), 3)); g.setIndex(idx);
    return this.add(g, color, o);
  }
}
