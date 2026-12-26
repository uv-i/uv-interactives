'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  PlaneGeometry,
  ShaderMaterial,
  type Mesh,
} from 'three';
import { ARCH_STAGE } from '@/scene/archipelago/layout';
import { useReveal } from '@/scene/reveal/revealStore';
import { storm } from '@/scene/storm/stormState';
import { useScrollStore } from '@/animation/scrollStore';

/**
 * The dawn theme's own atmosphere: the morning after the storm.
 * Everything here is scaled by (1 - storm.amount), so it fades in as the
 * storm clears and is not drawn at all at dusk.
 * The rest of the dawn look lives where the matching dusk code does:
 * sun rays + departing clouds in SkyDome, sun glitter in Ocean.
 */

/* ── Low mist lying on the water ─────────────────────────────────────────── */

const MIST_SIZE = 320;
// Heights above the sea. why these odd numbers (were 0.7, 1.5, 2.4): the ground
// under the castle is flat at exactly 2.4, so that sheet lay IN the ground and
// flickered. Kept low so the mist sits on the water and the land stands out of it.
const MIST_LAYERS = [0.42, 1.08, 1.72];
const MIST_CENTRE: [number, number] = [2, -6]; // middle of the archipelago

const mistVert = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const mistFrag = /* glsl */ `
  uniform float uTime;
  uniform float uAmount;
  varying vec3 vW;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }
  float vnoise(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x), f.y);
  }
  void main() {
    // each layer drifts at its own speed so the sheets never line up
    vec2 q = vW.xz * 0.03 + vec2(uTime * (0.012 + vW.y * 0.004), vW.y * 3.7);
    float n = vnoise(q) * 0.65 + vnoise(q * 2.3 + 5.0) * 0.35;
    float a = smoothstep(0.38, 0.8, n);
    // thins out toward the open sea, and right in front of the lens
    a *= 1.0 - smoothstep(55.0, 125.0, length(vW.xz - vec2(${MIST_CENTRE[0].toFixed(1)}, ${MIST_CENTRE[1].toFixed(1)})));
    a *= smoothstep(6.0, 30.0, length(cameraPosition - vW));
    a *= 0.2 * uAmount;
    if (a < 0.004) discard;
    gl_FragColor = vec4(1.0, 0.9, 0.8, a);
    #include <colorspace_fragment>
  }
`;

function Mist() {
  const mesh = useRef<Mesh>(null);
  // ONE draw call: the three sheets are merged into one geometry
  const geo = useMemo(() => {
    const one = new PlaneGeometry(MIST_SIZE, MIST_SIZE).rotateX(-Math.PI / 2).toNonIndexed();
    const src = one.getAttribute('position');
    const pos = new Float32Array(src.count * 3 * MIST_LAYERS.length);
    MIST_LAYERS.forEach((y, li) => {
      for (let i = 0; i < src.count; i++) {
        pos.set([src.getX(i) + MIST_CENTRE[0], y, src.getZ(i) + MIST_CENTRE[1]], (li * src.count + i) * 3);
      }
    });
    one.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    return g;
  }, []);
  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: mistVert,
    fragmentShader: mistFrag,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame((_, dt) => {
    const calm = 1 - storm.amount;
    mat.uniforms.uTime.value += dt;
    // the mist burns off as you scroll down the first screen (eased, so it never snaps)
    const want = calm * (1 - 0.8 * useScrollStore.getState().heroProgress);
    mat.uniforms.uAmount.value += (want - mat.uniforms.uAmount.value) * Math.min(1, dt * 3);
    if (mesh.current) mesh.current.visible = calm > 0.01;
  });

  return (
    // why layer 2: keeps the mist out of the ocean's top-down foam prepass
    <mesh ref={(m) => { mesh.current = m; if (m) m.layers.set(2); }} geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />
  );
}

/* ── Gulls circling the lighthouse ───────────────────────────────────────── */

const GULLS = 9;
const LIGHTHOUSE: [number, number, number] = [29.5, 8, 0.1];

const gullVert = /* glsl */ `
  uniform float uTime;
  attribute vec4 aGull;   // orbit radius, height, phase, speed
  attribute float aTip;   // 1 on wing tips
  void main() {
    float ang = uTime * aGull.w + aGull.z;
    vec3 radial = vec3(cos(ang), 0.0, sin(ang));
    vec3 ahead = vec3(-sin(ang), 0.0, cos(ang)) * sign(aGull.w);
    vec3 c = vec3(${LIGHTHOUSE.map((v) => v.toFixed(1)).join(', ')})
           + radial * aGull.x + vec3(0.0, aGull.y + sin(uTime * 0.6 + aGull.z) * 0.5, 0.0);
    // wings: a glide with a few beats now and then
    float beat = sin(uTime * 7.0 + aGull.z * 5.0) * smoothstep(0.2, 0.7, sin(uTime * 0.9 + aGull.z * 3.0));
    vec3 p = c + radial * position.x + ahead * position.z
           + vec3(0.0, position.y + aTip * (0.12 + beat * 0.28), 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const gullFrag = /* glsl */ `
  uniform float uAmount;
  void main() {
    gl_FragColor = vec4(0.97, 0.96, 0.93, uAmount);
    #include <colorspace_fragment>
  }
`;

function rnd(i: number) { const s = Math.sin(i * 91.7) * 43758.5453; return s - Math.floor(s); }

function Gulls() {
  const mesh = useRef<Mesh>(null);
  // ONE draw call: every gull is two triangles (a wing each) in one geometry
  const geo = useMemo(() => {
    // why oversized (0.9 span when a person is ~0.5 tall): true-to-scale gulls
    // are under a pixel from the hero camera
    const wing = [[0, 0, 0.14], [0, 0, -0.1], [0.45, 0, -0.04]];   // root front, root back, tip
    const pos: number[] = [], gull: number[] = [], tip: number[] = [];
    for (let g = 0; g < GULLS; g++) {
      const d = [3 + rnd(g + 1) * 7, 2 + rnd(g + 2) * 6, rnd(g + 3) * 6.28, (0.25 + rnd(g + 4) * 0.3) * (g % 3 ? 1 : -1)];
      for (const side of [1, -1]) {
        wing.forEach(([x, y, z], vi) => {
          pos.push(x * side, y, z);
          gull.push(...d);
          tip.push(vi === 2 ? 1 : 0);
        });
      }
    }
    const b = new BufferGeometry();
    b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    b.setAttribute('aGull', new BufferAttribute(new Float32Array(gull), 4));
    b.setAttribute('aTip', new BufferAttribute(new Float32Array(tip), 1));
    return b;
  }, []);
  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: gullVert,
    fragmentShader: gullFrag,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame((_, dt) => {
    const calm = 1 - storm.amount;
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uAmount.value = calm;
    if (mesh.current) mesh.current.visible = calm > 0.01;
  });

  return (
    <mesh ref={(m) => { mesh.current = m; if (m) m.layers.set(2); }} geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />
  );
}

export function Dawn() {
  const ready = useReveal((s) => s.stage >= ARCH_STAGE.DOCK);
  const { camera } = useThree();
  useEffect(() => { camera.layers.enable(2); }, [camera]);
  if (!ready) return null;
  return (
    <>
      <Mist />
      <Gulls />
    </>
  );
}
