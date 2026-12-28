'use client';

import { type ReactNode, useContext, useRef } from 'react';
import { LayoutRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { isBare } from '@/app/SiteOnly';
import { useQuality } from '@/shared/providers/QualityProvider';

// Left-to-right order of the pages in the nav bar. Home is 0.
const ORDER: Record<string, number> = { lab: 1, games: 2, contact: 3 };
const rank = (path: string) => ORDER[path.split('/')[1]] ?? 0;

/** 0 = rise out of the water (to or from Home, or first load).
 *  +1 / -1 = slide in from the right / left (inner page to inner page). */
type Drift = -1 | 0 | 1;

// Inner page to inner page: the two pages move as ONE strip, a full page
// width, at full opacity, the new one from the side it sits on in the nav bar.
// why no fade: the panels are translucent, so two half-faded pages let the sea
// show through. That was a visible dip to dark at dusk and a worse one at dawn
// (cream panels over blue water). Both pages share SLIDE so they stay edge to edge.
const SLIDE = { duration: 0.5, ease: [0.65, 0, 0.35, 1] as const };
const variants = {
  enter: (d: Drift) => (d ? { x: `${d * 100}%` } : { opacity: 0, y: 36 }),
  rest: (d: Drift) => ({
    opacity: 1, x: 0, y: 0,
    transition: d ? SLIDE : { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
  }),
  exit: (d: Drift) => (d
    // The outgoing page leaves 30 ms late. why: the incoming page starts a frame
    // or so after it (it has to mount first), which opened a strip of sea
    // between the two, up to ~45px wide at full speed. Late, the two overlap by
    // that much instead, and an overlap of two same-coloured panels does not show.
    ? { x: `${d * -100}%`, transition: { ...SLIDE, delay: 0.03 } }
    : { opacity: 0, y: -6, transition: { duration: 0.15 } }),
};

/** Keeps the outgoing page showing its OWN content while it animates out.
 *  why: Next's `children` is not the page, it is a router slot that reads the
 *  current route from context. Without this the outgoing wrapper re-rendered
 *  as the new page: it flashed in place, then slid out as a second copy came in.
 *  ponytail: imports a Next internal (no public API for this). If a Next
 *  upgrade moves the file, the build fails here, loudly; fix the path. */
function FrozenRoute({ children }: { children: ReactNode }) {
  const live = useContext(LayoutRouterContext);
  const frozen = useRef(live).current;
  return <LayoutRouterContext.Provider value={frozen}>{children}</LayoutRouterContext.Provider>;
}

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
  if (reduce || !enable3D || isBare(pathname)) return <>{children}</>;

  return (
    <AnimatePresence mode="popLayout" initial={false} custom={drift}>
      <motion.div
        key={pathname}
        custom={drift}
        variants={variants}
        initial="enter"
        animate="rest"
        exit="exit"
        style={{ minHeight: '100%' }}
      >
        <FrozenRoute>{children}</FrozenRoute>
      </motion.div>
    </AnimatePresence>
  );
}
