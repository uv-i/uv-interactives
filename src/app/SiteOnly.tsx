'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** The dive is the home page: full screen, with its own menu and none of the site's shell. */
export const isBare = (path: string) => path === '/';

export function SiteOnly({ children }: { children: ReactNode }) {
  return isBare(usePathname()) ? null : <>{children}</>;
}

/** Pages under /lab/... are for reading and follow the light / dark setting. */
export const isReading = (path: string) => path.startsWith('/lab/');
