'use client';

import { useEffect, useState } from 'react';
import { clsx } from 'clsx';

export interface TocHeading {
  id: string;
  text: string;
  /** 2 for `##`, 3 for `###`. */
  depth: 2 | 3;
}

/** "On this page" — sticky two-level section list with scroll-spy (lg+ only). */
export function PageToc({ headings }: { headings: TocHeading[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id);
        }
      },
      { rootMargin: '-96px 0px -70% 0px' },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <nav aria-label="On this page" className="sticky top-40 hidden max-h-[calc(100vh-11rem)] self-start overflow-y-auto lg:block">
      <p className="mb-3 text-xl font-extrabold">On this page</p>
      <ul className="space-y-1">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={clsx(
                '-ml-px block border-l-[3px] py-0.5 leading-snug transition-colors',
                h.depth === 3 ? 'pl-6' : 'pl-3',
                active === h.id
                  ? 'border-gold font-bold text-gold'
                  : 'border-pearl/15 text-pearl/85 hover:text-gold',
              )}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
