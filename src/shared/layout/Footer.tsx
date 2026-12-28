'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isReading } from '@/app/SiteOnly';
import { SoundSwitch } from '@/shared/ui/ClickSound';
import { Container } from '@/shared/ui/Container';
import { studioConfig } from '@/content/data/config';

/** Pages that end on the sea floor (shared/ui/Sea.tsx): the footer carries on in the same sand. */
const DEEP = ['/games', '/lab', '/contact', '/path'];

export function Footer() {
  const path = usePathname();
  const { studio, motto, contactEmail, socials } = studioConfig;
  return (
    <footer className={isReading(path) ? 'reading' : DEEP.includes(path) ? 'sea-foot' : ''}>
      {/* right padding: Leo's button floats in that corner. The year is typed in, not calculated: pages are built
          ahead of time, so a calculated one freezes at build and can disagree with the visitor's clock. */}
      <Container className="flex flex-col gap-4 pb-9 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-pearl/85"><b className="font-bold text-pearl">{studio}</b>, 2027. {motto}</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 pr-20">
          {[['Email', `mailto:${contactEmail}`], ['GitHub', socials.github], ['LinkedIn', socials.linkedin]].map(([label, href]) => (
            <a key={label} className="link inline-flex min-h-11 items-center" href={href} {...(label === 'Email' ? {} : { target: '_blank', rel: 'noreferrer' })}>{label}</a>
          ))}
          <Link className="link inline-flex min-h-11 items-center" href="/path">The path here</Link>
          <Link className="link inline-flex min-h-11 items-center" href="/">Dive again</Link>
          <SoundSwitch />
        </nav>
      </Container>
    </footer>
  );
}
