'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** The dive (home) and the arcade: full screen, with their own controls and none of the site's shell. */
export const isBare = (path: string) => path === '/' || path === '/arcade';

export function SiteOnly({ children }: { children: ReactNode }) {
  return isBare(usePathname()) ? null : <>{children}</>;
}

/** Pages under /lab/... are for reading and follow the light / dark setting. */
export const isReading = (path: string) => path.startsWith('/lab/');
