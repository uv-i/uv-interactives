'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  ShaderMaterial,
  Vector3,
  type AmbientLight,
  type MeshLambertMaterial,
  type Object3D,
} from 'three';
import { useTheme } from '@/scene/theme/themeStore';
import { useQualityStore } from '@/scene/quality/qualityStore';
import { useReveal } from '@/scene/reveal/revealStore';
import { ARCH_MODELS, ARCH_STAGE } from '@/scene/archipelago/layout';
import { cheapMaterials } from '@/scene/archipelago/merge';
import { storm } from '@/scene/storm/stormState';

/* ── Director: storm amount + lightning ───────────────────────────────────── */

/** Seconds between strikes. why: long gaps — frequent flashes read as a glitch
 *  and are a photosensitivity risk. Each strike is 2 pulses, well under 3/s.
 *  No reduced-motion check needed: detectQuality turns the whole 3D scene off
 *  for reduced-motion users, so this never runs for them. */
const STRIKE_MIN = 8;
const STRIKE_MAX = 18;

function StormDirector() {
  const isDusk = useTheme((s) => s.resolved === 'dusk');
  const light = useRef<AmbientLight>(null);
  const since = useRef(0); // seconds since the last strike
  const next = useRef(5);  // first strike comes early so a visitor sees one

  useFrame((_, dt) => {
    storm.amount += ((isDusk ? 1 : 0) - storm.amount) * Math.min(1, dt * 1.8);

    let flash = 0;
    if (isDusk) {
      since.current += dt;
      if (since.current > next.current) {
        since.current = 0;
        next.current = STRIKE_MIN + Math.random() * (STRIKE_MAX - STRIKE_MIN);
      }
      const t = since.current;
      // main pulse, then a weaker echo 0.22s later
      flash = Math.exp(-t * 7) + (t > 0.22 ? 0.55 * Math.exp(-(t - 0.22) * 9) : 0);
      if (flash < 0.004) flash = 0;
    }
    storm.flash = flash;
    if (light.current) light.current.intensity = flash * 1.6;
  });

  return <ambientLight ref={light} color="#b9c8ff" intensity={0} />;
}

/* ── Rain ─────────────────────────────────────────────────────────────────── */

const RAIN_BOX: [number, number, number] = [70, 46, 70];

const rainVert = /* glsl */ `
  uniform float uTime;
  uniform vec3  uBox;
  attribute float aTip;
  varying float vAlpha;
  void main() {
    // Streak direction = fall + wind. Every drop shares it, so the rain slants.
    vec3 vel = normalize(vec3(-0.30, -1.0, 0.12));
    float speed = 34.0 + 16.0 * fract(position.x * 13.7 + position.z * 7.1);
    vec3 p = position + vel * (uTime * speed);
    // Wrap inside a box that follows the camera: rain is everywhere the camera
    // goes, but each drop keeps its world position between frames.
    vec3 w = cameraPosition + mod(p - cameraPosition, uBox) - uBox * 0.5;
    w -= vel * aTip * 1.5;                      // tail end of the streak
    vec4 mv = viewMatrix * vec4(w, 1.0);
    float d = -mv.z;
    vAlpha = (1.0 - aTip * 0.85)                // bright head, faint tail
           * smoothstep(1.0, 6.0, d)            // no streaks in the lens
           * smoothstep(uBox.x * 0.5, uBox.x * 0.3, d)
           * step(0.0, w.y);                    // nothing under the sea
    gl_Position = projectionMatrix * mv;
  }
`;
const rainFrag = /* glsl */ `
  uniform vec3  uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() { gl_FragColor = vec4(uColor, vAlpha * uOpacity); }
`;

