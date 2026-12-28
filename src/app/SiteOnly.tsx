'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Routes that bring their own full-screen page and none of the site's shell. */
export const isBare = (path: string) => path === '/dive';

// ponytail: a pathname check, so the shell's code is still downloaded on /dive.
// Upgrade path: two root layouts, once /dive replaces Home and the old world is deleted.
export function SiteOnly({ children }: { children: ReactNode }) {
  return isBare(usePathname()) ? null : <>{children}</>;
}
