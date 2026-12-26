import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Container } from '@/shared/ui/Container';
import { TOPICS, seriesTitleOf, versionLabel, type LearnMeta, type LearnTopic } from '@/features/learn/learn';
import { SeriesChapterCards, SeriesStartButton } from '@/features/learn/SeriesProgress';

/** Series landing page: what you build, what you need first, then every chapter as a card.
 *  All copy comes from chapter 0's frontmatter — there is no separate series file. */
export function SeriesLanding({ topic, series, chapters }: {
  topic: LearnTopic; series: string; chapters: LearnMeta[];
}) {
  const first = chapters[0];
  const title = seriesTitleOf(chapters);
  const version = versionLabel(first);
  const cards = chapters.map((m) => ({
    part: m.part ?? 0, slug: m.slug, title: m.title, description: m.description,
  }));

  return (
    <section className="relative min-h-screen pt-20 pb-36 sm:pb-20">
      <div className="shell-header sticky top-20 z-40 border-b border-white/5 bg-[rgba(22,11,50,0.7)] backdrop-blur-xl backdrop-saturate-150">
        <Container className="flex min-h-12 items-center gap-2 py-1.5">
          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap text-sm text-pearl/60">
            <Link href="/lab" className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-gold transition-transform hover:-translate-x-0.5">
              <ArrowLeft size={15} />
              Dev Lab
            </Link>
            <span aria-hidden>/</span>
            <Link href={`/lab/${topic}`} className="shrink-0 hover:text-gold">{TOPICS[topic].label}</Link>
            <span aria-hidden>/</span>
            <span className="truncate text-pearl/80">{title}</span>
          </nav>
        </Container>
      </div>

      <Container className="pt-10">
        <div className="mx-auto max-w-[820px]">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gold">
            {TOPICS[topic].label} tutorial series
          </p>
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          <p className="mt-3 text-pearl/65">{first.seriesDescription ?? first.description}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-pearl/55">
            <span>{chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}</span>
            {first.level && <span className="capitalize">{first.level}</span>}
            {version && <span>{version}</span>}
            {first.packageRepo && (
              <a href={first.packageRepo} target="_blank" rel="noreferrer" className="font-semibold text-gold hover:underline">
                Get the project on GitHub →
              </a>
            )}
          </div>

          {first.hero && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={first.hero} alt="" className="mt-8 block max-h-72 w-full rounded-xl border border-white/10 object-cover" />
          )}

          <div className="mt-8">
            <SeriesStartButton
              data={{ series, topic, chapters: cards.map(({ part, slug, title: t }) => ({ part, slug, title: t })) }}
            />
          </div>

          {first.prereqs && first.prereqs.length > 0 && (
            <>
              <h2 className="mb-3 mt-12 text-xl font-bold">Before you begin</h2>
              <ul className="list-disc space-y-1.5 pl-5 text-pearl/75">
                {first.prereqs.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </>
          )}

          <h2 className="mb-4 mt-12 text-xl font-bold">Chapters</h2>
          <SeriesChapterCards series={series} topic={topic} chapters={cards} />
        </div>
      </Container>
    </section>
  );
}
