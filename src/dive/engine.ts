/**
 * The dive's engine: scene, camera, input and the frame loop.
 * why plain three and not react-three-fiber: everything here changes every
 * frame, so React would only sit in between, and it is code a phone need not download.
 * React talks to it through the small api returned by createDive.
 */
import {
  Box3, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Points, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer, type Material, type ShaderMaterial, Vector4, Quaternion } from 'three';
import * as S from './sim';
import { createSound } from './sound';
import { ALL_ON, useDive, nextNote } from './store';
import { U, waveAt, backMaterial, beamMaterial, bendMaterial, shoalMaterial, faceMaterial, glassMaterial, haloMaterial, pointMaterial, rayMaterial, skyMaterial, topMaterial, worldMaterial } from './shaders';
import { PAL } from './palette';
import { EYE, LAMP_AT, SCREWS, SHOULDER, WRIST, buildArm, buildDrill, buildGlass, buildJaw, buildSub } from './submarine';
import { buildBanner, buildBellJelly, buildGolden, buildSpotJelly, buildSweetlips } from './fish';
import { breathe, calm } from './calm';
import { buildHammerhead, buildShark, buildTurtle, buildWhale } from './giants';
import { createWhale } from './whale';
import { HALOS, buildJar } from './city';
import { loadRoom, type Room } from './room';
import { LAMP, SCREEN, buildBoat, buildBottle, buildCloud, buildCrate, buildGull, buildOffGlass, buildOffLamp, buildScrew, buildSun, buildWorld, matrixFrom, slice } from './world';

export interface DiveEls { canvas: HTMLCanvasElement; tag: HTMLElement; play: HTMLElement; coach: HTMLElement; tether: HTMLElement; needle: SVGElement; metres: Element }
export type DiveApi = Awaited<ReturnType<typeof createDive>>;

// Pixels the canvas draws to begin with (govern() adds more where there is room). Fill rate, not triangles, is what weak GPUs run out of.
const BUDGET = { low: 0.9e6, medium: 1.3e6, high: 3.2e6 }, MAX_DPR = { low: 2, medium: 1.5, high: 2 };
const FOV = 22, TAN = 2 * Math.tan((FOV * Math.PI) / 360);
const HERO = { x: 1.0, y: -1.95, z: 1.75, yaw: -Math.PI + 0.52, scale: 1.42 };
// The sub shrinks as the camera moves in: big enough to love on the poster,
// small enough that the same block becomes a deep sea.
const PLAY_SCALE = 0.34;
// At the mountain's shoulder as the ending camera sees it, with open air between it and the sea.
// RAYS: where each ray meets the water (x, z, width). Every one must clear the land on its way.
const RAYS = [[-2.3, 1.5, 0.2], [-1.6, 2.1, 0.13], [-0.95, 1.7, 0.24], [-0.3, 2.3, 0.17]];
const SUNSET = new Vector3(-4.0, 0.95, -2.1), NOON = new Vector3(-0.5, 1.15, 0.72).normalize(), EVENING = new Vector3(-0.95, 0.72, 0.14).normalize();
/** Clouds: start x, height, z, size, how far each drifts. */
const CLOUDS = [[-0.9, 3.1, -2.9, 0.95, 4.4], [0.7, 2.5, -1.6, 1.05, 3.2], [-0.4, 3.75, -3.3, 0.7, 4.2], [-3.3, 2.75, 0.9, 0.6, 3.0]];
const { lerp, smooth, clamp } = S;
/** The sea's colour at each light, from the shallows down: turquoise, green reef, ink, cobalt, violet, rose. */
const MOODS = [[1.04, 1.04, 1], [0.8, 1.14, 0.98], [0.62, 0.74, 0.95], [0.72, 1, 1.22], [1.25, 0.72, 1.3], [1.7, 0.72, 1.12]];
/** Where a depth lies between those, blended. */
const moodAt = (y: number) => { const p = S.PICKUPS; let i = 0; while (i < p.length - 2 && y < p[i + 1].y) i++; const u = smooth(p[i].y, p[i + 1].y, y); return MOODS[i].map((v, c) => lerp(v, MOODS[i + 1][c], u)); };
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const NB = 110, NP = 90, NS = 60, ND = 90, NG = 16, NL = 24, NX = 7 + NG + NL;     // bubbles, plankton, sparks, pearls + 18 city lamps and 6 jellyfish + gold trail + halo

/** Stages between two frames of the loader. Only the count matters: it is what `onStep` is measured against. */
const STEPS = 16;

