'use client';

import Link from 'next/link';
import type { TeachingPackage } from '@/content/models';
import { useSeriesCta, type SeriesProgressData } from '@/features/learn/progress';

export function PackageCard({ pkg, tutorial }: { pkg: TeachingPackage; tutorial?: SeriesProgressData }) {
  const cta = useSeriesCta(tutorial);
  return (
    <li className="clay flex flex-col p-7 sm:p-9">
      <h3 className="text-3xl">{pkg.title}</h3>
      <p className="mt-2 font-bold text-gold">{pkg.level}{cta ? `, ${cta.total} chapters` : ''}</p>
      <p className="mb-6 mt-3 text-lg text-pearl/90">{pkg.summary}</p>
      {cta && cta.done > 0 ? (
        <div className="mb-5 h-3 overflow-hidden rounded-full bg-[--well]" role="img" aria-label={`${cta.done} of ${cta.total} chapters opened`}>
          <div className="h-full rounded-full bg-[#ffa21f]" style={{ width: `${(cta.done / cta.total) * 100}%` }} />
        </div>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3">
        {cta ? <Link href={cta.href} className="btn btn-gold">{cta.label}</Link> : null}
        {cta && tutorial ? <Link href={`/lab/${tutorial.topic}/${tutorial.series}`} className="link py-2">All chapters</Link> : null}
        <a href={pkg.githubUrl} target="_blank" rel="noreferrer" className="link py-2">GitHub</a>
      </div>
    </li>
  );
}
