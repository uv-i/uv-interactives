'use client';

import { Suspense, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useCameraStore } from '@/scene/cameraStore';
import { ACESFilmicToneMapping } from 'three';
import { activeEnvironment } from '@/scene/environment';
import { CameraRig } from '@/scene/CameraRig';
import { DebugCamera } from '@/scene/DebugCamera';
import { PerfProbe } from '@/scene/debug/PerfProbe';
import { isDebug } from '@/scene/debug/perfStore';
import { useQuality } from '@/shared/providers/QualityProvider';

const DEBUG_CAM =
  process.env.NODE_ENV === 'development' &&
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('cam');

/**
 * How many pixels the 3D canvas may draw, per tier. The scene is fill-rate
 * bound: measured on Intel UHD (medium tier) it costs ~14 ms per million
 * pixels, so 1920x1080 at full resolution ran at 35 fps. Above the budget the
 * canvas renders smaller and the browser scales it up; page text stays sharp.
 * why not drei's PerformanceMonitor (adaptive): it needs several seconds of
 * slow frames to react and can oscillate; a fixed budget is right from frame 1.
 * ponytail: 'high' (discrete GPU) is a guess, never measured. If a discrete
 * laptop drops frames on a 4K screen, lower it or switch to the adaptive monitor.
 */
/** `?shot=3840` renders the canvas that many pixels wide, ignoring the pixel
 *  budget. For taking stills (share card, wallpaper). Very slow; never link to it. */
const SHOT_WIDTH =
  typeof window !== 'undefined' ? Number(new URLSearchParams(window.location.search).get('shot')) || 0 : 0;

const PIXEL_BUDGET = { low: 1.0e6, medium: 1.1e6, high: 3.2e6 } as const;
const MAX_DPR = { low: 1.25, medium: 1.25, high: 1.5 } as const;

/**
 * Calm mode: only open water is on screen, behind page content. Nobody can
 * see detail there, so the canvas draws about half the pixels at 30 fps.
 * why not stop rendering: the water still has to move behind the cards.
 */
const CALM_SCALE = 0.7;
const CALM_FPS = 30;
function CalmTicker() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const id = setInterval(() => invalidate(), 1000 / CALM_FPS);
    return () => clearInterval(id);
  }, [invalidate]);
  return null;
}

/** Generic WebGL canvas (the "engine"). Renders whatever environment is active. */
export default function SceneCanvas() {
  const { tier } = useQuality();
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const native = Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_DPR[tier]);
  const calm = useCameraStore((s) => s.calm);
  const dpr = SHOT_WIDTH
    ? SHOT_WIDTH / Math.max(1, view.w)
    : Math.min(native, Math.sqrt(PIXEL_BUDGET[tier] / Math.max(1, view.w * view.h))) * (calm ? CALM_SCALE : 1);
  const { Scene, camera, cameraComponent: CameraComponent } = activeEnvironment;
  const debug = isDebug();

  return (
    <Canvas
      shadows
      dpr={dpr}
      frameloop={calm ? 'demand' : 'always'}
      gl={{
        antialias: tier !== 'low',
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      // why near 1 (three's default is 0.1): depth precision scales with the near
      // plane. At 0.1 two surfaces 5 mm apart could not be told apart from the
      // hero camera (90 units out), so the boats' windows and deck hatches
      // flickered. Nothing in the scene comes within 1 unit of a camera.
      camera={{ position: camera.position, fov: camera.fov, near: 1 }}
    >
      <Suspense fallback={null}>
        <Scene />
        {DEBUG_CAM ? (
          <DebugCamera target={camera.target} />
        ) : CameraComponent ? (
          <CameraComponent />
        ) : (
          <CameraRig />
        )}
        {calm ? <CalmTicker /> : null}
        {debug ? <PerfProbe /> : null}
      </Suspense>
    </Canvas>
  );
}