/** Wind-blown rain: ONE draw call of line segments, animated in the vertex shader. */
function Rain({ count }: { count: number }) {
  const { camera } = useThree();
  // why layer 2: the ocean's top-down foam prepass renders layer 0 with an
  // override material — rain on layer 0 would be drawn into the foam map.
  useEffect(() => { camera.layers.enable(2); }, [camera]);

  const geo = useMemo(() => {
    const pos = new Float32Array(count * 6);
    const tip = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * RAIN_BOX[0];
      const y = Math.random() * RAIN_BOX[1];
      const z = Math.random() * RAIN_BOX[2];
      pos.set([x, y, z, x, y, z], i * 6);
      tip[i * 2 + 1] = 1;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aTip', new BufferAttribute(tip, 1));
    return g;
  }, [count]);

  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: rainVert,
    fragmentShader: rainFrag,
    uniforms: {
      uTime:    { value: 0 },
      uBox:     { value: new Vector3(...RAIN_BOX) },
      uColor:   { value: new Color('#a9c2ff') },
      uOpacity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  }), []);

  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uOpacity.value = storm.amount * (0.3 + storm.flash * 0.5);
  });

  return (
    <lineSegments
      ref={(self) => { if (self) self.layers.set(2); }}
      geometry={geo}
      material={mat}
      frustumCulled={false}
      renderOrder={6}
    />
  );
}

/* ── Warm lights: lighthouse windows + dock lamp ──────────────────────────── */

const WINDOW_RE = /^windows/;
const WARM = new Color('#ffab4a');
const LAMP_RE = /DG_Lamp_Post/;

/** Makes the lighthouse windows glow and lights the dock lamp at dusk. */
function WarmLights() {
  const { scene: dock } = useGLTF(ARCH_MODELS.dock);
  const ready = useReveal((s) => s.stage >= ARCH_STAGE.BOATS);
  const windows = useRef<{ m: MeshLambertMaterial; base: Color; baseI: number }[]>([]);

  // Lamp head = top of the lamp-post node's bounding box.
  const lamp = useMemo(() => {
    dock.updateWorldMatrix(true, true);
    let node: Object3D | null = null;
    dock.traverse((o: Object3D) => { if (!node && LAMP_RE.test(o.name)) node = o; });
    if (!node) return null;
    const box = new Box3().setFromObject(node);
    const c = box.getCenter(new Vector3());
    return [c.x, box.max.y - 0.25, c.z] as [number, number, number];
  }, [dock]);

  useFrame(() => {
    // The material cache fills as glbs stream in — look again until found.
    if (windows.current.length === 0) {
      for (const m of cheapMaterials()) {
        if (!WINDOW_RE.test(m.name)) continue;
        const l = m as MeshLambertMaterial;
        windows.current.push({ m: l, base: l.emissive.clone(), baseI: l.emissiveIntensity });
      }
    }
    const a = storm.amount;
    for (const w of windows.current) {
      w.m.emissive.copy(w.base).lerp(WARM, a);
      w.m.emissiveIntensity = w.baseI + a * 5;
    }
  });

  if (!ready || !lamp) return null;
  return <LampGlow position={lamp} />;
}

function LampGlow({ position }: { position: [number, number, number] }) {
  const isDusk = useTheme((s) => s.resolved === 'dusk');
  if (!isDusk) return null;
  return (
    <group position={position}>
      {/* unlit and bright enough to cross the bloom threshold in Effects.tsx */}
      <mesh>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshBasicMaterial color="#ffc070" toneMapped={false} />
      </mesh>
      {/* why a fake halo: bloom is off on medium tier (integrated GPUs), and a
          lamp with no glow reads as a dot. One additive sphere, no post-process. */}
      <mesh>
        <sphereGeometry args={[0.75, 12, 10]} />
        <meshBasicMaterial color="#ff9a3c" transparent opacity={0.22} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </mesh>
      <pointLight color="#ffa94d" intensity={18} distance={18} decay={2} />
    </group>
  );
}

/* ── Mount ────────────────────────────────────────────────────────────────── */

/** Everything storm-related that lives in the 3D scene. Dusk theme only. */
export function Storm() {
  const tier = useQualityStore((s) => s.tier);
  const isDusk = useTheme((s) => s.resolved === 'dusk');
  const rain = tier === 'high' ? 1400 : tier === 'medium' ? 800 : 0;

  return (
    <>
      <StormDirector />
      <WarmLights />
      {isDusk && rain > 0 ? <Rain count={rain} /> : null}
    </>
  );
}
