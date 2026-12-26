'use client';

import { Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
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
const PIXEL_BUDGET = { low: 1.0e6, medium: 1.1e6, high: 3.2e6 } as const;
const MAX_DPR = { low: 1.25, medium: 1.25, high: 1.5 } as const;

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
  const dpr = Math.min(native, Math.sqrt(PIXEL_BUDGET[tier] / Math.max(1, view.w * view.h)));
  const { Scene, camera, cameraComponent: CameraComponent } = activeEnvironment;
  const debug = isDebug();

  return (
    <Canvas
      shadows
      dpr={dpr}
      gl={{
        antialias: tier !== 'low',
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      camera={{ position: camera.position, fov: camera.fov }}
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
        {debug ? <PerfProbe /> : null}
      </Suspense>
    </Canvas>
  );
}
