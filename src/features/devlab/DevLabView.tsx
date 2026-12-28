import type { TeachingPackage, StudioConfig } from '@/content/models';
import { Github } from 'lucide-react';
import { Container } from '@/shared/ui/Container';
import { NextUp } from '@/shared/ui/NextUp';
import { PageHead } from '@/shared/ui/PageHead';
import { Sea } from '@/shared/ui/Sea';
import { JsonLd } from '@/shared/seo/JsonLd';
import { courseLd } from '@/lib/seo/jsonld';
import { IdeaForge } from '@/features/devlab/IdeaForge';
import { PackageCard } from '@/features/devlab/PackageCard';
import type { SeriesProgressData } from '@/features/learn/progress';

export function DevLabView({ teaching, config, tutorials }: {
  teaching: TeachingPackage[];
  config: StudioConfig;
  /** Keyed by GitHub address: a package and its tutorial are matched on it. */
  tutorials: Record<string, SeriesProgressData>;
}) {
  const ready = teaching.filter((p) => p.status === 'active'), soon = teaching.filter((p) => p.status !== 'active');
  return (
    <>
      <PageHead title="Learn game dev, for free" art={{ src: '/art/half.webp', width: 988, height: 1100 }}>
        <p>Every lesson takes a real, playable Unity project apart. Install it, play it, then rebuild it one idea at a time.</p>
        <a href={config.socials.github} target="_blank" rel="noreferrer" className="btn mt-7"><Github />All packages on GitHub</a>
      </PageHead>

      {teaching.map((pkg) => <JsonLd key={pkg.id} data={courseLd(pkg, config)} />)}

      <Sea><Container className="pb-40">
        <h2 className="text-4xl">Start at the top</h2>
        <p className="mb-8 mt-3 max-w-[38em] text-lg text-pearl/90">Each package builds on the one before it. If you already know C#, skip ahead to Ember Hollow.</p>
        <ol className="grid gap-7 lg:grid-cols-2">
          {ready.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} tutorial={tutorials[pkg.githubUrl]} />)}
        </ol>

        <section className="clay clay-grey mt-7 p-7 sm:p-9">
          <h2 className="text-3xl">Still grey boxes</h2>
          <ul className="mt-5 grid gap-x-10 gap-y-5 md:grid-cols-3">
            {soon.map((p) => <li key={p.id}><b className="text-lg font-bold">{p.title}</b><p className="mt-1">{p.category}, {p.level.toLowerCase()}</p></li>)}
          </ul>
        </section>

        <section className="mt-20 max-w-[44em]">
          <h2 className="text-4xl">Taught in classrooms first</h2>
          <p className="mt-3 text-lg text-pearl/90">Bhuvanesh started teaching in 2012, with five years of Maya, VFX and Unity classes at MAAC, IMAGE, AIM Multimedia and Arena Animation. These lessons are free for anyone, anywhere.</p>
        </section>

        <section className="mb-20 mt-14 max-w-[44em]">
          <h2 className="text-4xl">All of it is open source</h2>
          <p className="mt-3 text-lg text-pearl/90">No paywall and no sign-up. Use the packages in class, copy the code into your own game, or <a className="link" href={config.socials.github} target="_blank" rel="noreferrer">send a fix on GitHub</a>.</p>
        </section>

        <IdeaForge />
        <NextUp here="/lab" />
      </Container></Sea>
    </>
  );
}
