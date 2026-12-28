import { Container } from '@/shared/ui/Container';
import { TOPICS, seriesTitleOf, versionLabel, type LearnMeta, type LearnTopic } from '@/features/learn/learn';
import { ShellHeader } from '@/features/learn/ShellHeader';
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
    <section className="reading min-h-screen pb-20 pt-[--bar]">
      <ShellHeader trail={[['/lab', 'Dev Lab'], [`/lab/${topic}`, TOPICS[topic].label]]} here={title} />

      <Container className="pt-10">
        <div className="mx-auto max-w-[820px]">
          <h1 className="text-4xl sm:text-5xl">{title}</h1>
          <p className="mt-4 text-xl text-pearl/85">{first.seriesDescription ?? first.description}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-pearl/85">
            <span>{chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}</span>
            {first.level && <span className="capitalize">{first.level}</span>}
            {version && <span>{version}</span>}
            {first.packageRepo && (
              <a href={first.packageRepo} target="_blank" rel="noreferrer" className="link inline-flex min-h-9 items-center">
                Get the project on GitHub
              </a>
            )}
          </div>

          {first.hero && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={first.hero} alt="" className="mt-8 block max-h-72 w-full rounded-3xl object-cover" />
          )}

          <div className="mt-8">
            <SeriesStartButton
              data={{ series, topic, chapters: cards.map(({ part, slug, title: t }) => ({ part, slug, title: t })) }}
            />
          </div>

          {first.prereqs && first.prereqs.length > 0 && (
            <>
              <h2 className="mb-3 mt-12 text-3xl">Before you begin</h2>
              <ul className="list-disc space-y-1.5 pl-5 text-lg text-pearl/90">
                {first.prereqs.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </>
          )}

          <h2 className="mb-5 mt-12 text-3xl">Chapters</h2>
          <SeriesChapterCards series={series} topic={topic} chapters={cards} />
        </div>
      </Container>
    </section>
  );
}
