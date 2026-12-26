'use client';

import { openWater, useCameraStore } from '@/scene/cameraStore';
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
  type PointLight,
  type MeshLambertMaterial,
  type Object3D,
} from 'three';
import { useTheme } from '@/scene/theme/themeStore';
import { useQualityStore } from '@/scene/quality/qualityStore';
import { useReveal } from '@/scene/reveal/revealStore';
import { ARCH_MODELS, ARCH_STAGE } from '@/scene/archipelago/layout';
import { cheapMaterials } from '@/scene/archipelago/merge';
import { storm } from '@/scene/storm/stormState';
import { Volcanoes } from '@/scene/storm/Volcano';
import { SoftGlow } from '@/scene/storm/SoftGlow';
import { Spray } from '@/scene/storm/Spray';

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
  const lastCut = useRef(useCameraStore.getState().cutId);

  useFrame((_, dt) => {
    storm.amount += ((isDusk ? 1 : 0) - storm.amount) * Math.min(1, dt * 1.8);

    // A cut from a landmark shot to a page: lightning strikes on the cut and a
    // sheet of rain runs down the glass (WindowDrops reads storm.wash).
    const cutId = useCameraStore.getState().cutId;
    if (cutId !== lastCut.current) {
      lastCut.current = cutId;
      if (isDusk) { since.current = 0; storm.wash = 1; }
    }
    storm.wash *= Math.exp(-dt * 1.6);
    if (storm.wash < 0.004) storm.wash = 0;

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
    // No lightning behind page content: a flashing background is irritating to
    // read over. The strike on a page cut still shows; it fades as the water takes over.
    flash *= 1 - openWater.amount;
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
    // thinner behind page content (open water)
    mat.uniforms.uOpacity.value = storm.amount * (0.3 + storm.flash * 0.5) * (1 - 0.6 * openWater.amount);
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

/* ── Night materials: dull the land, light the windows ─────────────────────── */

type Kind = 'window' | 'lava' | 'smoke' | 'castle' | 'land';
function kindOf(name: string): Kind {
  if (/^windows/.test(name)) return 'window';
  if (/^Lava/.test(name)) return 'lava';
  if (/^Cloud/.test(name)) return 'smoke';
  if (/RedBrick|Briks_Castle|Roof_Tiles/.test(name)) return 'castle';
  return 'land';
}

const WARM = new Color('#ffab4a');
const LAVA = new Color('#ff5a14');
const SMOKE = new Color('#3a3640');
/** Night tint multiplied into every land material. Low green on purpose: it
 *  is what stops the grass from popping off a dark, blue scene. */
// setRGB = linear values, i.e. the actual multipliers: red ×0.62, green ×0.5, blue ×0.85
const NIGHT_TINT = new Color().setRGB(0.62, 0.5, 0.85);
/** Castle at night: darker, deeper brick red (green and blue cut more than red). */
const CASTLE_NIGHT = new Color().setRGB(0.6, 0.42, 0.45);
/** A trace of self-glow so the castle never goes fully black. Kept tiny:
 *  self-glow has no shading, so any more of it erases the wall detail. */
const CASTLE_FLOOR = new Color('#8a2a20');

interface Graded {
  m: MeshLambertMaterial;
  kind: Kind;
  color: Color;      // daytime colour
  night: Color;      // colour at full storm
  emissive: Color;
  emissiveI: number;
}

/**
 * Regrades the world's materials for the storm, every frame, by storm.amount.
 *
 * why materials and not a full-screen desaturate: a screen-wide filter would
 * also wash out the warm lights, which are the whole point of the night look.
 */
function StormMaterials() {
  const graded = useRef(new Map<string, Graded>());

  useFrame(() => {
    // The material cache fills as glbs stream in — pick up new ones as they appear.
    for (const mat of cheapMaterials()) {
      if (graded.current.has(mat.uuid)) continue;
      const m = mat as MeshLambertMaterial;
      const kind = kindOf(m.name);
      const night =
        kind === 'smoke' ? SMOKE.clone()
        : kind === 'land' ? m.color.clone().multiply(NIGHT_TINT)
        : kind === 'castle' ? m.color.clone().multiply(CASTLE_NIGHT)
        : m.color.clone();
      // The castle's self-glow goes through its own texture, so even the
      // glow shows bricks instead of a flat colour.
      if (kind === 'castle' && m.map && !m.emissiveMap) {
        m.emissiveMap = m.map;
        m.needsUpdate = true;
      }
      graded.current.set(m.uuid, {
        m, kind, night,
        color: m.color.clone(),
        emissive: m.emissive.clone(),
        emissiveI: m.emissiveIntensity,
      });
    }

    const a = storm.amount;
    for (const g of graded.current.values()) {
      g.m.color.copy(g.color).lerp(g.night, a);
      if (g.kind === 'window') {
        g.m.emissive.copy(g.emissive).lerp(WARM, a);
        g.m.emissiveIntensity = g.emissiveI + a * 5;
      } else if (g.kind === 'lava') {
        g.m.emissive.copy(LAVA);
        g.m.emissiveIntensity = 0.5 + a * 1.3; // glows by day too: it is lava
      } else if (g.kind === 'castle') {
        // Scale the colour, not emissiveIntensity: three's default intensity is
        // 1, so `intensity + small` meant FULL glow — a flat red that hid all
        // shading and, later, the brick texture.
        g.m.emissive.copy(CASTLE_FLOOR).multiplyScalar(a * 0.3);
      }
    }
  });
  return null;
}

/* ── Fake lights: lamp, torches ───────────────────────────────────────────── */

/** A light source you can see: a bright core plus a soft halo. No real light. */
function Glow({
  position,
  core = '#ffc070',
  halo = '#ff9a3c',
  size = 0.16,
}: {
  position: [number, number, number];
  core?: string;
  halo?: string;
  size?: number;
}) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[size, 10, 8]} />
        <meshBasicMaterial color={core} toneMapped={false} />
      </mesh>
      <SoftGlow radius={size * 5} color={halo} opacity={0.55} />
    </group>
  );
}

