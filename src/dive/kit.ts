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

export type P3 = [number, number, number];
interface PropOpts { yaw?: number; scale?: number; tilt?: P3; box?: boolean | string; star?: boolean }
interface AddOpts { at?: P3; rot?: P3; scale?: P3 | number; flat?: boolean; glow?: number; sway?: number; ao?: number }

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), sc = new Vector3(), col = new Color();

/** A rounded box, worked out once at size 1: for every corner its outward direction and which way it sits from the middle. three's own
 *  RoundedBoxGeometry gives the same shape with each corner repeated (900 points for 216), and redoes the sums for every box. */
const UNIT = new BoxGeometry(1, 1, 1, 5, 5, 5), BOX = UNIT.index!.array, AT = UNIT.getAttribute('position').array, SIDE = AT.map(Math.sign), OUT = AT.map((a, i) => a - SIDE[i] * 0.1);
for (let i = 0; i < OUT.length; i += 3) { const l = Math.hypot(OUT[i], OUT[i + 1], OUT[i + 2]); OUT[i] /= l; OUT[i + 1] /= l; OUT[i + 2] /= l; }
function rounded(size: P3, r: number) {
  const g = new BufferGeometry(), half = size.map((s) => s / 2), rad = Math.min(...half, r), p = new Float32Array(OUT.length);
  for (let i = 0; i < p.length; i++) p[i] = (half[i % 3] - rad) * SIDE[i] + OUT[i] * rad;
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(OUT), 3));
  return g.setIndex(new BufferAttribute(BOX, 1));
}

/** Colours are few and used thousands of times. */
const mixed = new Map<string, Color>(), colour = (hex: string) => { let c = mixed.get(hex); if (!c) mixed.set(hex, c = new Color('#' + hex)); return c; };
const more = <T extends Float32Array | Uint32Array>(a: T, need: number): T => { if (need <= a.length) return a; const b = new (a.constructor as new (n: number) => T)(Math.max(need, a.length * 2)); b.set(a); return b; };

export class Kit {
  // Plain number buffers that double when full: growing lists kept the clean-up crew busy while the loader waits. Corners are shared.
  private pos = new Float32Array(3072); private nor = new Float32Array(3072); private col = new Float32Array(3072);
  private aux = new Float32Array(3072); private cen = new Float32Array(3072); private idx = new Uint32Array(3072);
  private n = 0; private ni = 0;   // numbers used so far in the five lists, and in idx
  /** Set while adding the outside of the rock: only air is in front of it, so the water's haze must leave it alone (glow -1, see shaders.ts). */
  dry = false;
  private mode = 0; private c: P3 = [0, 0, 0]; private start = 0; private base = new Matrix4();

  private room(points: number, corners: number) {
    const n = this.n + points * 3; this.pos = more(this.pos, n); this.nor = more(this.nor, n); this.col = more(this.col, n); this.aux = more(this.aux, n); this.cen = more(this.cen, n); this.idx = more(this.idx, this.ni + corners);
  }

  /** Everything added inside fn is one prop, centred at `c`, with its own grey box. */
  prop(c: P3, fn: () => void, opts: PropOpts = {}) { this.open(c, opts); fn(); this.close(opts); }
  /** The same for a big one: each `yield` in fn is a spot where the build may pause (calm.ts). */
  *grow(c: P3, fn: () => Generator, opts: PropOpts = {}) { this.open(c, opts); yield* fn(); this.close(opts); }

