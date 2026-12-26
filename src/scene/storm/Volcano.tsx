'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ShaderMaterial,
  type PerspectiveCamera,
  type PointLight,
} from 'three';
import { useReveal } from '@/scene/reveal/revealStore';
import { ARCH_STAGE } from '@/scene/archipelago/layout';
import { storm } from '@/scene/storm/stormState';
import { SoftGlow } from '@/scene/storm/SoftGlow';

/** Crater tops, read from peaks.glb (highest vertices of Plane.007 / Plane.008). */
export const CRATERS: [number, number, number][] = [
  [-15.4, 6.3, -28.4], // rear-left volcano (has the lava flows)
  [12.4, 6.2, -16.9],  // green cone behind the castle
];
const PUFFS_PER_CRATER = 22;

const smokeVert = /* glsl */ `
  uniform float uTime;
  uniform float uPx;      // pixels per world unit at distance 1
  attribute float aSeed;
  varying float vAlpha;
  varying float vHeat;
  void main() {
    // Each puff loops through its own life: born in the crater, rises, drifts
    // downwind, swells and thins out.
    float life = fract(uTime * 0.06 * (0.7 + 0.6 * fract(aSeed * 7.31)) + aSeed);
    vec3 p = position;
    p.y += life * 10.0;
    p.x += sin(aSeed * 91.0) * 0.7 * life - 5.0 * life * life;   // wind blows toward -x
    p.z += cos(aSeed * 57.0) * 0.7 * life + 1.5 * life * life;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = mix(1.4, 6.5, life) * uPx / -mv.z;
    vAlpha = smoothstep(0.0, 0.08, life) * (1.0 - life);
    vHeat = 1.0 - smoothstep(0.0, 0.3, life);
  }
`;
const smokeFrag = /* glsl */ `
  uniform vec3 uSmoke;
  uniform vec3 uFire;
  uniform float uFlash;
  uniform float uThick;
  varying float vAlpha;
  varying float vHeat;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.12, d) * vAlpha * 0.6 * uThick;
    if (a < 0.004) discard;
    // lit from below by the crater while young, grey once it has cooled
    vec3 col = mix(uSmoke, uFire, vHeat * 0.75) + uFlash * 0.25;
    gl_FragColor = vec4(col, a);
  }
`;

const SMOKE_DAY = new Color('#8f8a86');
const SMOKE_NIGHT = new Color('#2b2730');

/** Active volcanoes: glowing crater, flickering light, drifting smoke. Both themes. */
export function Volcanoes() {
  const ready = useReveal((s) => s.stage >= ARCH_STAGE.PEAKS + 1);
  const { camera, gl } = useThree();
  // why layer 2: keeps the smoke out of the ocean's top-down foam prepass
  useEffect(() => { camera.layers.enable(2); }, [camera]);
  const lights = useRef<(PointLight | null)[]>([]);

  const geo = useMemo(() => {
    const n = CRATERS.length * PUFFS_PER_CRATER;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    CRATERS.forEach((c, ci) => {
      for (let i = 0; i < PUFFS_PER_CRATER; i++) {
        const k = ci * PUFFS_PER_CRATER + i;
        pos.set(c, k * 3);
        seed[k] = (i + ci * 0.37) / PUFFS_PER_CRATER;
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 1));
    return g;
  }, []);

  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: smokeVert,
    fragmentShader: smokeFrag,
    uniforms: {
      uTime: { value: 0 },
      uPx: { value: 600 },
      uSmoke: { value: SMOKE_NIGHT.clone() },
      uFire: { value: new Color('#ff6a1a') },
      uFlash: { value: 0 },
      uThick: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
  }), []);

  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame(({ clock }, dt) => {
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uFlash.value = storm.flash;
    // the morning after, the craters are down to a thin wisp
    mat.uniforms.uThick.value = 0.4 + 0.6 * storm.amount;
    (mat.uniforms.uSmoke.value as Color).copy(SMOKE_DAY).lerp(SMOKE_NIGHT, storm.amount);
    const fov = (camera as PerspectiveCamera).fov ?? 50;
    mat.uniforms.uPx.value = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360));
    // crater light flickers like fire, brighter at night
    const t = clock.getElapsedTime();
    lights.current.forEach((l, i) => {
      if (l) l.intensity = (5 + storm.amount * 9) * (0.8 + 0.2 * Math.sin(t * 5.3 + i * 2.1) * Math.sin(t * 2.2 + i));
    });
  });

  if (!ready) return null;
  return (
    <>
      <points
        ref={(self) => { if (self) self.layers.set(2); }}
        geometry={geo}
        material={mat}
        frustumCulled={false}
        renderOrder={4}
      />
      {CRATERS.map((c, i) => (
        <group key={i} position={c}>
          {/* molten cap: small and low, sunk into the peak */}
          <mesh position={[0, -0.12, 0]} scale={[1, 0.35, 1]}>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshBasicMaterial color="#ff8a2a" toneMapped={false} />
          </mesh>
          {/* heat haze above the crater: two soft balls, small bright + large faint */}
          <SoftGlow radius={1.1} color="#ff6a18" opacity={0.7} position={[0, 0.25, 0]} />
          <SoftGlow radius={2.6} color="#ff4a0c" opacity={0.28} position={[0, 0.9, 0]} />
          <pointLight
            ref={(el) => { lights.current[i] = el; }}
            position={[0, 1.2, 0]}
            color="#ff6a1a"
            distance={16}
            decay={2}
          />
        </group>
      ))}
    </>
  );
}
