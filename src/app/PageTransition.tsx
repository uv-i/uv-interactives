'use client';

import { type ReactNode, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useQuality } from '@/shared/providers/QualityProvider';

// Left-to-right order of the pages in the nav bar. Home is 0.
const ORDER: Record<string, number> = { lab: 1, games: 2, contact: 3 };
const rank = (path: string) => ORDER[path.split('/')[1]] ?? 0;

/** 0 = rise out of the water (to or from Home, or first load).
 *  +1 / -1 = drift in from the right / left (inner page to inner page). */
type Drift = -1 | 0 | 1;

// Inner page to inner page: the old page drifts off like a boat leaving its
// berth and the new one comes in from the side it sits on in the nav bar, with
// a slight roll. why not a 3D page-turn or rotate: the sea behind does not
// move on these switches, and a flipping panel over still water reads as a
// slideshow, not as part of the scene.
const variants = {
  enter: (d: Drift) => (d ? { opacity: 0, x: d * 90, rotate: d * 1.5 } : { opacity: 0, y: 36 }),
  // the roll rocks back once as the page settles
  rest: (d: Drift) => ({ opacity: 1, x: 0, y: 0, rotate: d ? [d * 1.5, d * -0.5, 0] : 0 }),
  exit: (d: Drift) => ({
    opacity: 0,
    ...(d ? { x: d * -90, rotate: d * -1.5 } : { y: -6 }),
    transition: { duration: d ? 0.22 : 0.15, ease: 'easeIn' as const },
  }),
};

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { enable3D } = useQuality();
  const last = useRef<{ path: string; drift: Drift }>({ path: pathname, drift: 0 });

  if (last.current.path !== pathname) {
    const from = rank(last.current.path), to = rank(pathname);
    last.current = { path: pathname, drift: from && to && from !== to ? (to > from ? 1 : -1) : 0 };
  }
  const drift = last.current.drift;

  // Skip spring physics on mobile / no-WebGL — instant route change
  if (reduce || !enable3D) return <>{children}</>;

  return (
    <AnimatePresence mode="popLayout" initial={false} custom={drift}>
      <motion.div
        key={pathname}
        custom={drift}
        variants={variants}
        initial="enter"
        animate="rest"
        exit="exit"
        transition={{ duration: drift ? 0.55 : 0.5, ease: [0.16, 1, 0.3, 1] }}
        style={{ minHeight: '100%', transformOrigin: '50% 100vh' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
