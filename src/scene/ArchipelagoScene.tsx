'use client'; // buoyancy-v102

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  ACESFilmicToneMapping,
  Color,
  NoToneMapping,
  Vector3,
  type AmbientLight,
  type DirectionalLight,
  type Fog,
  type HemisphereLight,
  type Object3D,
} from 'three';
import { useQualityStore } from '@/scene/quality/qualityStore';
import { Ocean } from '@/scene/Ocean';
import { Effects } from '@/scene/Effects';
import { Reveal3D } from '@/scene/reveal/Reveal3D';
import { useReveal } from '@/scene/reveal/revealStore';
import { useTheme } from '@/scene/theme/themeStore';
import { THEME_GRADE } from '@/scene/theme/grade';
import { SkyDome } from '@/scene/theme/SkyDome';
import {
  ARCH_MODELS, ARCH_STAGE, discElevation, fitBodyDir, fogPush,
  responsiveR, zoomPosFromR, targetFromR,
} from '@/scene/archipelago/layout';
import { mergeByMaterial, cheapenMaterials } from '@/scene/archipelago/merge';
import { LighthouseBeam } from '@/scene/LighthouseBeam';
import { BoatBuoyancy } from '@/scene/BoatBuoyancy2';
import { Landmarks } from '@/scene/Landmarks';
import { BottlePulse } from '@/scene/BottlePulse';
import { Storm } from '@/scene/storm/Storm';
import { Dawn, CLOUD_SHADES, CLOUD_SHADE_DIR } from '@/scene/dawn/Dawn';
import { storm } from '@/scene/storm/stormState';
import { oceanSegments } from '@/scene/waveMath';
import { easeOutBack } from '@/scene/reveal/easing';

const LERP = 1.8;

const BOAT_RE = /DG_Boat_Catamaran/;
// Module-level so their identity is stable: ArchModel re-merges its whole glb
// whenever `skip` changes, and an inline arrow is a new function every render.
const skipBoats = (o: Object3D) => BOAT_RE.test(o.name);
// peaks.glb carries the old Blender water plane ("Plane.004", material
// plane.001): an 88-unit tilted quad about 4 units under the sea. The opaque
// ocean hides it, but the shore-foam prepass saw it as ground near sea level
// and drew a straight-edged slab of foam along its high edge (seen from the
// Contact camera). three strips the dot from the node name.
// why skip here and not re-export: no Blender round trip, and the plane stays
// in the .blend for anyone who wants it.
const skipWaterPlane = (o: Object3D) => /^Plane\.?004$/.test(o.name);

/** Loads a group glb and clones it (world transforms baked -> mount at origin). */
function ArchModel({ url, skip }: { url: string; skip?: (o: Object3D) => boolean }) {
  const { scene } = useGLTF(url);
  const obj = useMemo(() => mergeByMaterial(scene, skip), [scene, skip]);
  return <primitive object={obj} />;
}

/**
 * Reveals the top-level children of a group glb ONE BY ONE (staggered pop).
 * Stops doing per-frame work once every child has finished appearing.
 */
function StaggeredGroup({
  url,
  stage,
  step = 0.04,
  dur = 0.55,
}: {
  url: string;
  stage: number;
  step?: number;
  dur?: number;
}) {
  const { scene } = useGLTF(url);
  const world = useMemo(() => {
    const w = scene.clone(true);
    cheapenMaterials(w);
    return w;
  }, [scene]);
  const current = useReveal((s) => s.stage);
  const elapsed = useRef(0);
  const done = useRef(false);
  const bases = useRef<Vector3[]>([]);
  const rest = useRef<number[]>([]);   // each plant's upright rotation.z
  const windT = useRef(0);

  useEffect(() => {
    bases.current = world.children.map((c: Object3D) => c.scale.clone());
    rest.current = world.children.map((c: Object3D) => c.rotation.z);
    world.children.forEach((c: Object3D) => {
      c.scale.setScalar(0.0001);
      c.visible = false;
    });
  }, [world]);

  useFrame((_, dt) => {
    if (done.current) {
      // Storm wind: every plant leans and recovers, out of step with its
      // neighbours, in slow gusts. Costs one sin() per plant per frame.
      if (storm.amount < 0.01) return;
      windT.current += dt;
      const t = windT.current;
      const gust = (0.55 + 0.45 * Math.sin(t * 0.35)) * storm.amount;
      world.children.forEach((c: Object3D, i: number) => {
        c.rotation.z = rest.current[i] + Math.sin(t * 1.7 + i * 0.73) * 0.05 * gust - 0.04 * gust;
      });
      return;
    }
    const active = current >= stage;
    if (!active) {
      elapsed.current = 0;
      return;
    }
    elapsed.current += dt;
    const n = world.children.length;
    world.children.forEach((c: Object3D, i: number) => {
      const local = Math.min(1, Math.max(0, (elapsed.current - i * step) / dur));
      const base = bases.current[i];
      if (!base) return;
      c.scale.copy(base).multiplyScalar(Math.max(0.0001, easeOutBack(local)));
      c.visible = local > 0.001;
    });
    if (elapsed.current > n * step + dur + 0.1) {
      world.children.forEach((c: Object3D, i: number) => {
        const base = bases.current[i];
        if (base) c.scale.copy(base);
        c.visible = true;
      });
      done.current = true;
    }
  });

  return <primitive object={world} />;
}

