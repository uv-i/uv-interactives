'use client';

import dynamic from 'next/dynamic';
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
    </div>
  );
}