export async function createDive(els: DiveEls, opts: { tier: 'low' | 'medium' | 'high'; seed: number; room: boolean }, onStep: (done: number) => void, onRoom: () => void) {
  // why: the build used to be one long task, which froze the loader on a phone. A timer, not
  // requestAnimationFrame, so a tab opened in the background still finishes loading.
  let steps = 0;
  const step = () => { onStep(Math.min(1, ++steps / STEPS)); return new Promise<void>((r) => setTimeout(r, 8)); };
  const { canvas } = els, stage = canvas.parentElement!, set = useDive.setState, get = useDive.getState;
  const gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.info.autoReset = true;
  const scene = new Scene(), cam = new PerspectiveCamera(FOV, 1, 0.5, 320);
  // The studio is on screen as soon as it has downloaded, while the ocean is still being built behind it. No studio (an old
  // browser, a lost connection)? Then the page opens on the ocean alone, as it did before there was one.
  let room: Room | null = null, late = false, dead = false, early: (() => void) | null = null;
  const studio = !opts.room ? null : loadRoom(gl).then(async (r) => {
    if (late) { r.dispose(); return; }
    const first = new Scene(), sheet = skyMaterial(), quad = new PlaneGeometry(2, 2), bg = new Mesh(quad, sheet); bg.frustumCulled = false; bg.renderOrder = 0.5; first.add(bg, r.group);
    early = () => {   // a still, drawn again only if the window changes
      const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight), f = r.frame(w, h), D = f.H / TAN;
      gl.setPixelRatio(Math.min(devicePixelRatio || 1, MAX_DPR[opts.tier], Math.sqrt(BUDGET[opts.tier] / (w * h)))); gl.setSize(w, h, false);
      cam.aspect = w / h; cam.position.set(r.look.x + Math.sin(r.yaw) * Math.cos(r.el) * D, r.look.y + Math.sin(r.el) * D, r.look.z + Math.cos(r.yaw) * Math.cos(r.el) * D); cam.lookAt(r.look); cam.setViewOffset(w, h, f.ox * w, f.oy * h, w, h);
      gl.render(first, cam);
    };
    await gl.compileAsync(first, cam); await breathe(); if (late) { r.dispose(); return; }
    early(); addEventListener('resize', early); trash.push(sheet, quad, r); room = r; onRoom();
  }).catch((err) => { console.warn('The studio did not load:', err); });
  const sound = createSound(), rand = S.rng(opts.seed ^ 0x51ed);
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(t: T) => { trash.push(t); return t; };
  const mesh = (g: BufferGeometry, m: Material, order = 0) => { const o = new Mesh(keep(g), keep(m)); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };

  /* ---------------------------------------------------------------- scenery */
  const sky = skyMaterial(); mesh(new PlaneGeometry(2, 2), sky, 0.5);   // after everything solid: only the pixels nothing covers get painted
  const world = keep(worldMaterial()), glossy = keep(worldMaterial(1));
  await step();
  // The world in slabs of depth over one set of points: a slab out of view costs nothing. Decided per camera, right before each drawing.
  const slabs = (await calm(slice(await buildWorld(opts.seed, step)))).map((o) => ({ ...o, mesh: mesh(o.geo, world) })), panes: Mesh[] = []; await step();
  const seen = new Frustum(), pv = new Matrix4(), tide = new Box3(new Vector3(-3.1, -0.4, -3.1), new Vector3(3.1, 0.3, 3.1));
  scene.onBeforeRender = (_r, _s, c) => {
    seen.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const p = c.matrixWorld.elements;
    for (const o of slabs) o.mesh.visible = (!o.behind || p[12 + o.behind.axis] < -S.HALF) && seen.intersectsBox(o.box);
    const glass = U.uCalm.value > 0.001 || seen.intersectsBox(tide); for (const o of panes) o.visible = glass;   // down there only the waterline is left of it
  };

  const strip = (n: number, at: (u: number) => [number, number], rows: number[]) => {   // vertical sheet, from the ground (k = 0) up to the surface (1)
    const pos: number[] = [], k: number[] = [];
    for (let i = 0; i < n; i++) for (let r = 0; r < rows.length - 1; r++) {
      if ([i, i + 1].every((ii) => S.ground(...at(-S.HALF + (2 * S.HALF * ii) / n)) > 0.05)) continue;   // dry land
      const q = (ii: number, rr: number) => { const u = -S.HALF + (2 * S.HALF * ii) / n, [x, z] = at(u), kk = rows[rr]; pos.push(x, Math.min(S.ground(x, z), 0) - 0.015, z); k.push(kk); };
      q(i, r); q(i + 1, r); q(i + 1, r + 1); q(i, r); q(i + 1, r + 1); q(i, r + 1);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aK', new BufferAttribute(new Float32Array(k), 1)); return g;
  };
  // All four sides: an inner wall of water and an outer pane of glass. Culling shows the
  // right one from any angle, and closes the sides once the camera is in there with the sub.
  const W = S.HALF, back = backMaterial(), face = faceMaterial(), rows = [0, 0.4, 0.8, 0.95, 0.985, 1];
  const I = W - 0.01, O = W + 0.004;
  for (const at of [(u) => [u, -I], (u) => [-u, I], (u) => [-I, -u], (u) => [I, u]] as ((u: number) => [number, number])[]) mesh(strip(70, at, [0, 1]), back);
  for (const at of [(u) => [u, O], (u) => [-u, -O], (u) => [O, -u], (u) => [-O, u]] as ((u: number) => [number, number])[]) panes.push(mesh(strip(70, at, rows), face, 5));
  {
    const n = opts.tier === 'low' ? 56 : 90, g = new PlaneGeometry(2 * W, 2 * W, n, n).rotateX(-Math.PI / 2), p = g.getAttribute('position'), a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) a[i] = smooth(-2.2, 0.12, S.ground(p.getX(i), p.getZ(i)));
    const ix = g.index!.array, dry = (i: number) => S.ground(p.getX(i), p.getZ(i)) > 0.15, wet: number[] = [];   // no sea under the island: it would stick out where the rock behind has broken away
    for (let i = 0; i < ix.length; i += 3) if (!(dry(ix[i]) && dry(ix[i + 1]) && dry(ix[i + 2]))) wet.push(ix[i], ix[i + 1], ix[i + 2]);
    g.setIndex(wet); g.setAttribute('aShore', new BufferAttribute(a, 1)); mesh(g, topMaterial(), 1);
  }
  let shafts: Mesh;
  {
    const T: number[] = [], UU: number[] = [], WW: number[] = [], E: number[] = [], N = 28;
    for (const [x, z, wd] of RAYS) {
      const at = (j: number, u: number) => { T.push((2 * j) / N); UU.push(u); WW.push(wd); E.push(x, 0, z); };
      for (let j = 0; j < N; j++) for (const [u0, u1] of [[-1, 0], [0, 1]]) { at(j, u0); at(j + 1, u0); at(j + 1, u1); at(j, u0); at(j + 1, u1); at(j, u1); }
    }
    const g = new BufferGeometry(); for (const [n, d, k] of [['aT', T, 1], ['aU', UU, 1], ['aW', WW, 1], ['aE', E, 3], ['position', E, 3]] as [string, number[], number][]) g.setAttribute(n, new BufferAttribute(new Float32Array(d), k));
    shafts = mesh(g, rayMaterial(), 2);
  }
  const sun = mesh(buildSun(), world), halo2 = mesh(new PlaneGeometry(1, 1), haloMaterial(), 3);

  await step();

  /* -------------------------------------------------------------- the submarine */
  const sub = new Group(), hull = new Group(); scene.add(sub); sub.add(hull);
  const blades = buildScrew(), screws = SCREWS.map(([at, size]) => { const o = mesh(blades, glossy); o.position.set(...at); o.scale.set(size * 1.3, size, size); return o; });
  hull.add(mesh(await calm(buildSub()), glossy), mesh(buildGlass(), glassMaterial(), 2), ...screws);
  const cones = (() => {   // one beam from each lamp
    const g = new CylinderGeometry(0.7, 0.07, 2.4, 32, 12, true).rotateZ(-Math.PI / 2).translate(1.2, 0, 0), p = g.getAttribute('position'), k = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) k[i] = (1 - p.getX(i) / 2.4) ** 2;
    g.setAttribute('aK', new BufferAttribute(k, 1)); const m = beamMaterial('ff9a2e', 0.075);
    return [1, -1].map((side) => { const c = mesh(g, m, 3); hull.add(c); c.position.set(EYE[0] + 0.03, EYE[1], side * EYE[2]); c.rotation.set(0, -side * 0.1, -0.12); return c; });
  })();
  // Two arms: a grabber that opens near a light and snaps shut on it, and a drill on the other side.
  const armGeo = keep(buildArm()), jawGeo = keep(buildJaw()), arms = [1, -1].map((side) => {
    const g = new Group(); g.position.set(SHOULDER[0], SHOULDER[1], side * SHOULDER[2]); hull.add(g);
    const add = (geo: BufferGeometry) => { const m = new Mesh(geo, glossy); m.frustumCulled = false; g.add(m); return m; };
    add(armGeo); const tool = side > 0 ? [add(jawGeo), add(jawGeo)] : [add(keep(buildDrill()))];
    tool.forEach((m) => m.position.set(...WRIST)); if (tool[1]) tool[1].rotation.x = Math.PI;
    return { g, tool };
  });
  // The light just caught, held in the claw for a moment so the grab can be read.
  const caught = new Mesh(keep(new SphereGeometry(0.1, 16, 12)), keep(new MeshBasicMaterial({ color: '#fff0c2' }))); caught.position.set(WRIST[0] + 0.29, WRIST[1], WRIST[2]); arms[0].g.add(caught);
  let grab = 0, snapT = 9, open = 0.1, bit = 0, whirr = 0, reachT = 0;

  await step();

  /* ------------------------------------------------------------------- life */
  const inst = (g: BufferGeometry, n: number) => { const m = new InstancedMesh(keep(g), world, n); m.frustumCulled = false; scene.add(m); keep(m); return m; };
  const M = new Matrix4(), gullM = new Matrix4(), wingM = new Matrix4(), gullE = new Euler();
  /** Three schools, one species each. x, y, z: what they swim round. pack: 1 = strung out in a ring, 0.2 = shoulder to shoulder. */
  const SCHOOLS = [
    { n: 16, x: -1.1, y: -1.75, z: 0.7, dir: 1, pack: 1, size: 0.5, build: buildBanner },
    { n: 10, x: 1.7, y: -2.9, z: 0.5, dir: -1, pack: 1, size: 0.5, build: buildGolden },
    { n: 15, x: 0.35, y: -3.35, z: 0.55, dir: 1, pack: 0.2, size: 0.56, build: buildSweetlips },
  ];
  const bodies: BufferGeometry[] = []; for (const b of [...SCHOOLS.map((o) => o.build), buildBellJelly, buildSpotJelly]) { await breathe(); bodies.push(b()); } await breathe();
  const crateMesh = inst(buildCrate(), S.CRATES.length), jarMesh = inst(buildJar(), S.JARS.length), swimmers = (g: BufferGeometry, n: number, mat: ShaderMaterial) => { g.setAttribute('aSwim', new InstancedBufferAttribute(new Float32Array(n * 2), 2)); const m = inst(g, n); m.material = mat; return m; },
    supple = keep(shoalMaterial('SHOAL')), pulsing = keep(shoalMaterial('JELLY')), schoolMesh = SCHOOLS.map((o, i) => swimmers(bodies[i], o.n + (i === 1 ? 7 : 0), supple)), jellyMesh = bodies.slice(3).map((g) => swimmers(g, 3, pulsing));   // the 7 extra golden ones live in the wells
  const fish = SCHOOLS.flatMap((o, school) => Array.from({ length: o.n }, (_, i) => ({ school, i, a: rand() * 6.3 * o.pack, r: 0.25 + rand() * 0.6, h: (rand() - 0.5) * 0.7, z: rand() * 0.8, s: o.size * (0.85 + rand() * 0.3), sp: o.pack < 1 ? 1 : 0.8 + rand() * 0.4, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, yaw: 0, turn: 0, beat: rand() * 6 })));
  /** How one of many holds its body: turn = curve of the spine, beat = where the tail is in its stroke. */
  const pose = (m: InstancedMesh, i: number, turn: number, beat: number) => { const a = m.geometry.getAttribute('aSwim'); a.setXY(i, turn, beat); a.needsUpdate = true; };
  const jellies = Array.from({ length: 6 }, (_, i) => ({ x: -2.3 + i * 0.62 + rand() * 0.3, y: -2.9 - rand() * 1.4, z: 0.9 + rand() * 1.0, s: 0.34 + rand() * 0.34, p: rand() * 6 }));

  const cloudMesh = inst(buildCloud(), CLOUDS.length), boatMesh = inst(buildBoat(), 3), gull = buildGull(), gullMesh = inst(gull.body, 8), wingMesh = inst(gull.wing, 16);
  await breathe();
  const BOATS: [number, number, number, string][] = [[-0.66, -0.36, -1.5, PAL.red], [-1.24, -0.2, -1.72, PAL.coral[0]], [0.85, -0.95, 0.5, PAL.coral[3]]];   // two tied to the jetty, one out fishing
  BOATS.forEach((b, i) => boatMesh.setColorAt(i, new Color('#' + b[3])));
  // Rings spread from the boats and the jetty's outer posts.
  [[-1.07, -0.81], [-0.83, -0.81], [-1.07, -0.07], [-0.83, -0.07]].forEach(([x, z], i) => U.uTouch.value[3 + i].set(x, z, 0, 0));
  BOATS.forEach(([x, z, yw], i) => U.uTouch.value[i].set(x, z, Math.cos(yw) * 0.13, -Math.sin(yw) * 0.13));
  // Half the flock circles the lighthouse, half works the water off the jetty.
  const gulls = Array.from({ length: 8 }, (_, i) => ({ x: i % 2 ? 0 : S.LIGHTHOUSE.x, z: i % 2 ? -0.5 : S.LIGHTHOUSE.z, r: (i % 2 ? 0.6 : 0.85) + rand() * 0.5, y: (i % 2 ? 0.75 : 1.75) + rand() * 0.6, a: i * 1.7 + rand(), sp: (0.28 + rand() * 0.14) * (i % 3 ? 1 : -1), s: 0.42 + rand() * 0.14 }));
  await step();
  /* the two giants: one mesh each, bent along the path it swims */
  const giant = (body: BufferGeometry) => { const m = keep(bendMaterial()); return { g: mesh(body, m), bend: m.uniforms.uBend.value as Vector4, beat: m.uniforms.uBeat }; };
  const whale = giant(buildWhale()); await breathe(); const shark = giant(buildShark()); await breathe(); const hammer = giant(buildHammerhead()); await breathe();
  const moves = createWhale(); let whaleY = -1, spoutT = 0;
  /* what changes every dive: a bottle in a new hiding place, and sea turtles that keep passing, now one alone, now with little ones */
  const bottle = mesh(buildBottle(), world), turtleGeo = await calm(buildTurtle()), turtles = [0, 1, 2].map(() => { const g = new Group(); scene.add(g); g.add(mesh(turtleGeo.body, world)); const fins = [0, 1].map((i) => { const f = mesh(turtleGeo.fin, world); f.position.set(0.1, -0.005, i ? -0.1 : 0.1); g.add(f); return f; }); return { g, fins }; });
  const hidden = { bottle: null as S.V2 | null, clock: 0, at: 0, u: 0, dir: 1, y: 0, tilt: 0, n: 0, out: false }; let hid = -1;
  const hide = () => { hid = (hid + 1 + Math.floor(Math.random() * (S.BOTTLES.length - 1))) % S.BOTTLES.length; Object.assign(hidden, { bottle: S.BOTTLES[hid], clock: 0, at: 7 + Math.random() * 16, u: 0, dir: Math.random() < 0.5 ? -1 : 1, tilt: Math.random() - 0.5, n: 1 + Math.floor(Math.random() * 3) }); };
  hide();
  /** The whale noticing the sub during a dive. k: how much it has turned to look, 0..1. */
  const notice = { u: 0, k: 0, left: 0, rest: 4, x: 1.95, y: -2.5, side: 0, time: 0 };
  const fwd = new Vector3(), upV = new Vector3(), sideV = new Vector3(), basis = new Matrix4();
  /** Nose along f, belly away from up. */
  const aim = (o: Mesh, f: Vector3, up: Vector3) => { f.normalize(); sideV.crossVectors(f, up).normalize(); upV.crossVectors(sideV, f); o.quaternion.setFromRotationMatrix(basis.makeBasis(f, upV, sideV)); };
  /** On the poster it does as it likes in the open water behind the sub. During the dive it circles in the deep, never at an even pace. */
  const whaleAt = (time: number, z: number, out: Vector3) => { const m = moves.at(time), a = time * 0.3 + 0.7 * Math.sin(time * 0.13); out.set(lerp(m.x, 1.55 + 0.85 * Math.cos(a), z), lerp(m.y, -2.85 + 0.25 * Math.sin(time * 0.3) * Math.sin(time * 0.11 + 1), z), lerp(m.z, 0.25 + 0.8 * Math.sin(a), z)); const c = 0.65 * notice.k * z; out.x += (notice.x - out.x) * c; out.y += (notice.y - out.y) * c; out.z += (0.85 - out.z) * c; return m; };
  const sharkAt = (time: number, out: Vector3) => { const a = time * 0.36 + 0.8 * Math.sin(time * 0.17) + 0.4 * Math.sin(time * 0.37); return out.set(-1.5 + 0.95 * Math.cos(a), -2.55 + 0.15 * Math.sin(time * 0.5), 1.25 + 0.36 * Math.sin(a)); };
  /** Round and round the machine, close to the sand, now slower, now faster. */
  const hammerAt = (time: number, out: Vector3) => { const a = 2 - time * 0.3 - 0.7 * Math.sin(time * 0.19), G = S.GUARD, r = 1 + 0.06 * Math.sin(time * 0.23), x = G.x + G.rx * r * Math.cos(a), z = G.z + G.rz * r * Math.sin(a); return out.set(x, S.ground(x, z) + G.up + 0.05 * Math.sin(time * 0.6), z); };
  const before = new Vector3(), after = new Vector3(), curl = new Vector3(), bank = new Vector3(), inv = new Quaternion();
  /** How sharply a path turns here, as an arrow toward the inside of the turn. Returns the speed. */
  const curve = (path: (time: number, out: Vector3) => unknown, time: number, here: Vector3) => {
    path(time - 0.35, before); path(time + 0.35, after); before.subVectors(here, before); after.sub(here); const far = (before.length() + after.length()) / 2;
    curl.copy(after.normalize()).sub(before.normalize()).divideScalar(Math.max(far, 0.25)); return far / 0.35;
  };
  /** Ease the spine toward that turn. max: how far it can arch, side: how far it can bend sideways (fish only). */
  const flex = (o: typeof whale, free: number, max: number, side: number, dt: number) => {
    curl.applyQuaternion(inv.copy(o.g.quaternion).invert()).multiplyScalar(o.g.scale.x * free); const k = ease(5, dt), c = (v: number, lim: number) => Math.min(lim, Math.max(-lim, v));
    o.bend.x += (c(curl.y, max) - o.bend.x) * k; o.bend.y += (c(curl.z, side) - o.bend.y) * k;
  };
  const spine = new Vector3(0, 1, 0), heading = new Vector3(0, 0, 1);
  /** Carry `up` along with the nose, then roll it toward `want` at a speed a heavy animal could manage. Without this it flips over in one frame. */
  const rollTo = (up: Vector3, nose: Vector3, want: Vector3, dt: number) => {
    up.addScaledVector(nose, -up.dot(nose)).normalize(); want.addScaledVector(nose, -want.dot(nose)); const sure = Math.min(1, want.length() * 1.5);
    const turn = Math.atan2(nose.dot(sideV.crossVectors(up, want)), up.dot(want)); up.applyAxisAngle(nose, Math.max(-2 * dt, Math.min(2 * dt, turn * ease(3, dt) * sure)));
  };
  const beam = (() => {
    const len = 3.6, g = new CylinderGeometry(0.46, 0.06, len, 32, 10, true).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), p = g.getAttribute('position'), k = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) k[i] = (1 - p.getX(i) / len) ** 1.4;
    g.setAttribute('aK', new BufferAttribute(k, 1)); const m = mesh(g, beamMaterial('ffd98a', 0.5, false), 6); m.position.set(...LAMP); return m;
  })();

  /* ------------------------------------------------------- the next pickup */
  const orb = new Group(), gold = keep(new MeshBasicMaterial({ color: '#ffc23c' })), pale = keep(new MeshBasicMaterial({ color: '#fff0c2' }));
  orb.add(new Mesh(keep(new SphereGeometry(0.085, 20, 14)), pale)); const ring = new Mesh(keep(new TorusGeometry(0.15, 0.016, 8, 36)), gold), ring2 = new Mesh(ring.geometry, gold); orb.add(ring, ring2); scene.add(orb);

  // The last light, on its way from the claw into the machine. The dark glass goes when it lands.
  const parcel = new Mesh(keep(new SphereGeometry(0.05, 16, 12)), pale), offGlass = mesh(buildOffGlass(), world), offLamp = mesh(buildOffLamp(), world); scene.add(parcel);
  /* Leaving for another page: the camera flies to the place that page belongs to. */
  const trip = { t: -1, at: new Vector3(), pos: new Vector3(), look: new Vector3(), dist: 3 };
  let alone = 0;   // 0..1: under the reef with no light yet
  let lit = 0;   // the lighthouse: 0 dark, 1 shining. It is the reason to dive, so it only comes on at the very end.
  orb.add(new Mesh(keep(new SphereGeometry(0.085, 20, 14)), pale));
  const NT = NB + NP + NS + ND + NX, pp = new Float32Array(NT * 3), pa = new Float32Array(NT * 3), pt = new Float32Array(NT * 3).fill(1);
  const pg = new BufferGeometry(), attr = (n: string, a: Float32Array) => { const b = new BufferAttribute(a, 3); b.setUsage(35048); pg.setAttribute(n, b); return b; };
  const aPos = attr('position', pp), aA = attr('aP', pa); attr('aTint', pt);
  const pm = keep(pointMaterial()); keep(pg); const pts = new Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
  const vel = new Float32Array(NT * 3), life = new Float32Array(NT);
  const tint = (i: number, hex: string) => { const c = new Color('#' + hex); pt.set([c.r, c.g, c.b], i * 3); };
  for (let i = NB; i < NB + NP; i++) { pp.set([(rand() - 0.5) * 5.6, -1.6 - rand() * 3.2, 0.4 + rand() * 2.4], i * 3); tint(i, i % 3 ? '9ff5e6' : 'ffd98a'); life[i] = rand() * 6; }
  for (let i = NB + NP; i < NT; i++) tint(i, 'ffd36b');
  for (let i = NB + NP + NS; i < NB + NP + NS + ND; i++) tint(i, 'f2fbff');
  let nb = 0, ns = 0, nd = 0;
  /** Water thrown up where something big breaks the surface. */
  const splash = (x: number, z: number, n: number, power: number) => { if (n > 20) U.uSplash.value.set(x, z, 0); for (let k = 0; k < n; k++) { const i = NB + NP + NS + (nd = (nd + 1) % ND), a = Math.random() * 6.28, r = Math.random(); pp.set([x + Math.cos(a) * 0.22, 0.02, z + Math.sin(a) * 0.3], i * 3); vel.set([Math.cos(a) * r * power * 0.55, power * (1.1 - 0.7 * r) * (0.6 + 0.5 * Math.random()), Math.sin(a) * r * power * 0.55], i * 3); life[i] = 1; } };
  const bubble = (x: number, y: number, z: number, vx: number, vy: number, size: number) => { const i = nb = (nb + 1) % NB; pp.set([x, y, z], i * 3); vel.set([vx, vy, 0], i * 3); pa.set([size, 0.9, 0], i * 3); life[i] = 1; };
  const sparks = (x: number, y: number, n: number, power: number) => { for (let k = 0; k < n; k++) { const i = NB + NP + (ns = (ns + 1) % NS), a = Math.random() * 6.28, v = power * (0.4 + Math.random()); pp.set([x, y, S.PLANE_Z + 0.1], i * 3); vel.set([Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.5) * v], i * 3); life[i] = 1; } };
  const PEARLS = Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 7.5; return { x: lerp(S.PICKUPS[4].x, S.PICKUPS[5].x, t), y: lerp(S.PICKUPS[4].y, S.PICKUPS[5].y, t) + 0.3 * Math.sin(t * Math.PI * 1.5) }; });
  const away = S.newSub({ x: 99, y: 0 }); let got: boolean[] = [], city = 0, woke = 0;
  const wellAt = S.WELLS.map(([x, z]) => ({ x, y: S.ground(x, z) + 0.24, z, rest: 0 })), burst = { well: 0, t: 9 };
  for (let i = 0; i < HALOS.length; i++) tint(NB + NP + NS + ND + 6 + i, HALOS[i][3] ? 'ff8fd4' : '5ff0dc');
  for (let i = 0; i < 6; i++) tint(NB + NP + NS + ND + NL + i, '4aa0ff');

  /* ------------------------------------------------------------------ state */
  let s = S.newSub(), prev = { x: s.x, y: s.y }, crates = S.newCrates(), t = 0, acc = 0, zoomT = 0, sheet = 0, dawn = 0, faceT = 1, yaw = -0.25, pitch = 0, stretch = 0, shake = 0, kick = 0;
  let cx = s.x, cy = s.y, artOn = true, scrollP = 0, bumpIn = 0, spin = 0, shipT = -1, shipZ = 0, beamK = 1, w = 1, h = 1, detail = 1, frames = 0;
  const SHIP = { let: 0.55, lit: 1.3, end: 3.1 }, parcelFrom = new Vector3();   // seconds after the last light is caught
  const L = { physics: 1, light: 1, sound: 0, juice: 1, artBg: 1 };
  const keys = new Set<string>(); let ptr: { x: number; y: number } | null = null, goal: S.V2 | null = null, auto = false, dash = false, lastTap = 0;
  const from = { x: 0, y: 0, t: 0 };                                   // where and when the finger went down
  let quake = 0, still = 0, steered = 0, scrollGoal = 0, scrollVel = 0;            // seconds without steering, distance steered
  // Looking around the finished block: turn, tilt, zoom, and the point being looked at.
  const orb3 = { yaw: 0, pitch: 0, zoom: 1, yawTo: 0, pitchTo: 0, zoomTo: 1, vyaw: 0, at: new Vector3(), atTo: new Vector3() };
  const shot = { ox: 0, oy: 0, H: 18 }, fingers = new Map<number, { x: number; y: number }>(), right3 = new Vector3(), up3 = new Vector3();
  let inRoom = 0, half2 = false, born = 1;   // inRoom: 1 = the studio, 0 = the block alone. half2: the art stops half way across, because it is still being made. born: 0 = the block is still inside the monitor
  let lookT = 0, resting = false, cloudT = 0, centre = 0;   // centre: 0 = the block beside the words, 1 = centre stage while someone turns it
  const machineAt = new Vector3(...SCREEN), lampPos = new Vector3(), v3 = new Vector3(), subWorld = new Vector3();
  U.uArtR.value = 20; U.uArtPos.value.set(HERO.x, HERO.y, HERO.z); U.uPhys.value = U.uLight.value = U.uJuice.value = 1; U.uDawn.value = U.uDeep.value = 0;

  const on = (l: S.Layer) => { const g = get(); return g.mode === 'hero' ? true : g.ended ? g.toggles[l] : g.count > S.LAYERS.indexOf(l); };
  /** The slider of the light just caught, 0..1. Every other layer runs as designed (0.5). */
  const toyOf = (l: S.Layer) => { const g = get(); return g.mode !== 'hero' && !g.ended && S.LAYERS[g.count - 1] === l ? g.toy : 0.5; };
  const half = (v: number, a: number, b: number) => (v < 0.5 ? lerp(a, 1, v * 2) : lerp(1, b, v * 2 - 1));   // 1 in the middle, a and b at the ends
  let callIn = 0;   // counts down after the pitch slider moves, so the whale is called once and not at every step
  /** A short buzz on phones that can (Android; iPhones ignore it). Bumps wait their turn, or scraping along a wall never stops buzzing. */
  const still3 = matchMedia('(prefers-reduced-motion: reduce)'); let buzzed = 0;
  function buzz(ms: number | number[], bump = false) {
    if (still3.matches || navigator.userActivation?.hasBeenActive === false || (bump && performance.now() - buzzed < 250)) return;
    buzzed = performance.now(); navigator.vibrate?.(ms);
  }
  function reach(i: number) {
    set({ count: i + 1, note: null, toy: 0.5 }); auto = false; grab = 1; snapT = 0; buzz(i === 0 ? [20, 40, 70] : 28);   // Physics lands heavier
    const p = S.PICKUPS[i];
    // The snap happens at the claw, not where the light was floating.
    v3.copy(caught.position); arms[0].g.localToWorld(v3); sparks(v3.x, v3.y, 10, 0.9);
    // The Sound layer has to be audible at the moment it arrives.
    const heard = S.LAYERS[i] === 'sound'; if (heard) L.sound = 1;
    sound.pickup(i, heard); sparks(p.x, p.y, 16, 1.3); for (let k = 0; k < 10; k++) bubble(p.x + (Math.random() - 0.5) * 0.3, p.y, S.PLANE_Z, (Math.random() - 0.5) * 0.7, 0.4 + Math.random() * 0.5, 0.03 + Math.random() * 0.05);
    if (i === 0) { L.physics = Math.max(L.physics, 0.55); S.shove(crates, s); quake = 1; }   // gravity and water arrive in one thump
    if (i > 0) kick = 1;
    if (i === 5) shipT = 0;
  }

  /* ------------------------------------------------------------------ input */
  const isKey: Record<string, [number, number]> = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1] };
  const norm = (k: string) => (k.length === 1 ? k.toLowerCase() : k);
  const typing = (e: Event) => (e.target as HTMLElement | null)?.closest?.('a,button,input,textarea') != null;
  const sailing = () => get().mode === 'sail' && !get().ended;
  const scrolling = () => get().mode === 'scroll' && !get().ended;
  const scrollBy = (d: number) => { scrollGoal = clamp(scrollGoal + d, 0, 1); };
  const looking = () => { lookT = orb3.zoomTo > 1.15 ? 8 : 4; resting = false; if (!get().looking) set({ looking: true }); };
  const turn = (dx: number, dy: number) => { orb3.yawTo -= dx; orb3.pitchTo = clamp(orb3.pitchTo + dy, -0.24, 0.85); indoors(); looking(); };
  /** The studio has two walls: stay on the open side of it. */
  const indoors = () => { if (inRoom > 0.5) { orb3.yawTo = clamp(orb3.yawTo, -0.55, 0.55); orb3.pitchTo = clamp(orb3.pitchTo, -0.18, 0.27); } };
  /** Zoom keeping the point under (x, y) still, like a map. */
  function zoomAt(x: number, y: number, f: number) {
    const was = orb3.zoomTo, z = clamp(was * f, 1, inRoom > 0.5 ? 1.6 : 4), k = (1 - was / z) * (shot.H * orb3.zoom / was);
    right3.setFromMatrixColumn(cam.matrixWorld, 0); up3.setFromMatrixColumn(cam.matrixWorld, 1);
    orb3.atTo.addScaledVector(right3, ((x - (0.5 - shot.ox) * w) / h) * k).addScaledVector(up3, (-(y - (0.5 - shot.oy) * h) / h) * k).multiplyScalar(Math.min(1, (z - 1) / 0.5));
    hold(); orb3.zoomTo = z; looking();
  }
  const hold = () => { const k = inRoom > 0.5 ? 4 : 1; orb3.atTo.set(clamp(orb3.atTo.x, -2.8 * k, 2.8 * k), clamp(orb3.atTo.y, -2.5 * k, 2.5 * k + 3), clamp(orb3.atTo.z, -2.8 * k, 2.8 * k)); };
  /** Slide the view so the block follows the pointer. */
  function pan(dx: number, dy: number) {
    const k = (shot.H * orb3.zoom) / orb3.zoomTo / h;
    right3.setFromMatrixColumn(cam.matrixWorld, 0); up3.setFromMatrixColumn(cam.matrixWorld, 1);
    orb3.atTo.addScaledVector(right3, -dx * k).addScaledVector(up3, dy * k); hold(); looking();
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? h : 1);
    if (scrolling()) scrollBy(d / (h * 5)); else if (!sailing()) { const r = canvas.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-clamp(d, -120, 120) * (e.ctrlKey ? 0.01 : 0.0022))); }
  };
  const down = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.tagName === 'INPUT') return;   // the slider's own arrow keys
    if (scrolling()) { const d = ({ ArrowDown: 0.035, ArrowUp: -0.035, PageDown: 0.14, PageUp: -0.14, ' ': typing(e) ? 0 : 0.14, End: 1, Home: -1 } as Record<string, number>)[e.key]; if (d) { scrollBy(d); e.preventDefault(); } return; }
    if (!sailing()) { const m = isKey[norm(e.key)]; if (m && e.shiftKey) pan(-m[0] * 60, m[1] * 60); else if (m) turn(-m[0] * 0.18, m[1] * 0.12); else if (e.key === '+' || e.key === '=') zoomAt(w / 2, h / 2, 1.2); else if (e.key === '-') zoomAt(w / 2, h / 2, 1 / 1.2); return; }
    const k = norm(e.key);
    if (isKey[k]) { keys.add(k); e.preventDefault(); } else if (k === ' ' && !typing(e)) { if (!e.repeat) dash = true; e.preventDefault(); }
  };
  const up = (e: KeyboardEvent) => { keys.delete(norm(e.key)); };
  const place = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; };
  /* One finger, three jobs: steer the sub, pull the sea past (scroll mode), or turn the block.
     why a virtual scroll and not the page's own: on a phone the page scroll slides the
     address bar and rubber-bands the whole screen, which breaks the illusion. */
  const pd = (e: PointerEvent) => {
    if (typing(e) || e.button > 1) return;
    if (e.button === 1) e.preventDefault(); midDrag = e.button === 1;
    stage.setPointerCapture(e.pointerId); place(e); fingers.set(e.pointerId, { ...ptr! }); from.x = ptr!.x; from.y = ptr!.y; from.t = e.timeStamp; goal = null; scrollVel = orb3.vyaw = 0;
    if (!sailing() || midDrag) { ptr = null; return; }
    if (e.timeStamp - lastTap < 280) dash = true; lastTap = e.timeStamp;
  };
  const pmv = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId); if (!f) return;
    if (ptr) { place(e); return; }
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, dx = x - f.x, dy = y - f.y;
    if (sailing()) return;
    if (scrolling()) { scrollBy(-dy / (h * 4.8)); scrollVel = lerp(scrollVel, -dy / (h * 4.8) * 60, 0.35); }
    else if (fingers.size === 2) {
      const o = [...fingers.values()].find((v) => v !== f)!, a = Math.hypot(f.x - o.x, f.y - o.y), b = Math.hypot(x - o.x, y - o.y);
      pan(dx / 2, dy / 2); if (a > 10) zoomAt((x + o.x) / 2, (y + o.y) / 2, b / a);
    } else if (midDrag) pan(dx, dy); else { turn(dx * 0.0065, dy * 0.005); orb3.vyaw = lerp(orb3.vyaw, -dx * 0.0065 * 60, 0.35); }
    f.x = x; f.y = y;
  };
  const clear = (e: PointerEvent) => {
    // A tap on the lit machine is a press on its label. A drag that starts there still turns the block.
    if (e.type === 'pointerup' && fingers.size === 1 && !midDrag && machine.r) {
      const f = fingers.get(e.pointerId);
      if (f && e.timeStamp - from.t < 300 && Math.hypot(f.x - from.x, f.y - from.y) < 10 && Math.hypot(f.x - machine.x, f.y - machine.y) < machine.r) els.play.click();
    }
    fingers.delete(e.pointerId); if (!ptr) return;
    // A quick tap means "go there": the sub carries on after the finger lifts.
    if (e.type === 'pointerup' && e.timeStamp - from.t < 300 && Math.hypot(ptr.x - from.x, ptr.y - from.y) < 14) {
      const p = project(sub.position.x, sub.position.y, S.PLANE_Z), u = playH / h; goal = { x: s.x + (ptr.x - p.x) * u, y: s.y + (p.y - ptr.y) * u }; goalT = 0;
    }
    ptr = null;
  }, blur = () => { ptr = goal = null; auto = false; keys.clear(); fingers.clear(); };
  // Stops Windows' middle-click auto-scroll from taking the drag.
  const noAuto = (e: MouseEvent) => { if (e.button === 1) e.preventDefault(); };
  const machine = { x: 0, y: 0, r: 0 };   // the lit arcade screen in pixels; r is 0 while it cannot be played
  let tripU = 0, midDrag = false, goalT = 0, playH = 3;
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
  stage.addEventListener('pointerdown', pd); stage.addEventListener('pointermove', pmv); stage.addEventListener('pointerup', clear); stage.addEventListener('pointercancel', clear); stage.addEventListener('wheel', wheel, { passive: false }); stage.addEventListener('mousedown', noAuto);

  const screen = { x: 0, y: 0 };
  const project = (x: number, y: number, z: number) => { v3.set(x, y, z).project(cam); screen.x = (v3.x * 0.5 + 0.5) * w; screen.y = (0.5 - v3.y * 0.5) * h; return screen; };
  function input(): S.Input {
    let x = 0, y = 0;
    for (const k of keys) { x += isKey[k][0]; y += isKey[k][1]; }
    if (ptr) { const p = project(sub.position.x, sub.position.y, sub.position.z), dx = ptr.x - p.x, dy = p.y - ptr.y, d = Math.hypot(dx, dy), k = d < 14 ? 0 : Math.min(1, d / 90) / d; x += dx * k; y += dy * k; }
    if (x || y) { goal = null; auto = false; }
    // Steering for them: straight at the light. The route between lights is always clear (sim.check.mjs sails it).
    const light = S.PICKUPS[get().count]; if (auto && light) goal = { x: light.x, y: light.y }, goalT = 0;
    if (goal) { const dx = goal.x - s.x, dy = goal.y - s.y, d = Math.hypot(dx, dy); if (d < 0.16 || (goalT += 1 / 60) > 2.5) goal = null; else { x = dx / d; y = dy / d; } }
    const o = { x, y, dash: dash && on('juice') }; dash = false; return o;
  }

  /* ------------------------------------------------------------------- size */
  const STEP = 1.15, ceiling = () => Math.min(devicePixelRatio || 1, MAX_DPR[opts.tier]);
  function resize() {
    w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight);
    gl.setPixelRatio(Math.min(ceiling(), Math.min(ceiling(), Math.sqrt(BUDGET[opts.tier] / (w * h))) * detail));
    gl.setSize(w, h, false); cam.aspect = w / h;
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  /* Watches its own frame rate, because a GPU cannot be known from a desk. It looks for the sharpest picture that still
     runs smoothly: a step sharper while there is room, a step back when that costs smoothness, and a longer wait before
     each new try. Under 40 fps it goes below the budget, once; further only when it is really struggling.
     why it climbs back: it used to drop for good after one slow moment, and a full HD screen was left with a 845 x 475
     picture. Small animals fell apart into pixels while the big submarine still looked fine. */
  const gov = { t: 0, n: 0, skip: 2, best: 0, tried: false, wait: 0, patience: 4 };
  function govern(dt: number) {
    if (dt > 0.25) { gov.t = gov.n = 0; return; }
    gov.t += dt; gov.n++; if (gov.t < 1.2) return;
    const fps = gov.n / gov.t; gov.t = gov.n = 0;
    if (gov.skip-- > 0) return; gov.skip = 0; gov.best = Math.max(gov.best * 0.995, fps); gov.wait--;
    const set = (k: number, tried = false) => { detail = k; gov.tried = tried; gov.skip = 1; resize(); };
    if ((detail > 1 && fps < Math.max(52, gov.best * 0.8)) || (fps < 40 && detail > 0.8) || (fps < 28 && detail > 0.6)) {
      if (gov.tried) gov.patience *= 2;   // that step was too much: ask again later, and less often
      gov.wait = gov.patience; set(detail > 1 ? Math.max(1, detail / STEP) : detail / STEP);
    } else { gov.tried = false; if (gov.wait < 0 && fps >= 57 && gl.getPixelRatio() < ceiling() - 0.01) set(detail * STEP, true); }
  }

  /* ------------------------------------------------------------------ frame */
  function tick(dt: number) {
    t += dt; U.uT.value = t; U.uSplash.value.z += dt;
    const g = get(), play = g.mode !== 'hero' && !g.ended, scroll = g.mode === 'scroll' && !g.ended;
    if (scroll) { if (!fingers.size) { scrollBy(scrollVel * dt); scrollVel *= 1 - ease(4.5, dt); } scrollP += (scrollGoal - scrollP) * ease(9, dt); }

    const pull = half(toyOf('physics'), -0.8, 3.2);
    if (callIn > 0 && (callIn -= dt) <= 0) sound.call(g.toy);
    if (scroll) {
      const spot = S.scrollSpot(scrollP), k = ease(7, dt), ox = s.x, oy = s.y;
      prev = { x: ox, y: oy }; s.x += (spot.x - ox) * k; s.y += (spot.y - oy) * k;
      s.vx = clamp((s.x - ox) / Math.max(dt, 1e-3), -2, 2); s.vy = clamp((s.y - oy) / Math.max(dt, 1e-3), -2, 2); prev = { x: s.x, y: s.y };
      const n = S.MARKS.filter((m) => scrollP >= m).length;
      if (n > g.count) for (let i = g.count; i < n; i++) reach(i); else if (n < g.count) { set({ count: n, toy: 0.5 }); shipT = -1; }
      acc = 0; for (let i = 0; i < Math.min(3, Math.round(dt * 60)); i++) S.stepCrates(crates, s, L.physics, t, pull);
    } else if (play) {
      const inp = shipT >= 0 ? { x: clamp((SCREEN[0] - 0.92 - s.x) * 2.2, -1, 1), y: clamp((SCREEN[1] + 0.12 - s.y) * 2.2, -1, 1), dash: false } : zoomT > 0.6 ? input() : { x: 0, y: 0, dash: false }, feel = S.mixFeel(L.physics);
      if (inp.x || inp.y) { still = 0; steered += Math.hypot(s.vx, s.vy) * dt; } else still += dt;
      acc = Math.min(acc + dt, 5 * S.STEP);
      while (acc >= S.STEP) {
        acc -= S.STEP; prev.x = s.x; prev.y = s.y;
        if (S.stepSub(s, inp, feel, t)) { sound.dash(); shake = Math.max(shake, 0.35); for (let k = 0; k < 22; k++) bubble(s.x, s.y + (Math.random() - 0.5) * 0.12, S.PLANE_Z, -s.vx * 0.3 * Math.random(), -s.vy * 0.3 * Math.random() + 0.25, 0.025 + Math.random() * 0.05); }
        inp.dash = false;
        const knock = Math.max(S.stepCrates(crates, s, L.physics, t, pull), bumpIn > 0 ? 0 : s.bump); bumpIn -= S.STEP;
        if (knock > 0.45) { sound.knock(knock); buzz(Math.round(6 + 10 * Math.min(1, knock)), true); bumpIn = 0.25; shake = Math.max(shake, 0.3 * knock * L.juice); }
      }
      const next = S.PICKUPS[g.count];
      if (next && zoomT > 0.9 && Math.hypot(next.x - s.x, next.y - s.y) < 0.42) {
        reach(g.count);
      }
    } else acc = 0;
    /* shipping it: the claw holds the last light, hands it to the machine, the screen comes on, and only then
       does the camera leave. A pickup that cuts straight to the ending reads as a glitch. */
    if (shipT >= 0 && play) {
      const was = shipT; shipT += dt;
      if (shipT < SHIP.let) grab = 1; else if (was < SHIP.let) { grab = 0; v3.copy(caught.position); arms[0].g.localToWorld(v3); parcelFrom.copy(v3); }
      if (was < SHIP.lit && shipT >= SHIP.lit) { sound.finish(); buzz([30, 60, 30, 60, 90]); shake = Math.max(shake, 0.6); kick = 1; sparks(SCREEN[0], SCREEN[1], 34, 1.9); }
      if (shipT > SHIP.end) { shipT = -1; set({ ended: true, toggles: ALL_ON }); }
    }

    const juicy = on('juice') && get().count >= 5 && play;
    PEARLS.forEach((p, i) => { if (juicy && !got[i] && Math.hypot(p.x - s.x, p.y - s.y) < 0.36) { got[i] = true; const n = got.filter(Boolean).length; set({ pearls: n }); sound.pearl(n); sparks(p.x, p.y, 5, 0.8); } });

    /* layers: every one is a number easing to 0 or 1 */
    const k = ease(2.4, dt);
    L.physics += (+on('physics') - L.physics) * k; L.light += (+on('light') - L.light) * k; L.juice += (+on('juice') - L.juice) * k; L.artBg += (+on('art') - L.artBg) * ease(1.6, dt);
    L.sound += (+(g.mode !== 'hero' && on('sound')) - L.sound) * k;
    U.uPhys.value = L.physics; U.uLight.value = L.light * half(toyOf('light'), 0, 1.7); U.uJuice.value = L.juice; U.uHue.value += ((toyOf('art') - 0.5) * 4.4 - U.uHue.value) * ease(8, dt); if (Math.abs(U.uHue.value) < 0.002) U.uHue.value = 0; sky.uniforms.uArtBg.value = L.artBg;
    if (half2) {   // a straight line sweeping across the block: the edge of a very big sphere
      const goal = g.mode === 'hero' ? (born > 0.8 ? 30.7 : 21) : on('art') ? 38 : 21; U.uArtPos.value.set(28, -1, -4); artOn = on('art');
      U.uArtR.value += clamp(goal - U.uArtR.value, -13 * dt, 5 * dt); if (g.mode !== 'hero' && U.uArtR.value === goal) { half2 = false; U.uArtR.value = artOn ? 20 : -1; U.uArtPos.value.copy(sub.position); }
    } else if (on('art') !== artOn) { artOn = on('art'); U.uArtPos.value.copy(sub.position); if (artOn) U.uArtR.value = Math.max(0, Math.min(U.uArtR.value, 0.3)); else U.uArtR.value = Math.min(U.uArtR.value, 9); }
    if (!half2) U.uArtR.value = artOn ? Math.min(20, U.uArtR.value + dt * (3.2 + U.uArtR.value * 0.9)) : Math.max(-1, U.uArtR.value - dt * 9);

    /* the drowned city: dark on the poster, oil lamps with Light, market and kolam once the game is shipped */
    const awake = g.mode !== 'hero' && on('light'), done = g.ended || shipT >= SHIP.lit;
    city += (+awake - city) * ease(1.6, dt); woke = done && g.mode !== 'hero' ? Math.min(1, woke + dt / 1.9) : Math.max(0, woke - dt * 2);
    U.uCity.value = city; U.uShip.value = woke;

    /* where the shot is: 0 = the whole block, 1 = down there with the sub */
    const want = play ? (scroll ? smooth(0, 0.05, scrollP) : 1) : 0;
    zoomT = clamp(zoomT + clamp(want - zoomT, -dt / 2.4, dt / 1.9), 0, 1);
    const z = zoomT * zoomT * zoomT * (zoomT * (zoomT * 6 - 15) + 10);
    const wantDawn = get().ended ? 1 : 0; dawn += clamp(wantDawn - dawn, -dt / 0.8, dt / 2.6); U.uDawn.value = smooth(0, 1, dawn);
    sheet += (wantDawn - sheet) * ease(2, dt);

    /* sub pose */
    const a = play && !scroll ? acc / S.STEP : 1, px = lerp(prev.x, s.x, a), py = lerp(prev.y, s.y, a), speed = Math.hypot(s.vx, s.vy);
    if (shipT >= 0) faceT = 1; else if (Math.abs(s.vx) > 0.12) faceT = Math.sign(s.vx);
    yaw += ((faceT > 0 ? -0.28 : -Math.PI + 0.28) - yaw) * ease(lerp(14, 6, L.physics), dt);
    pitch += (clamp(s.vy * 0.5 - s.vx * Math.sign(faceT) * 0.05, -0.7, 0.7) * L.physics - pitch) * ease(7, dt);
    const jolt = L.juice * half(toyOf('juice'), 0, 4); stretch += (Math.min(0.7, (speed * 0.07 + shake * 0.2) * jolt) * z - stretch) * ease(9, dt);
    const idle = (1 - z) * L.physics;
    sub.position.set(lerp(HERO.x, px, z), lerp(HERO.y + 0.05 * Math.sin(t * 1.1) * idle, py, z), lerp(HERO.z, S.PLANE_Z, z));
    sub.rotation.y = lerp(HERO.yaw, yaw, z); hull.rotation.z = lerp(0.05 * Math.sin(t * 0.9) * L.physics, pitch, z);
    const sc = lerp(HERO.scale, PLAY_SCALE, z); sub.scale.setScalar(sc); hull.scale.set(1 + stretch, 1 - stretch * 0.5, 1 - stretch * 0.5);
    spin += dt * (2 + speed * 14) * (play ? 1 : 1.6); screws.forEach((o, i) => { o.rotation.x = i < 2 ? spin : -spin; });   // the two sides turn against each other
    /* arms: the claw opens wide as a light comes near, snaps shut on it and holds it a moment.
       The drill all but stops when you do and screams at full speed. Both tuck back out of the flow when moving fast. */
    const prize = play ? S.PICKUPS[get().count] : undefined, near = prize && grab <= 0 ? smooth(1.5, 0.7, Math.hypot(prize.x - px, prize.y - py)) : 0;
    grab = Math.max(0, grab - dt * 0.85); reachT += (Math.max(near, grab > 0.3 || shipT >= 0 ? 1 : 0) - reachT) * ease(6, dt);
    // The snap: shut in a twentieth of a second, two quick bounces off the catch, while the arm punches forward and springs back.
    snapT += dt; const bounce = 0.75 * Math.exp(-8 * snapT) * Math.abs(Math.sin(20 * (snapT - 0.05))) * smooth(0.05, 0.07, snapT), punch = smooth(0, 0.05, snapT) * Math.exp(-7 * snapT);
    open += ((grab > 0 ? bounce : shipT >= SHIP.let && shipT < SHIP.lit ? 0.7 : 0.1 + 0.95 * near) - open) * ease(grab > 0 ? 60 : 8, dt);
    for (const jaw of arms[0].tool) jaw.rotation.z = open;   // both the same way: the second jaw is turned over, which mirrors it
    caught.scale.setScalar(Math.max(1e-3, smooth(0, 0.3, grab) * (1 + 0.9 * punch)));
    whirr += (0.25 + speed * 15 - whirr) * ease(5, dt); bit += dt * whirr; arms[1].tool[0].rotation.x = bit;
    const tuck = smooth(0.5, 1.5, speed) * (1 - reachT) * z;
    arms.forEach(({ g: arm }, i) => {
      arm.rotation.z = (i ? -0.12 : -0.06) + 0.04 * Math.sin(t * 1.1 + i * 2) * L.physics + (i ? 0 : 0.3 * reachT) + (i ? 0.1 : -0.06) * tuck - 0.08 * clamp(s.vy, -1, 1) * L.physics;
      arm.position.x = SHOULDER[0] - 0.2 * tuck + (i ? 0 : 0.12 * reachT + 0.24 * punch);
    });
    for (const c of cones) c.scale.set(lerp(1, 2.1, z), lerp(1, 1.5, z), lerp(1, 1.5, z));
    sub.updateMatrixWorld(true); lampPos.set(...LAMP_AT); hull.localToWorld(lampPos); U.uLamp.value.copy(lampPos);
    subWorld.set(LAMP_AT[0] + 1, LAMP_AT[1] - 0.12, 0); hull.localToWorld(subWorld); U.uLampDir.value.copy(subWorld).sub(lampPos).normalize(); U.uLampPow.value = lerp(0.9, 1.25, z);
    alone += ((play && !on('light') ? smooth(1.5, 2.5, -py) : 0) - alone) * ease(alone > 0.5 && on('light') ? 5 : 1.6, dt); U.uLonely.value = alone;
    { const m = moodAt(py), k2 = ease(2, dt), v = U.uTint.value; v.set(lerp(v.x, lerp(1, m[0], z), k2), lerp(v.y, lerp(1, m[1], z), k2), lerp(v.z, lerp(1, m[2], z), k2)); }
    U.uDeep.value = smooth(1.3, 4.3, -py) * z; U.uCalm.value = (1 - z) * (1 - 0.8 * dawn);   // the ending gets its colour back

    /* camera */
    const asp = w / h, wide = asp >= 1.25;
    const heroH = wide ? Math.max(13.3, 18.6 / asp) : Math.max(lerp(22, 25.5, sheet), 10.4 / asp) * (1 + 0.08 * centre), kc = ease(3.4, dt);
    // Zoomed in, the frame holds still: sliding it would pull the picture away from the pointer that is zooming.
    if (orb3.zoomTo < 1.02) centre += (((wide || inRoom > 0.5) && g.looking ? 1 : 0) - centre) * ease(3.6, dt);
    shipZ += ((shipT >= 0 ? 1 : 0) - shipZ) * (1 - Math.exp(-dt * 2.6));
    playH = (asp < 0.69 ? 2.15 / asp : Math.min(3.1, 5.1 / asp)) * (1 - 0.32 * shipZ);
    if (!fingers.size) lookT -= dt;
    if (g.looking && lookT <= 0) { front(); resting = true; }   // left alone: the view glides home, and the words and buttons come back with it
    if (z > 0.999) { orb3.yaw = orb3.yawTo = orb3.pitch = orb3.pitchTo = orb3.vyaw = 0; orb3.zoom = orb3.zoomTo = 1; orb3.at.set(0, 0, 0); orb3.atTo.set(0, 0, 0); }
    else {
      if (!fingers.size) { orb3.yawTo += orb3.vyaw * dt; indoors(); orb3.vyaw *= 1 - ease(2.6, dt); }
      const ko = ease(resting ? 2.4 : 12, dt); orb3.yaw += (orb3.yawTo - orb3.yaw) * ko; orb3.pitch += (orb3.pitchTo - orb3.pitch) * ko; orb3.zoom += (orb3.zoomTo - orb3.zoom) * ko; orb3.at.lerp(orb3.atTo, ko);
    }
    // The studio, and the way out of it: the camera heads for the block while the walls melt into the backdrop.
    const home = room && g.mode === 'hero' ? 1 : 0; if (home && !inRoom) { half2 = true; U.uArtR.value = 21; }
    inRoom = clamp(inRoom + clamp(home - inRoom, -dt / 1.25, dt / 1.25), 0, 1); born = Math.min(1, born + dt / (home ? 3 : 0.6));
    const r = smooth(0, 1, inRoom), set3 = room?.frame(w, h), sway = still3.matches ? 0 : 0.035 * Math.sin(t * 0.3) * r * (1 - centre);
    room?.set(1 - smooth(0.12, 0.62, inRoom), L.artBg, gl.domElement.width, gl.domElement.height);
    const PLAY_AZ = 5 * (Math.PI / 180), H0 = lerp(heroH / orb3.zoom, playH, z), H = set3 && r ? Math.exp(lerp(Math.log(H0), Math.log(set3.H / orb3.zoom), r)) : H0, D = H / TAN, az = lerp(lerp(38 * (Math.PI / 180), room?.yaw ?? 0, r) + orb3.yaw + sway, PLAY_AZ, z * (1 - r)), el = lerp(lerp(17 * (Math.PI / 180), room?.el ?? 0, r) + orb3.pitch, 4 * (Math.PI / 180), z * (1 - r));
    // How far the camera may slide before a cut side of the block enters the frame:
    // where the outermost view rays cross the front face, relative to the point looked at.
    const pd0 = playH / TAN, hf = Math.atan(Math.tan((FOV * Math.PI) / 360) * asp), camX = Math.sin(PLAY_AZ) * pd0, camZ = S.PLANE_Z + Math.cos(PLAY_AZ) * pd0 - S.HALF;
    const lo = -(S.HALF - 0.16) - (camX - camZ * Math.tan(PLAY_AZ + hf)), hi = S.HALF - 0.16 - (camX - camZ * Math.tan(PLAY_AZ - hf));
    cx += ((lo < hi ? clamp(shipT >= 0 ? lerp(px, SCREEN[0], 0.55) : px + s.vx * 0.28, lo, hi) : (lo + hi) / 2) - cx) * kc; cy += (clamp(shipT >= 0 ? lerp(py, SCREEN[1], 0.5) : py + s.vy * 0.2, lerp(-3.9, -4.3, shipZ), -1.05) - cy) * kc;
    const look = room?.look ?? orb3.at, tx = lerp(orb3.at.x + look.x * r * +!!room, cx, z * (1 - r)), ty = lerp(lerp(-1.95, look.y, r) + orb3.at.y, cy, z * (1 - r)), tz = lerp(orb3.at.z + look.z * r * +!!room, S.PLANE_Z, z * (1 - r)), jit = shake * shake * 0.05 * jolt + quake * quake * 0.035; quake = Math.max(0, quake - dt * 1.4);
    cam.position.set(tx + Math.sin(az) * Math.cos(el) * D + jit * Math.sin(t * 71), ty + Math.sin(el) * D + jit * Math.cos(t * 83), tz + Math.cos(az) * Math.cos(el) * D);
    if (trip.t >= 0) {   // picks up from wherever the camera is, so it works from the poster, the dive and the ending alike
      trip.t = Math.min(1, trip.t + dt / 0.95); const u = trip.t * trip.t * (3 - 2 * trip.t);
      v3.set(tx, ty, tz).lerp(trip.at, Math.min(1, u * 1.25)); trip.look.copy(v3);
      trip.pos.copy(cam.position).sub(trip.at).normalize().multiplyScalar(trip.dist).add(trip.at); cam.position.lerp(trip.pos, u); tripU = u; cam.lookAt(trip.look);
    } else cam.lookAt(tx, ty, tz);
    kick = Math.max(0, kick - dt * 2.2); shake = Math.max(0, shake - dt * 1.9);
    cam.zoom = 1 + 0.05 * Math.sin(kick * Math.PI) * Math.min(jolt, 2);
    const ox = lerp(wide ? lerp(-0.2, 0, z) : 0, set3?.ox ?? 0, r) * (1 - tripU), oy = (1 - tripU) * lerp(wide ? 0 : lerp(lerp(-0.03, 0.2, sheet), 0.07, z), set3?.oy ?? 0, r);
    shot.ox = ox * (1 - centre * (1 - z)); shot.oy = oy + 0.04 * centre * (1 - z); shot.H = H; { const k = room ? room.emerge(born, cam) : 1; cam.near = 0.5 / k; cam.far = 320 / k; } cam.setViewOffset(w, h, shot.ox * w, shot.oy * h, w, h); cam.updateMatrixWorld();

    /* life */
    if (!play) for (let i = 0; i < Math.min(3, Math.round(dt * 60)); i++) S.stepCrates(crates, away, L.physics, t);   // the ending's Physics switch lifts and drops them too
    crates.forEach((c, i) => {
      if (c.heavy) jarMesh.setMatrixAt(i - S.CRATES.length, matrixFrom(M, c.x, c.y, S.PLANE_Z, 0.3, c.a, 1)); else crateMesh.setMatrixAt(i, matrixFrom(M, c.x, c.y, S.PLANE_Z, 0.5 + c.a * 0.4, c.a, 1));
      if (c.thud > 0.7 && z > 0.5) { sound.knock(Math.min(1.5, c.thud)); for (let n = 0; n < 9; n++) bubble(c.x + (Math.random() - 0.5) * 0.25, c.y, S.PLANE_Z, (Math.random() - 0.5) * 0.8, 0.1 + Math.random() * 0.35, 0.02 + Math.random() * 0.04); }
      c.thud = 0;
    }); crateMesh.instanceMatrix.needsUpdate = jarMesh.instanceMatrix.needsUpdate = true;
    fish.forEach((f) => {
      const o = SCHOOLS[f.school], dir = o.dir, an = f.a + t * 0.32 * f.sp * dir, fx = o.x + Math.cos(an) * (0.6 + f.r), fz = o.z + Math.sin(an) * (0.35 + f.r * 0.5) + f.z * 0.4, fy = o.y + f.h + 0.06 * Math.sin(t * 1.3 + f.a * 5);
      // A moving sub scares them; a parked one does not. They bolt, then drift back to the school.
      // The sub's lane is in front of them, so closeness is judged by eye: across and up, not depth.
      const ax = fx + f.ox - px, ay = fy + f.oy - py, far = Math.hypot(ax, ay), push = play ? 17 * smooth(0.95, 0.2, far) * smooth(0.15, 0.8, speed) : 0, fd = Math.min(dt, 0.05);
      // Mostly sideways out of its path, so the school parts and closes behind it. Pushed straight away, they pile up ahead like snow in front of a plough.
      const ux = s.vx / Math.max(speed, 0.01), uy = s.vy / Math.max(speed, 0.01), off = ay * ux - ax * uy, sd = Math.abs(off) > 0.08 ? Math.sign(off) : Math.sign(f.h), bx = -uy * sd * 0.9 + (0.3 * ax) / Math.max(far, 0.08), by = ux * sd * 0.9 + (0.3 * ay) / Math.max(far, 0.08);
      f.vx += (bx * push - f.ox * 1.5 - f.vx * 2.4) * fd; f.vy += (by * push - f.oy * 1.5 - f.vy * 2.4) * fd; f.vz += (-push * 0.3 - f.oz * 1.5 - f.vz * 2.4) * fd;
      f.ox += f.vx * fd; f.oy += f.vy * fd; f.oz += f.vz * fd;
      const x = clamp(fx + f.ox, Math.min(fx, 0.12 - S.HALF), Math.max(fx, S.HALF - 0.12)), fz2 = fz + f.oz, y = Math.min(-0.2, Math.max(fy + f.oy, S.ground(x, fz2) + 0.2));
      const hx = -Math.sin(an) * dir * 0.3 + f.vx, hz = Math.cos(an) * dir * 0.18 + f.vz, rush = Math.min(1, Math.hypot(f.vx, f.vy));
      // The body curves into the turn and the tail beats, faster when it bolts. The nose swings a little the other way.
      const yaw = Math.atan2(-hz, hx), swing = Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) / Math.max(dt, 1e-3); f.yaw = yaw; f.turn += (clamp(-swing * 1.1, -1.5, 1.5) - f.turn) * ease(6, dt); f.beat += dt * (7.5 * f.sp + 17 * rush);
      pose(schoolMesh[f.school], f.i, f.turn, f.beat);
      schoolMesh[f.school].setMatrixAt(f.i, matrixFrom(M, x, y, fz2, yaw + (0.09 + 0.1 * rush) * Math.sin(f.beat + 0.6), Math.atan2(f.vy, 0.5 + Math.hypot(hx, hz)), Math.max(1e-3, f.s * (1 - alone))));   // nobody else down here in the dark
    });
    /* wells: with Juice on, whatever hid in there bolts as you pass */
    wellAt.forEach((o, i) => {
      o.rest -= dt; if (!play || !on('juice') || o.rest > 0 || Math.hypot(o.x - px, o.y - py) > 0.95) return;
      o.rest = 9; burst.well = i; burst.t = 0; for (let n = 0; n < 26; n++) bubble(o.x + (Math.random() - 0.5) * 0.2, o.y + Math.random() * 0.25, o.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.7, 0.025 + Math.random() * 0.05);
    });
    burst.t += dt;
    for (let i = 0; i < 7; i++) { const o = wellAt[burst.well], u = Math.max(0, burst.t - i * 0.07), an = i * 0.9 + u * 3.2, r = 0.05 + 0.3 * u, f = 0.4 * smooth(0, 0.25, u) * smooth(2.6, 1.8, u); pose(schoolMesh[1], SCHOOLS[1].n + i, -1.1, t * 22 + i); schoolMesh[1].setMatrixAt(SCHOOLS[1].n + i, matrixFrom(M, o.x + r * Math.cos(an), o.y + 0.75 * u - 0.1 * u * u, o.z + r * 0.6 * Math.sin(an), Math.atan2(-Math.cos(an), -Math.sin(an)), 0.5, Math.max(1e-3, f))); }
    for (const m of schoolMesh) m.instanceMatrix.needsUpdate = true;
    jellies.forEach((j, i) => { pose(jellyMesh[i % 2], i >> 1, 0, t * 2.4 + j.p); jellyMesh[i % 2].setMatrixAt(i >> 1, matrixFrom(M, j.x, j.y + 0.22 * Math.sin(t * 0.5 + j.p), j.z, j.p, 0.12 * Math.sin(t * 0.8 + j.p), Math.max(1e-3, j.s * Math.min(jolt, 1.9)))); }); for (const m of jellyMesh) m.instanceMatrix.needsUpdate = true;
    BOATS.forEach(([bx, bz, yw], i) => { const r = 0.2, fx = Math.cos(yw), fz = -Math.sin(yw); boatMesh.setMatrixAt(i, matrixFrom(M, bx, waveAt(bx, bz) + 0.005, bz, yw + 0.06 * Math.sin(t * 0.5 + i * 2) * L.physics, Math.atan2(waveAt(bx + fx * r, bz + fz * r) - waveAt(bx - fx * r, bz - fz * r), 2 * r) * 0.8, 0.66)); }); boatMesh.instanceMatrix.needsUpdate = true;
    {
      // It slows, drifts nearer and rolls on its side to look, calls once, then goes back to its business.
      notice.rest -= dt; notice.left -= dt;
      if (play && z > 0.9 && notice.rest < 0 && notice.u === 0 && shipT < 0 && Math.hypot(1.95 - px, whale.g.position.y - py) < 1.6) { notice.left = 6; notice.rest = 20; notice.side = px < 0.85 ? 0 : py > -2.75 ? -0.85 : 0.85; sound.whale(); }
      // Beside the sub in open water, never behind it or in the rock. It picks above or below ONCE and follows at its own pace:
      // choosing again every frame flipped the spot as the sub crossed a line, and the whale jumped with it.
      const spot = clamp(py + notice.side, -3.5, -1.5); notice.y = notice.u === 0 ? spot : notice.y + clamp(spot - notice.y, -0.3 * dt, 0.3 * dt);
      notice.u = clamp(notice.u + (play && notice.left > 0 ? dt / 2 : -dt / 3), 0, 1); notice.k = smooth(0, 1, notice.u);
      const wt = notice.time += dt * (1 - 0.55 * notice.k);
      const m = whaleAt(wt, z, whale.g.position); whaleAt(wt + 0.05, z, fwd); fwd.sub(whale.g.position).normalize();
      // The box is narrow, so its path is steep. Except in the leap it glides up and down at a slant: tipping past vertical made it roll right over, tail everywhere.
      const wild = m.loop * (1 - z), steep = lerp(0.6, 1, wild), flat = Math.hypot(fwd.x, fwd.z);
      if (Math.abs(fwd.y) > steep) { const rise = Math.sign(fwd.y) * steep, from = flat > 0.15 ? fwd : heading, k = Math.sqrt(1 - rise * rise) / Math.max(1e-3, Math.hypot(from.x, from.z)); if (steep < 0.999) fwd.set(from.x * k, rise, from.z * k); }
      fwd.lerp(v3.set(0, 1, 0), m.nose * (1 - z));
      // In the leap its back points into the loop, so it goes over and lands on its back, as they do.
      // A whale is a mammal: its spine only bends up and down. To turn, it rolls its back toward the inside and arches.
      const wp = whale.g.position, sped = curve((q, o) => whaleAt(q, z, o), wt, wp); v3.set(m.nose * (1 - z), 1, 0).addScaledVector(bank.lerp(curl, ease(2, dt)), 0.18).lerp(sideV.set(m.lean, -1.2 - wp.y, -1.1 - wp.z), wild); v3.z -= 1.5 * notice.k * z;
      { const off = heading.angleTo(fwd), most = lerp(1.5, 3, wild) * dt; heading.lerp(fwd.normalize(), off > most ? most / off : 1).normalize(); }   // no whipping round when it nearly stops
      rollTo(spine, heading, v3, dt); aim(whale.g, fwd.copy(heading), spine); whale.g.scale.setScalar(lerp(1.02, 0.72, z)); flex(whale, 0.8 * (1 - m.nose * (1 - z)), lerp(0.3, 0.72, wild), 0, dt);
      whale.beat.value += dt * (1.5 + Math.min(sped, 2.4) * 1.5); whale.bend.z = 0.13 + 0.03 * Math.min(sped, 2);
      const wy = whale.g.position.y; if (z < 0.5 && (wy > 0) !== (whaleY > 0)) { const down = wy <= 0; splash(whale.g.position.x, whale.g.position.z, down ? 64 : 26, down ? 2.9 : 1.8); if (down) sound.splash(1); } whaleY = wy;
      if (m.spout && z < 0.5) { if (spoutT <= 0) sound.splash(0.3); spoutT = 0.2; sideV.set(0.42, 0.2, 0).applyQuaternion(whale.g.quaternion).add(wp); for (let k = 0; k < 2; k++) { const i = NB + NP + NS + (nd = (nd + 1) % ND); pp.set([sideV.x, Math.max(0.05, sideV.y), sideV.z], i * 3); vel.set([(Math.random() - 0.5) * 0.45, 1.5 + Math.random() * 0.8, (Math.random() - 0.5) * 0.45], i * 3); life[i] = 0.8; } } else spoutT -= dt;
      for (const [o, path, size] of [[shark, sharkAt, 0.8], [hammer, hammerAt, 0.66]] as const) {
        const here = path(t, o.g.position); path(t + 0.05, fwd).sub(here); const dash = curve(path, t, here); aim(o.g, fwd, v3.set(0, 1, 0).addScaledVector(curl, 0.12));
        o.g.scale.setScalar(size); flex(o, 1.5, 0.2, 1.3, dt); o.beat.value += dt * (2.8 + dash * 4); o.bend.w = 0.17;
      }
    }
    {
      const b = hidden.bottle; bottle.visible = play && !scroll && z > 0.3 && !!b;
      if (b && bottle.visible) {
        bottle.position.set(b.x, b.y + 0.035 * Math.sin(t * 1.1), S.PLANE_Z); bottle.rotation.set(0.3 * Math.sin(t * 0.7), 0.5 * Math.sin(t * 0.35), 0.35 + 0.12 * Math.sin(t * 0.9)); bottle.scale.setScalar(1.15);
        if (z > 0.9 && shipT < 0 && Math.hypot(b.x - px, b.y - py) < 0.36) { hidden.bottle = null; set({ note: nextNote() }); sound.pearl(4); buzz(18); sparks(b.x, b.y, 12, 0.9); for (let n = 0; n < 12; n++) bubble(b.x, b.y, S.PLANE_Z, (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 0.4, 0.02 + Math.random() * 0.04); }
      }
      // Around the whole block they cross again and again, just under the surface where nothing hides them.
      const calm3 = z < 0.05; if (calm3 !== hidden.out) { hidden.out = calm3; hidden.clock = 0; hidden.u = 0; hidden.at = calm3 ? 1 : 6 + Math.random() * 9; }
      if ((calm3 || (play && z > 0.9 && shipT < 0)) && (hidden.clock += dt) > hidden.at && hidden.u === 0) hidden.y = calm3 ? -0.72 : clamp(py + 0.45, -2.75, -1.05);   // wherever they are looking when it comes
      if (hidden.clock > hidden.at && (hidden.u += dt / (calm3 ? 17 : 13)) > 1.35) Object.assign(hidden, { u: 0, clock: 0, at: calm3 ? 2 : 10 + Math.random() * 10, dir: Math.random() < 0.5 ? -1 : 1, tilt: Math.random() - 0.5, n: 1 + Math.floor(Math.random() * 3) });
      turtles.forEach(({ g: o, fins }, i) => {
        const u = hidden.u - i * (calm3 ? 0.14 : 0.1), on2 = (play || calm3) && i < hidden.n && u > 0 && u < 1; o.visible = on2; if (!on2) return;
        const beat = Math.sin(t * (i ? 4.2 : 2.3) + i * 2), big = (i ? 0.42 : 0.95) * (calm3 ? 1.75 : 1);   // long slow strokes, quicker for the small ones
        o.position.set(hidden.dir * lerp(-2.7, 2.7, u), hidden.y + hidden.tilt * 0.5 * (u - 0.5) + 0.09 * Math.sin(u * 9 + i) + 0.02 * beat + (i ? 0.1 * (i - 1.5) * (calm3 ? 1.7 : 1) : 0), (calm3 ? 2.35 : 1.5) + 0.14 * i);
        o.rotation.set(0.12 * Math.sin(t * 0.6 + i), hidden.dir > 0 ? -0.2 : Math.PI + 0.2, 0.09 * Math.cos(u * 9 + i)); o.scale.setScalar(big * smooth(0, 0.07, u) * smooth(1, 0.93, u) + 1e-3);
        fins.forEach((f, k2) => { f.rotation.set(k2 ? Math.PI - 0.55 * beat : 0.55 * beat, 0.25 * Math.cos(t * (i ? 4.2 : 2.3) + i * 2) * (k2 ? -1 : 1), 0); });
      });
    }
    if (z < 1) {
      gulls.forEach((b, i) => {
        const an = b.a + t * b.sp, dir = Math.sign(b.sp), x = b.x + Math.cos(an) * b.r, gz = b.z + Math.sin(an) * b.r, beat = Math.sin(t * 7 + b.a * 9) * smooth(-0.3, 0.5, Math.sin(t * 0.6 + b.a * 3));   // beats, then glides
        gullM.makeRotationFromEuler(gullE.set(dir * 0.35, Math.atan2(-Math.cos(an) * dir, -Math.sin(an) * dir), 0, 'YXZ')).scale(v3.setScalar(b.s)).setPosition(x, b.y + 0.12 * Math.sin(t * 0.7 + b.a) + 0.02 * beat, gz);
        gullMesh.setMatrixAt(i, gullM);
        for (const side of [0, 1]) wingMesh.setMatrixAt(i * 2 + side, M.makeRotationY(side * Math.PI).premultiply(wingM.makeRotationX((side ? 1 : -1) * (0.16 + 0.5 * beat))).premultiply(gullM));
      }); gullMesh.instanceMatrix.needsUpdate = wingMesh.instanceMatrix.needsUpdate = true;
    }
    // Relit once the camera has pulled back far enough to see it happen.
    const relit = get().ended && z < 0.25 && on('light');
    if (relit && lit === 0) { sound.pickup(5); kick = 1; }
    lit = relit ? Math.min(1, lit + dt / 1.1) : 0; offLamp.visible = !relit;
    beam.visible = lit > 0; beam.rotation.set(0, -t * 0.55, -0.05);
    if (beam.visible) {   // light does not pass through rock: the cone is cut to the distance of the first ground it meets
      const a = t * 0.55; let d = 0.2;
      for (; d < 3.6; d += 0.12) { const x = LAMP[0] + Math.cos(a) * d, z2 = LAMP[2] + Math.sin(a) * d; if (Math.abs(x) < S.HALF && Math.abs(z2) < S.HALF && S.ground(x, z2) > LAMP[1] - 0.05 * d) break; }
      beamK += (Math.min(1, (d + 0.1) / 3.6) - beamK) * (1 - Math.exp(-dt * 14)); beam.scale.setScalar(beamK * smooth(0, 1, lit) + 1e-3);
    }
    // Clouds drift slowly across, growing in and shrinking out at the ends. None hang over the sun.
    CLOUDS.forEach(([x0, y, cz, size, run], i) => { const u = (cloudT * (0.8 + 0.1 * i) / run + i * 0.31) % 1; cloudMesh.setMatrixAt(i, matrixFrom(M, x0 + run * u, y + 0.04 * Math.sin(t * 0.5 + i * 2), cz, 0.2 * i, 0, Math.max(1e-3, size * (1 - r) * smooth(0, 0.14, u) * smooth(1, 0.86, u)))); });
    cloudT += dt * 0.09 * L.physics; cloudMesh.instanceMatrix.needsUpdate = true;
    // The sun belongs to the ending: it sinks to rest behind the mountain as the sky turns pink.
    const eve = U.uDawn.value; sun.visible = halo2.visible = shafts.visible = eve > 0.01;
    U.uSunPos.value.set(SUNSET.x, SUNSET.y + 1.3 * (1 - eve), SUNSET.z); sun.position.copy(U.uSunPos.value); sun.scale.setScalar(Math.min(1, eve * 3)); U.uSun.value.lerpVectors(NOON, EVENING, eve).normalize();
    v3.copy(U.uSunPos.value).project(cam); U.uSunUv.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5);

    /* pickup */
    const next = S.PICKUPS[get().count], show = play && z > 0.55 && next;
    orb.visible = !!show; const halo = NT - 1; pa[halo * 3 + 1] = 0;
    if (show) {
      orb.position.set(next.x, next.y + 0.05 * Math.sin(t * 2), S.PLANE_Z);
      const grow = 1 + 0.08 * Math.sin(t * 3.4); orb.scale.setScalar(grow); ring.rotation.set(t * 1.1, t * 0.7, 0); ring2.rotation.set(-t * 0.8, t * 1.3, 1);
      pp.set([orb.position.x, orb.position.y, orb.position.z], halo * 3); pa.set([0.95 + 0.12 * Math.sin(t * 3.4), 0.42, 1], halo * 3);
      const q = project(orb.position.x, orb.position.y, S.PLANE_Z), m = 58, tx2 = clamp(q.x, m, w - (wide ? 210 : m)), ty2 = clamp(q.y - Math.min(58, 0.3 * (h / playH)), !wide && q.x > w - 170 ? 312 : 128, h - 210);   // clear of the panel and the card
      els.tag.style.opacity = '1'; els.tag.style.transform = `translate(${tx2}px, ${ty2}px) translate(-50%, -100%)`;
    } else els.tag.style.opacity = '0';
    /* the machine is lit and facing us: its label opens the arcade game */
    machine.r = 0;
    if (get().ended && z < 0.02 && v3.copy(cam.position).sub(machineAt).normalize().z > 0.3) {
      // Both ends are projected, so the label keeps to the machine at any zoom, turn or tilt.
      const top = project(SCREEN[0], SCREEN[1] + 0.7, SCREEN[2]).y, q = project(...SCREEN);
      if (q.x > 0 && q.x < w && q.y > 70 && q.y < h) { machine.x = q.x; machine.y = q.y; machine.r = Math.max(30, (q.y - top) * 0.85); els.play.style.transform = `translate(${clamp(q.x, 60, w - 60)}px, ${Math.max(126, top)}px) translate(-50%, -100%)`; }
    }
    els.play.toggleAttribute('data-on', machine.r > 0);
    offGlass.visible = !get().ended && (!play || get().count < 6 || shipT < SHIP.lit);
    const fly = play && shipT >= SHIP.let && shipT < SHIP.lit; parcel.visible = fly;
    if (fly) {
      const u = smooth(SHIP.let, SHIP.lit, shipT); parcel.position.set(lerp(parcelFrom.x, SCREEN[0], u), lerp(parcelFrom.y, SCREEN[1], u) + 0.28 * Math.sin(u * Math.PI), lerp(parcelFrom.z, SCREEN[2], u)); parcel.scale.setScalar(1 - 0.35 * u);
      pp.set([parcel.position.x, parcel.position.y, parcel.position.z], halo * 3); pa.set([0.6, 0.45, 1], halo * 3);
      if (Math.random() < dt * 40) sparks(parcel.position.x, parcel.position.y, 1, 0.25);
    } else if (play && shipT >= SHIP.lit) { const f = 1 - smooth(SHIP.lit, SHIP.lit + 1.1, shipT); pp.set([SCREEN[0], SCREEN[1], SCREEN[2] + 0.15], halo * 3); pa.set([1 + 0.5 * f, 0.16 + 0.34 * f, 1], halo * 3); }

    /* the way there: gold dots streaming from the sub to the next light */
    const dx = show ? orb.position.x - px : 0, dy = show ? orb.position.y - py : 0, far = Math.hypot(dx, dy) || 1, run = far - 0.45;
    for (let i = 0; i < NG; i++) {
      const j = (NT - 1 - NG + i) * 3, d = (i + ((t * 1.6) % 1)) * 0.17, a = show && !scroll && d < run ? Math.min(1, d * 5, (run - d) * 5) : 0;
      if (a > 0) pp.set([px + (dx / far) * (0.3 + d), py + (dy / far) * (0.3 + d), S.PLANE_Z], j);
      pa.set([0.085, a, 1], j);
    }
    /* what your finger is doing: a line from the sub to where it is headed */
    const me = project(px, py, S.PLANE_Z), mx = me.x, my = me.y, sail = play && !scroll && zoomT > 0.9;
    const to = ptr ?? (goal ? project(goal.x, goal.y, S.PLANE_Z) : null);
    els.tether.style.opacity = sail && to ? '1' : '0';
    if (sail && to) { els.tether.style.width = `${Math.hypot(to.x - mx, to.y - my)}px`; els.tether.style.transform = `translate(${mx}px, ${my}px) rotate(${Math.atan2(to.y - my, to.x - mx)}rad)`; }
    /* the demo hand: until they have steered a little, and again whenever they stall */
    const teach = sail && !ptr && !goal && !!next && still > (steered < 0.7 ? 0.15 : 5);
    els.coach.toggleAttribute('data-on', teach);
    if (teach) { const len = Math.min(150, (far * h) / playH - 20) / far; els.coach.style.transform = `translate(${mx}px, ${my}px)`; els.coach.style.setProperty('--dx', `${dx * len}px`); els.coach.style.setProperty('--dy', `${-dy * len}px`); }

    /* points */
    if (play && speed > 0.25 && Math.random() < speed * dt * 16) bubble(px - faceT * 0.3, py + (Math.random() - 0.5) * 0.08, S.PLANE_Z, -s.vx * 0.1, 0.3 + Math.random() * 0.2, 0.02 + Math.random() * 0.035);
    if (!play && Math.random() < dt * 9 * L.physics) { v3.set(-1.1, 0.1, 0); hull.localToWorld(v3); bubble(v3.x + (Math.random() - 0.5) * 0.2, v3.y, v3.z, 0, 0.5 + Math.random() * 0.2, 0.035 + Math.random() * 0.045); }
    if (play && whirr > 12 && Math.random() < dt * 14) { v3.set(WRIST[0] + 0.5, WRIST[1], WRIST[2]); arms[1].g.localToWorld(v3); bubble(v3.x, v3.y, v3.z, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.4, 0.014 + Math.random() * 0.016); }   // the drill churns the water
    for (let i = 0; i < NB; i++) if (life[i] > 0) {
      life[i] -= dt * 0.32; const j = i * 3; pp[j] += (vel[j] + 0.08 * Math.sin(t * 3 + i)) * dt; pp[j + 1] += (vel[j + 1] + 0.12) * dt; vel[j] *= 1 - 1.5 * dt;
      if (life[i] <= 0 || pp[j + 1] > -0.1) { life[i] = 0; pa[j + 1] = 0; } else pa[j + 1] = Math.min(0.9, life[i] * 3) * lerp(0.45, 0.9, L.artBg);
    }
    for (let i = NB; i < NB + NP; i++) { const j = i * 3; pp[j + 1] += dt * 0.03 * Math.sin(t * 0.4 + life[i]); pa.set([0.05, L.light * (0.25 + 0.6 * Math.max(0, Math.sin(t * 0.9 + life[i] * 3)) ** 2) * (0.4 + 0.6 * L.juice), 1], j); }
    for (let i = NB + NP; i < NB + NP + NS; i++) { const j = i * 3; if (life[i] > 0) { life[i] -= dt * 1.1; const d = 1 - 2.6 * dt; for (let q = 0; q < 3; q++) { vel[j + q] *= d; pp[j + q] += vel[j + q] * dt; } } pa.set([0.1 * Math.max(0, life[i]), Math.max(0, life[i]), 1], j); }
    for (let i = NB + NP + NS; i < NB + NP + NS + ND; i++) { const j = i * 3; if (life[i] > 0) { vel[j + 1] -= 4.6 * dt; for (let q = 0; q < 3; q++) pp[j + q] += vel[j + q] * dt; if (pp[j + 1] < 0.02) { pp[j + 1] = 0.02; vel[j + 1] = 0; vel[j] *= 1 - 3 * dt; vel[j + 2] *= 1 - 3 * dt; } life[i] -= dt * 0.55; } pa.set([0.15 + 0.1 * (1 - Math.max(0, life[i])), Math.min(1, Math.max(0, life[i]) * 2) * (1 - z), 1], j); }
    PEARLS.forEach((p, i) => { const j = (NB + NP + NS + ND + i) * 3; pp.set([p.x, p.y + 0.03 * Math.sin(t * 2.5 + i), S.PLANE_Z], j); pa.set([0.2, juicy && !got[i] ? 0.95 : 0, 1], j); });
    HALOS.forEach(([x, y, hz, market], i) => { const j = (NB + NP + NS + ND + 6 + i) * 3; pp.set([x, y, hz], j); pa.set([0.55, (market ? smooth(0, 0.3, woke) : city) * (0.5 + 0.14 * Math.sin(t * 1.3 + i * 2.4)) * L.artBg, 2], j); });
    jellies.forEach((o, i) => { const j = (NB + NP + NS + ND + NL + i) * 3; pp.set([o.x, o.y + 0.22 * Math.sin(t * 0.5 + o.p) - 0.05 * o.s, o.z], j); pa.set([2.1 * o.s, L.artBg * (0.34 + 0.1 * Math.sin(t * 2.4 + o.p)), 2], j); });   // the light round each jellyfish
    aPos.needsUpdate = aA.needsUpdate = true; pm.uniforms.uPx.value = (gl.domElement.height / TAN) * cam.zoom;

    /* gauge */
    const deep = Math.max(0, -sub.position.y * S.METRES);
    els.needle.setAttribute('transform', `rotate(${lerp(-130, 130, Math.min(1, deep / 50)).toFixed(1)} 80 80)`);
    if (frames % 6 === 0) els.metres.textContent = `${Math.round(deep)} m`;
    sound.update(L.sound, speed, t, play ? 'sub' : get().ended ? 'surface' : 'off', alone, [...S.LAYERS.slice(0, 5).map(on), get().ended]);
    frames++;
  }

  let raf = 0, last = 0;
  const loop = (now: number) => {
    if (dead) return; raf = requestAnimationFrame(loop);
    if (opts.tier !== 'high' && now - last < 10) return;   // 120 Hz phones draw every second frame: 60 looks the same here and costs half the heat and battery. 90 Hz is left alone, half of that would stutter
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); govern((now - last) / 1000); last = now;
    tick(dt); gl.render(scene, cam);
  };
  // Shaders compile off the main thread where the browser can; the time limit is for the ones that never report back.
  if (studio) await Promise.race([studio, new Promise((r) => setTimeout(r, 8000))]); late = true;
  if (room) { const o: Room = room; if (early) removeEventListener('resize', early); scene.add(o.group); if (get().mode === 'hero') { born = -0.25; inRoom = 1; half2 = true; U.uArtR.value = 21; } }
  await breathe(); resize(); await breathe(); await Promise.race([gl.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 6000))]);
  tick(0.016); await breathe(); gl.render(scene, cam); await step();   // the first real frame is drawn behind the loader
  raf = requestAnimationFrame((n) => { last = n; loop(n); });

  /** `from`: lights already found on an earlier visit. The dive picks up where the last of them was. */
  function begin(mode: 'sail' | 'scroll', from = 0) {
    sound.unlock(); s = S.newSub(from ? S.PICKUPS[from - 1] : undefined); prev = { x: s.x, y: s.y }; crates = S.newCrates(); got = []; shipT = -1; callIn = 0; scrollP = scrollGoal = from ? S.MARKS[from - 1] + 0.02 : 0; scrollVel = 0; still = steered = 0; orb3.yaw = orb3.yawTo = Math.atan2(Math.sin(orb3.yaw), Math.cos(orb3.yaw)); orb3.vyaw = 0; cx = s.x; cy = s.y; faceT = -1; yaw = HERO.yaw; blur(); hide();
    set({ mode, count: from, ended: false, pearls: 0, note: null, toy: 0.5, toggles: ALL_ON });
  }
  /** Back to the view it opened with, and the words with it. */
  function front() { orb3.yaw = Math.atan2(Math.sin(orb3.yaw), Math.cos(orb3.yaw)); orb3.yawTo = orb3.pitchTo = orb3.vyaw = 0; orb3.zoomTo = 1; orb3.atTo.set(0, 0, 0); set({ looking: false }); }
  return {
    begin, room: !!room,
    /** Straight to the ending, for someone who has been there before. */
    end() { sound.unlock(); set({ mode: 'sail', count: 6, ended: true, toggles: ALL_ON }); },
    /** Fly to where the next page lives: the arcade machine for Games, the lighthouse for lessons, the house for Contact. */
    leave(to: string) {
      if (trip.t >= 0) return; blur(); trip.t = 0; sound.dash(); sound.leave();
      if (to.startsWith('/lab')) { trip.at.set(...LAMP); trip.dist = 2.4; } else if (to === '/contact') { trip.at.set(S.HOUSE.x, S.ground(S.HOUSE.x, S.HOUSE.z) + 0.28, S.HOUSE.z); trip.dist = 2; } else { trip.at.set(...SCREEN); trip.dist = 2; }
      if (room && inRoom > 0.5 && to === '/games') { trip.at.copy(room.shelf); trip.dist = 15; }   // the games on the shelf
    },
    /** Swap how you travel without losing progress. */
    swap(mode: 'sail' | 'scroll') { blur(); scrollVel = 0; still = 0; if (mode === 'scroll') { const c = get().count; scrollP = scrollGoal = c ? S.MARKS[c - 1] + 0.02 : 0; } if (mode === 'sail') { s.vx = s.vy = 0; prev = { x: s.x, y: s.y }; } set({ mode }); },
    /** Out of the dive or the ending, back to the opening view. */
    home() { blur(); hide(); shipT = -1; scrollVel = 0; front(); set({ mode: 'hero', count: 0, ended: false, note: null, toggles: ALL_ON }); },
    front() { resting = false; front(); },
    dash() { dash = true; },
    /** The slider on the card. Each one answers at once, so you know it is connected. */
    toy(v: number) {
      const l = S.LAYERS[get().count - 1], was = get().toy; set({ toy: v });
      if (l === 'sound') callIn = 0.25;
      if (l === 'juice' && Math.abs(v - was) > 0.004) { shake = 1; kick = Math.max(kick, 0.6); sparks(s.x, s.y, Math.round(1 + v * v * 9), 0.6 + v * 1.8); if (v > 0.5) sound.pearl(Math.round(v * 9)); }
    },
    /** Travel to the next light without steering: for keyboards, switches and screen readers. Any steering takes over again. */
    next() { if (scrolling()) scrollGoal = Math.min(1, (S.MARKS[get().count] ?? 1) + 0.02); else auto = true; },
    mute(m: boolean) { set({ muted: m }); sound.setMuted(m); if (!m) sound.unlock(); },
    muteMusic(m: boolean) { set({ noMusic: m }); sound.setNoMusic(m); if (!m) sound.unlock(); },
    /** For tests: jump the clock and read what the frame costs. */
    debug: { rise: () => { born = -0.25; half2 = true; U.uArtR.value = 21; }, gl, cam, scene, U, notice, hidden, turtles, fish, arms: () => ({ open, grab, snapT, whirr, shipT }), sound, whale: moves, sub: () => s, step: (sec: number) => { for (let i = 0; i < sec * 60; i++) tick(1 / 60); gl.render(scene, cam); }, warp: (x: number, y: number) => { s.x = x; s.y = y; } },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); sound.dispose(); trash.forEach((d) => d.dispose()); gl.dispose();
      removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur);
      stage.removeEventListener('pointerdown', pd); stage.removeEventListener('pointermove', pmv); stage.removeEventListener('pointerup', clear); stage.removeEventListener('pointercancel', clear); stage.removeEventListener('wheel', wheel); stage.removeEventListener('mousedown', noAuto);
    },
  };
}