const SHADOW_SETTLE = 16;  // seconds the shadow map keeps redrawing (covers the staged reveal)
const SHADOW_HALF = 52;    // half-width of the shadowed square, world units (covers every island)

/** Lights + fog + exposure crossfading toward the active theme grade (cached targets). */
function GradedAtmosphere({ fogPush }: { fogPush: number }) {
  const theme = useTheme((s) => s.resolved);
  const lowTier = useQualityStore((s) => s.tier === 'low');
  const { scene, gl } = useThree();
  const amb = useRef<AmbientLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const key = useRef<DirectionalLight>(null);
  const fill = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);

  // rebuilt only on theme change — zero per-frame allocation
  const t = useMemo(() => {
    const g = THEME_GRADE[theme];
    return {
      g,
      amb:      new Color(g.ambient.color),
      hemiSky:  new Color(g.hemi.sky),
      hemiGnd:  new Color(g.hemi.ground),
      keyCol:   new Color(g.key.color),
      fillCol:  new Color(g.fill.color),
      rimCol:   new Color(g.rim.color),
      fog:      new Color(g.fog.color),
      keyDir:   new Vector3(...g.key.dir),
      fillDir:  new Vector3(...g.fill.dir),
      rimDir:   new Vector3(...g.rim.dir),
    };
  }, [theme]);

  // Sunrise shadows: dawn only, never on phones. The world is static once it
  // has risen out of the sea, so the shadow map is drawn for SHADOW_SETTLE
  // seconds after load / a theme switch and then frozen: after that the only
  // cost is the lookup on land pixels.
  // why not live shadows: a second pass over 176k triangles every frame, on a
  // scene that is already fill-rate bound on integrated graphics.
  // ponytail: boats and the ship arrive after the freeze and cast nothing
  // (the sea does not receive shadows anyway).
  const shadowsOn = theme === 'dawn' && !lowTier;
  const settle = useRef(0);
  useEffect(() => { settle.current = SHADOW_SETTLE; }, [theme, shadowsOn]);
  useEffect(() => {
    const s = key.current?.shadow;
    if (!s) return;
    s.autoUpdate = false;
    s.mapSize.set(2048, 2048);
    s.bias = -0.0006;
    s.normalBias = 0.08;
    const c = s.camera;
    c.left = c.bottom = -SHADOW_HALF; c.right = c.top = SHADOW_HALF;
    c.near = 1; c.far = 190;
    c.updateProjectionMatrix();
  }, []);

  useFrame((_, dt) => {
    const k = Math.min(1, dt * LERP);
    const g = t.g;
    if (shadowsOn && settle.current > 0 && key.current) {
      settle.current -= dt;
      key.current.shadow.needsUpdate = true;
    }
    if (amb.current) {
      amb.current.color.lerp(t.amb, k);
      amb.current.intensity += (g.ambient.intensity - amb.current.intensity) * k;
    }
    if (hemi.current) {
      hemi.current.color.lerp(t.hemiSky, k);
      hemi.current.groundColor.lerp(t.hemiGnd, k);
      hemi.current.intensity += (g.hemi.intensity - hemi.current.intensity) * k;
    }
    if (key.current) {
      key.current.color.lerp(t.keyCol, k);
      key.current.intensity += (g.key.intensity - key.current.intensity) * k;
      key.current.position.lerp(t.keyDir, k);
    }
    if (fill.current) {
      fill.current.color.lerp(t.fillCol, k);
      fill.current.intensity += (g.fill.intensity - fill.current.intensity) * k;
      fill.current.position.lerp(t.fillDir, k);
    }
    if (rim.current) {
      rim.current.color.lerp(t.rimCol, k);
      rim.current.intensity += (g.rim.intensity - rim.current.intensity) * k;
      rim.current.position.lerp(t.rimDir, k);
    }
    if (scene.fog) {
      const f = scene.fog as Fog;
      f.color.lerp(t.fog, k);
      f.near += (g.fog.near + fogPush - f.near) * k;
      f.far += (g.fog.far + fogPush - f.far) * k;
    }
    gl.toneMappingExposure += (g.exposure - gl.toneMappingExposure) * k;
    // Low tier has no effect composer, so the renderer's own tone mapping is
    // live there. Make it match what the composer tiers show: ACES at dusk,
    // none at dawn. why: with ACES on, dawn on phones came out as a hard
    // orange band over a near-black sea — a different picture from desktop.
    // Not touched on other tiers: the composer owns tone mapping there.
    if (lowTier) gl.toneMapping = theme === 'dawn' ? NoToneMapping : ACESFilmicToneMapping;
  });

  const d = THEME_GRADE.dusk;
  return (
    <>
      <fog attach="fog" args={[d.fog.color, d.fog.near, d.fog.far]} />
      <ambientLight ref={amb} />
      <hemisphereLight ref={hemi} />
      <directionalLight ref={key}  position={d.key.dir} castShadow={shadowsOn} />
      <directionalLight ref={fill} position={d.fill.dir} />
      <directionalLight ref={rim}  position={d.rim.dir} />
    </>
  );
}

