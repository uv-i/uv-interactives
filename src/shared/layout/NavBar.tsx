'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { isReading } from '@/app/SiteOnly';
import { Container } from '@/shared/ui/Container';

const NAV = [['/games', 'Games'], ['/lab', 'Dev Lab'], ['/contact', 'Contact']];

/** Same brand and clay pills, in the same order, as the menu inside the dive. */
export function NavBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open]);
  const here = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 h-[--bar] bg-[--page] ${isReading(pathname) ? 'reading' : ''}`}>
      <a href="#main" className="pill btn-gold absolute left-4 top-4 z-10 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <Container className="flex h-full items-center gap-3">
        <Link href="/" className="mr-auto flex items-center gap-3 text-xl font-extrabold md:mr-6" aria-label="UV Interactives, home">
          <Image src="/uv-mark.png" alt="" width={30} height={47} priority className="h-10 w-auto md:h-[47px]" />
          <span className="pt-1">UV Interactives</span>
        </Link>
        <nav aria-label="Main" className="hidden gap-3 md:flex">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} aria-current={here(href) ? 'page' : undefined} className={`pill ${here(href) ? 'btn-gold' : ''}`}>{label}</Link>
          ))}
        </nav>
        <button ref={btn} type="button" className="pill w-12 px-0 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </Container>
      {open ? (
        <nav aria-label="Mobile menu" className="clay absolute right-5 top-[calc(var(--bar)-4px)] grid p-2 md:hidden">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} aria-current={here(href) ? 'page' : undefined} className={`px-7 pb-2 pt-3 text-lg font-bold ${here(href) ? 'text-gold' : ''}`}>{label}</Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
