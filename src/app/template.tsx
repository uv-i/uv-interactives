'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { isBare } from '@/app/SiteOnly';

/**
 * App Router re-mounts this on every navigation, giving us a clean
 * per-route enter transition. Static for reduced-motion users.
 */
export default function Template({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const bare = isBare(usePathname());   // the dive's headline must paint at once, not fade in
  if (reduce || bare) return <>{children}</>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