const LAMP_RE = /DG_Lamp_Post/;

/** Torches flank the castle gate; one more in the tower. Positions from structures.glb. */
const TORCHES: [number, number, number][] = [
  [0.2, 4.4, 2.8],
  [4.6, 4.4, 2.8],
  [7.45, 4.8, 5.65],
];

function NightLights() {
  const { scene: dock } = useGLTF(ARCH_MODELS.dock);
  const ready = useReveal((s) => s.stage >= ARCH_STAGE.BOATS);
  const isDusk = useTheme((s) => s.resolved === 'dusk');
  const castle = useRef<PointLight>(null);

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

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    // two sines out of step = an uneven flicker, like flame
    if (castle.current) castle.current.intensity = 3.2 * (0.82 + 0.18 * Math.sin(t * 6.1) * Math.sin(t * 2.7));
  });

  if (!ready || !isDusk) return null;
  return (
    <>
      {lamp ? (
        <>
          <Glow position={lamp} />
          <pointLight position={lamp} color="#ffa94d" intensity={18} distance={18} decay={2} />
        </>
      ) : null}

      {TORCHES.map((p, i) => <Glow key={i} position={p} core="#ffc878" halo="#ff8a2c" size={0.1} />)}
      {/* ONE real light for the whole castle front, placed out in front of the
          gate so it rakes the wall. why one: every point light is paid per
          pixel on every lit surface; three torches each with a light would
          triple that for no visible gain. */}
      {/* Off to one side and warm-white, not orange: a light dead ahead in the
          wall's own colour lit every face equally and flattened the castle
          into a red cut-out. From the side, faces differ and the shape reads. */}
      <pointLight ref={castle} position={[-2.6, 5.4, 6.2]} color="#ffd9a8" distance={16} decay={2} />
    </>
  );
}

/* ── Mount ────────────────────────────────────────────────────────────────── */

/** Everything storm-related that lives in the 3D scene. */
export function Storm() {
  const tier = useQualityStore((s) => s.tier);
  const isDusk = useTheme((s) => s.resolved === 'dusk');
  // why phones get the 3D rain too (they had a CSS overlay): the overlay was one
  // tile of five streaks repeated, which read as ruled parallel lines, and it
  // was a second full-screen layer to blend over the canvas every frame. These
  // are a few hundred thin lines in one draw call, with real depth.
  const rain = tier === 'high' ? 1400 : tier === 'medium' ? 800 : 380;

  return (
    <>
      <StormDirector />
      <StormMaterials />
      <NightLights />
      <Volcanoes />
      <Spray />
      {isDusk && rain > 0 ? <Rain count={rain} /> : null}
    </>
  );
}
