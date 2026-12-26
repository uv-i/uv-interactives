'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  ShaderMaterial,
  Vector3,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import { ARCH_MODELS, ARCH_STAGE } from '@/scene/archipelago/layout';
import { useReveal } from '@/scene/reveal/revealStore';
import { oceanClock } from '@/scene/waveMath';
import { storm } from '@/scene/storm/stormState';
import { CRATERS } from '@/scene/storm/Volcano';

const BINS = 16;              // shoreline points tried per island (one per compass slice)
const DROPS = 14;             // droplets per burst
const LIFE = 1.3;             // seconds a droplet lives
// The shore foam in Ocean.tsx swells on sin(uTime * 1.4 + x * 0.22 + z * 0.17).
// Bursts use the same wave, so spray goes up exactly when the surf comes in.
const PULSE_SPEED = 1.4;
const PERIOD = (Math.PI * 2) / PULSE_SPEED;

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uPx;
  uniform float uAmount;
  attribute vec3 aVel;
  attribute float aStart;   // when in the cycle this droplet's burst begins
  attribute float aSize;
  varying float vAlpha;
  void main() {
    float t = mod(uTime - aStart, ${PERIOD.toFixed(4)});
    float life = t / ${LIFE.toFixed(2)};
    // thrown up and out, then pulled back down
    vec3 p = position + aVel * t + vec3(-1.2, -4.2 * t, 0.4) * t;   // gravity + wind toward -x
    p.y = max(p.y, 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float alive = step(life, 1.0) * uAmount;
    gl_PointSize = aSize * (0.6 + life) * uPx / -mv.z * alive;
    vAlpha = (1.0 - life) * alive;
  }
`;
const frag = /* glsl */ `
  uniform float uFlash;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.1, d) * vAlpha * 0.55;
    if (a < 0.004) discard;
    // unlit, so dimmed by hand for night; lightning lights it up
    gl_FragColor = vec4(vec3(0.62, 0.7, 0.86) * (1.0 + uFlash), a);
  }
