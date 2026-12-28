'use client';

import { Fragment, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { Container } from '@/shared/ui/Container';

const KEY = 'uvi-reading', html = () => document.documentElement;

/** Light or dark for tutorials. Follows the device until the reader picks one.
 *  why no React state: layout.tsx sets html[data-reading] before the first paint,
 *  and CSS shows the right icon from it, so there is nothing to keep in step. */
function ReadingToggle() {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)');
    const follow = () => { try { if (localStorage.getItem(KEY)) return; } catch { /* storage blocked: keep following */ } html().dataset.reading = mq.matches ? 'light' : 'dark'; };
    mq.addEventListener('change', follow);
    return () => mq.removeEventListener('change', follow);
  }, []);
  const flip = () => {
    const next = html().dataset.reading === 'light' ? 'dark' : 'light';
    html().dataset.reading = next;
    try { localStorage.setItem(KEY, next); } catch { /* lasts for this visit only */ }
  };
  return (
    <button type="button" onClick={flip} aria-label="Switch between light and dark" className="pill reading-toggle w-11 shrink-0 px-0"><Sun /><Moon /></button>
  );
}

/** Where you are, plus the reading tools. Sticks under the menu bar. */
export function ShellHeader({ trail, here, children }: { trail: [href: string, label: string][]; here: string; children?: ReactNode }) {
  return (
    <div className="sticky top-[--bar] z-40 bg-[--page] [@media(max-height:520px)]:static">
      <Container className="flex min-h-14 items-center justify-between gap-3 border-b-2 border-pearl/10 py-1.5">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap">
          {trail.map(([href, label], i) => (
            // On a phone only the first step fits next to the page's own name.
            <Fragment key={href}><Link href={href} className={`shrink-0 py-2 font-bold hover:text-gold ${i ? 'hidden sm:inline' : 'text-gold'}`}>{label}</Link><span aria-hidden className={i ? 'hidden sm:inline' : ''}>/</span></Fragment>
          ))}
          <span aria-current="page" className="truncate text-pearl/85">{here}</span>
        </nav>
        {children}
        <ReadingToggle />
      </Container>
    </div>
  );
}