  private open(c: P3, opts: PropOpts) {
    this.mode = opts.star ? 2 : 1; this.c = c; this.start = this.n;
    const t = opts.tilt ?? [0, 0, 0];
    this.base.compose(v.set(...c), q.setFromEuler(e.set(t[0], t[1] + (opts.yaw ?? 0), t[2])), sc.setScalar(opts.scale ?? 1));
  }
  private close(opts: PropOpts) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    const at = this.pos; for (let i = this.start; i < this.n; i += 3) for (let k = 0; k < 3; k++) { const c = at[i + k]; if (c < lo[k]) lo[k] = c; if (c > hi[k]) hi[k] = c; }
    this.base.identity();
    if (opts.box !== false && this.n > this.start) {
      this.mode = -1;
      const size = lo.map((l, i) => Math.max(0.05, (hi[i] - l) * (opts.box ? 0.86 : i === 1 ? 0.8 : 0.62))) as P3;
      this.add(new BoxGeometry(...size), typeof opts.box === 'string' ? opts.box : '9aa0ac', { at: [(lo[0] + hi[0]) / 2, lo[1] + size[1] / 2, (lo[2] + hi[2]) / 2], flat: true });
    }
    this.mode = 0; this.c = [0, 0, 0];
  }

  /** Draw something at another spot and size inside the current prop. */
  on(at: P3, scale: number, fn: () => void) { const was = this.base.clone(); this.base.multiply(new Matrix4().makeScale(scale, scale, scale).setPosition(...at)); fn(); this.base.copy(was); }

  add(geo: BufferGeometry, color: string, o: AddOpts = {}) {
    const g = o.flat && geo.index ? geo.toNonIndexed() : geo, first = this.n / 3;   // flat faces cannot share a corner
    const s = o.scale ?? 1;
    m4.compose(v.set(...(o.at ?? [0, 0, 0])), q.setFromEuler(e.set(...(o.rot ?? [0, 0, 0]))), typeof s === 'number' ? sc.setScalar(s) : sc.set(...s));
    g.applyMatrix4(m4.premultiply(this.base));
    if (o.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    // Straight from the arrays, not getX and friends: this loop runs for every vertex in the world while the loader waits.
    const p = g.getAttribute('position').array, n = g.getAttribute('normal').array, count = p.length / 3;
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < p.length; i += 3) { if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; }
    const list = g.index?.array, corners = list ? list.length : count; this.room(count, corners);
    const { pos, nor, col: tint, aux, cen, idx } = this; for (let i = 0; i < corners; i++) idx[this.ni++] = first + (list ? list[i] : i);
    const own = g.getAttribute('color');   // a shape can bring its own colours (the whale's skin)
    const h = Math.max(1e-3, y1 - y0), ao = o.ao ?? 0.25, glow = o.glow ?? (this.dry ? -1 : 0), sway = o.sway ?? 0, [cx, cy, cz] = this.c, mode = this.mode;
    col.copy(colour(color));
    for (let i = 0; i < count; i++) {
      const j = i * 3, y = p[j + 1], up = (y - y0) / h, k = 1 - ao * (1 - up) * (1 - up);   // darker at the foot: cheap contact shade
      if (own) col.setRGB(own.getX(i), own.getY(i), own.getZ(i));
      const w = this.n; this.n += 3;
      pos[w] = p[j]; pos[w + 1] = y; pos[w + 2] = p[j + 2]; nor[w] = n[j]; nor[w + 1] = n[j + 1]; nor[w + 2] = n[j + 2];
      tint[w] = col.r * k; tint[w + 1] = col.g * k; tint[w + 2] = col.b * k; aux[w] = mode; aux[w + 1] = glow; aux[w + 2] = sway * Math.abs(y - cy); cen[w] = cx; cen[w + 1] = cy; cen[w + 2] = cz;
    }
    geo.dispose(); g.dispose();
    return this;
  }

  /** Raw triangles (terrain, strata), already in world space. */
  tris(pos: number[], colors: number[]) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
    const count = pos.length / 3, w = this.n; this.room(count, count);
    this.pos.set(pos, w); this.nor.set(g.getAttribute('normal').array, w); this.col.set(colors, w); this.aux.fill(0, w, w + pos.length); if (this.dry) for (let i = w + 1; i < w + pos.length; i += 3) this.aux[i] = -1; this.cen.fill(0, w, w + pos.length);
    for (let i = 0; i < count; i++) this.idx[this.ni++] = w / 3 + i;
    this.n += pos.length;
    g.dispose();
  }

  build() {
    const g = new BufferGeometry(), a = (d: Float32Array) => new BufferAttribute(d.slice(0, this.n), 3), idx = this.idx.subarray(0, this.ni);
    g.setAttribute('position', a(this.pos)); g.setAttribute('normal', a(this.nor)); g.setAttribute('color', a(this.col));
    g.setIndex(new BufferAttribute(this.n > 196605 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    g.setAttribute('aAux', a(this.aux)); g.setAttribute('aCenter', a(this.cen));
    return g;
  }

  /* shorthands */
  box(size: P3, color: string, o: AddOpts & { r?: number } = {}) { return this.add(rounded(size, o.r ?? Math.min(...size) * 0.2), color, { ao: 0.12, ...o }); }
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