`;

/** Deterministic 0..1. */
function rnd(i: number) { const s = Math.sin(i * 91.7) * 43758.5453; return s - Math.floor(s); }

/**
 * Spray where the storm surf hits the islands: bursts of droplets thrown up
 * from points on each island's waterline. ONE draw call for all of it.
 *
 * Shoreline points are found from the islands model itself (the farthest
 * low vertex in each compass slice), so a re-export moves the spray with it.
 * Covers the islands, the volcano rocks and the jetty.
 */
export function Spray() {
  const { scene } = useGLTF(ARCH_MODELS.islands);
  const { scene: peaks } = useGLTF(ARCH_MODELS.peaks);
  const { scene: dock } = useGLTF(ARCH_MODELS.dock);
  const ready = useReveal((s) => s.stage >= ARCH_STAGE.BOATS);
  const { camera, gl } = useThree();
  useEffect(() => { camera.layers.enable(2); }, [camera]);

  const geo = useMemo(() => {
    const v = new Vector3();
    /** Every vertex of `root` at the waterline, in world space. */
    const lowVerts = (root: Object3D, only?: RegExp) => {
      const out: [number, number][] = [];
      root.updateWorldMatrix(true, true);
      root.traverse((o: Object3D) => {
        const m = o as Mesh;
        if (!m.isMesh || (only && !only.test(m.name))) return;
        const pos = m.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          if (v.y < 0.6) out.push([v.x, v.z]);
        }
      });
      return out;
    };

    // Each group is one thing standing in the sea: [centre x, centre z, its waterline verts]
    const groups: [number, number, [number, number][]][] = [];
    const boxes: Box3[] = [];
    scene.updateWorldMatrix(true, true);
    scene.traverse((o: Object3D) => {
      if (!(o as Mesh).isMesh) return;
      const box = new Box3().setFromObject(o);
      boxes.push(box);
      groups.push([(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2, lowVerts(o)]);
    });
    const islandCount = groups.length;
    // volcano rocks: whatever in peaks.glb touches the water within reach of a crater
    const peakLow = lowVerts(peaks);
    CRATERS.forEach(([cx, , cz]) =>
      groups.push([cx, cz, peakLow.filter(([x, z]) => Math.hypot(x - cx, z - cz) < 18)]));
    // the jetty's piles
    const jetty = lowVerts(dock, /Pier_Jetty/);
    if (jetty.length) {
      groups.push([
        jetty.reduce((a, q) => a + q[0], 0) / jetty.length,
        jetty.reduce((a, q) => a + q[1], 0) / jetty.length,
        jetty,
      ]);
    }

    // 1. shoreline points: [x, z, outward x, outward z] — the farthest
    // waterline vertex in each compass slice of each group
    const shore: [number, number, number, number][] = [];
    groups.forEach(([cx, cz, pts], gi) => {
      const best = new Array<[number, number, number] | null>(BINS).fill(null); // [dist, x, z]
      for (const [x, z] of pts) {
        const dx = x - cx, dz = z - cz;
        const bin = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * BINS) % BINS;
        const d = Math.hypot(dx, dz);
        const b = best[bin];
        if (!b || d > b[0]) best[bin] = [d, x, z];
      }
      best.forEach((b) => {
        if (!b || b[0] < 0.01) return;
        const [d, x, z] = b;
        const ox = (x - cx) / d, oz = (z - cz) / d;
        // skip the far side (never seen from the hero camera at +z) …
        if (oz < -0.35) return;
        // … and points that sit inside an island (a neighbour, or the one a rock/jetty stands on)
        const inside = boxes.some((bx, bi) => (gi >= islandCount || bi !== gi) &&
          x > bx.min.x + 1.5 && x < bx.max.x - 1.5 && z > bx.min.z + 1.5 && z < bx.max.z - 1.5);
        if (!inside) shore.push([x, z, ox, oz]);
      });
    });

    // 2. droplets
    const n = shore.length * DROPS;
    const position = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const start = new Float32Array(n);
    const size = new Float32Array(n);
    shore.forEach(([x, z, ox, oz], si) => {
      // moment in the cycle when the surf pulse peaks at this spot
      const peak = (Math.PI / 2 - (x * 0.22 + z * 0.17)) / PULSE_SPEED;
      const strength = 0.55 + rnd(si * 3.1) * 0.75;    // some rocks take bigger hits
      for (let k = 0; k < DROPS; k++) {
        const i = si * DROPS + k, r = (j: number) => rnd(i * 7.3 + j);
        position.set([x + (r(1) - 0.5) * 1.2, 0.1, z + (r(2) - 0.5) * 1.2], i * 3);
        vel.set([
          ox * (0.4 + r(3) * 1.3) + (r(4) - 0.5) * 1.2,
          (2.6 + r(5) * 2.6) * strength,
          oz * (0.4 + r(6) * 1.3) + (r(7) - 0.5) * 1.2,
        ], i * 3);
        start[i] = peak + r(8) * 0.35;
        size[i] = 0.28 + r(9) * 0.4;
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3));
    g.setAttribute('aVel', new BufferAttribute(vel, 3));
    g.setAttribute('aStart', new BufferAttribute(start, 1));
    g.setAttribute('aSize', new BufferAttribute(size, 1));
    return g;
  }, [scene, peaks, dock]);

  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: { uTime: { value: 0 }, uPx: { value: 600 }, uAmount: { value: 0 }, uFlash: { value: 0 } },
    transparent: true,
    depthWrite: false,
  }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame(() => {
    mat.uniforms.uTime.value = oceanClock.t;      // same clock as the surf
    mat.uniforms.uAmount.value = storm.amount;    // no spray on a calm dawn
    mat.uniforms.uFlash.value = storm.flash;
    const fov = (camera as PerspectiveCamera).fov ?? 50;
    mat.uniforms.uPx.value = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360));
  });

  if (!ready) return null;
  return (
    <points
      ref={(self) => { if (self) self.layers.set(2); }}
      geometry={geo}
      material={mat}
      frustumCulled={false}
      renderOrder={3}
    />
  );
}