export function ArchipelagoScene() {
  const reducedMotion = useQualityStore((s) => s.reducedMotion);
  const tier = useQualityStore((s) => s.tier);
  const theme = useTheme((s) => s.resolved);
  const g = THEME_GRADE[theme];
  const size = useThree((s) => s.size);
  const push = fogPush(size.width, size.height);
  // same fitted sun/moon direction as the SkyDome, so reflections sit under the disc
  const bodyDir = useMemo(() => fitBodyDir(g.bodyDir, size.width, size.height), [g, size.width, size.height]);
  // The sun/moon is placed for the hero shot. When the drone tilts down on
  // scroll, its pitch is held at the hero's (less a little for mouse sway).
  // why: on tall windows the disc is placed by screen position, so it followed
  // the tilt down, and the sea's haze line (which ends under the disc) dropped
  // below the islands: they stood in sky.
  const discElev = useMemo(() => {
    const R = responsiveR(size.width, size.height);
    const p = zoomPosFromR(R), t = targetFromR(R);
    const heroPitch = -Math.atan2(p[1] - t[1], Math.hypot(p[0] - t[0], p[2] - t[2])) - 0.06;
    return (camY: number, pitch: number) => discElevation(camY, Math.max(pitch, heroPitch), size.width, size.height);
  }, [size.width, size.height]);
  const segments = oceanSegments(tier);
  const boatsReady = useReveal((s) => s.stage >= ARCH_STAGE.BOATS);

  useEffect(() => {
    if (reducedMotion) {
      useReveal.getState().revealAll();
      return;
    }
    const set = useReveal.getState().setStage;
    const steps: [number, number][] = [
      [ARCH_STAGE.ISLANDS,    250],
      [ARCH_STAGE.PEAKS,     1100],
      [ARCH_STAGE.FLORA,     1950],   // vegetation before buildings
      [ARCH_STAGE.STRUCTURES,2700],
      [ARCH_STAGE.DOCK,      3700],
      [ARCH_STAGE.BOATS,     5000],   // boats + bottle glow
      [ARCH_STAGE.BEAM,      6200],   // lighthouse beam
      [ARCH_STAGE.PLACARDS,  7400],   // landmark cards
    ];
    const timers = steps.map(([s, ms]) => window.setTimeout(() => set(s), ms));
    return () => {
      timers.forEach((tm) => window.clearTimeout(tm));
    };
  }, [reducedMotion]);

  return (
    <>
      <SkyDome bodyDir={bodyDir} discElevation={discElev} />
      <GradedAtmosphere fogPush={push} />

      <Reveal3D stage={ARCH_STAGE.ISLANDS} mode="rise" rise={9}>
        <ArchModel url={ARCH_MODELS.islands} />
      </Reveal3D>

      <Reveal3D stage={ARCH_STAGE.PEAKS} mode="rise" rise={13}>
        <ArchModel url={ARCH_MODELS.peaks} skip={skipWaterPlane} />
      </Reveal3D>

      {/* Flora (vegetation) before structures (buildings) */}
      <StaggeredGroup url={ARCH_MODELS.flora} stage={ARCH_STAGE.FLORA} />

      <Reveal3D stage={ARCH_STAGE.STRUCTURES} mode="rise" rise={6}>
        <ArchModel url={ARCH_MODELS.structures} />
      </Reveal3D>

      <Reveal3D stage={ARCH_STAGE.DOCK} mode="rise" rise={2}>
        <ArchModel url={ARCH_MODELS.dock} skip={skipBoats} />
      </Reveal3D>

      {/* Boats only mount after BOATS stage — prevents them rendering at scene start */}
      {boatsReady && <BoatBuoyancy />}

      <Ocean
        segments={segments}
        lite={tier === 'low'}
        sunDir={bodyDir}
        discElevation={discElev}
        deep={g.ocean.deep}
        shallow={g.ocean.shallow}
        sunColor={g.ocean.sun}
        fogColor={g.fog.color}
        fogNear={g.fog.near + push}
        fogFar={g.fog.far + push}
        shade={CLOUD_SHADES}
        shadeDir={CLOUD_SHADE_DIR}
      />
      <Landmarks />
      <BottlePulse />
      <LighthouseBeam />
      <Storm />
      <Dawn />
      <Effects />
    </>
  );
}

Object.values(ARCH_MODELS).forEach((u) => useGLTF.preload(u));
