'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useCameraStore } from '@/scene/cameraStore';
import { usePathname } from 'next/navigation';
import { useQuality } from '@/shared/providers/QualityProvider';
import { useIslandStore } from '@/scene/islandStore';
import { MobileBackdrop } from '@/scene/MobileBackdrop';
import { useTheme } from '@/scene/theme/themeStore';

const SceneCanvas = dynamic(() => import('@/scene/SceneCanvas'), { ssr: false });

export function SceneBackdrop({ className }: { className?: string }) {
  const { enable3D, tier } = useQuality();
  const isDusk = useTheme((s) => s.resolved === 'dusk');
  const isIsland = useIslandStore((s) => s.isIsland);
  const pathname = usePathname();
  // Dawn: on a cut from a landmark shot to a page the drone passes through a
  // cloud: a brief white-out over the canvas. Mounted for one second per cut,
  // so a later theme switch cannot replay it.
  const cutId = useCameraStore((s) => s.cutId);
  // While the landmark shot plays, the page and placards step aside (globals.css).
  const inShot = useCameraStore((s) => s.zoomPhase === 'in');
  // They come back when the new page arrives, not when the shot ends.
  // why: the route switch lands a few frames after the cut, and the old page
  // flashed back over the lightning in between.
  useEffect(() => {
    const el = document.documentElement;
    if (inShot) { el.setAttribute('data-shot', ''); return; }
    const id = setTimeout(() => el.removeAttribute('data-shot'), 2500); // failsafe: navigation never landed
    return () => clearTimeout(id);
  }, [inShot]);
  useEffect(() => { document.documentElement.removeAttribute('data-shot'); }, [pathname]);
  const [pass, setPass] = useState(0);
  useEffect(() => {
    if (!cutId) return;
    setPass(cutId);
    const id = setTimeout(() => setPass(0), 1000);
    return () => clearTimeout(id);
  }, [cutId]);

  // Tutorial reading pages (/lab/<topic>...) are flat + fast: no WebGL, no mobile
  // fallback. /lab itself keeps the 3D backdrop (lighthouse camera). Body carries
  // the themed background, so unmounting leaves a clean backdrop.
  if (pathname.startsWith('/lab/')) return null;

  if (!enable3D) return <MobileBackdrop />;

  const cls = isIsland
    ? 'pointer-events-auto fixed inset-0 z-10 overflow-hidden'
    : (className ?? 'pointer-events-none fixed inset-0 -z-10 overflow-hidden');

  return (
    <div className={cls} aria-hidden>
      <SceneCanvas />
      {/* low tier (phones) has no 3D rain or window drops — CSS rain stands in */}
      {tier === 'low' && isDusk ? <div className="storm-rain pointer-events-none" /> : null}
      {pass && !isDusk ? <div key={pass} className="cloud-pass" /> : null}
    </div>
  );
}
