import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/shared/ui/Container';
import { pageMetadata } from '@/lib/seo/metadata';
import { ShellHeader } from '@/features/learn/ShellHeader';
import { TOPICS, getPostsByTopic, isTopic, type LearnMeta, type LearnTopic } from '@/features/learn/learn';

export function generateStaticParams() {
  return (Object.keys(TOPICS) as LearnTopic[])
    .filter((t) => getPostsByTopic(t).length > 0)
    .map((topic) => ({ topic }));
}

export const dynamicParams = false;

export async function generateMetadata(
  { params }: { params: Promise<{ topic: string }> },
): Promise<Metadata> {
  const { topic } = await params;
  if (!isTopic(topic)) return {};
  const t = TOPICS[topic];
  return pageMetadata(`${t.label} Tutorials`, t.blurb, `/lab/${topic}`);
}

function PostRow({ m }: { m: LearnMeta }) {
  return (
    <li>
      <Link href={`/lab/${m.topic}/${m.slug}`} className="grid grid-cols-[1.3rem_minmax(0,1fr)] sm:grid-cols-[2.2rem_minmax(0,1fr)] [overflow-wrap:anywhere] items-baseline gap-x-2 rounded-2xl py-2.5 hover:text-gold">
        <span className="text-right text-lg font-extrabold tabular-nums text-gold">{m.part ?? ''}</span>
        <span className="pl-2"><b className="text-lg font-bold">{m.title}</b><span className="block text-pearl/85">{m.description}</span></span>
      </Link>
    </li>
  );
}

export default async function LabTopicPage(
  { params }: { params: Promise<{ topic: string }> },
) {
  const { topic } = await params;
  if (!isTopic(topic)) notFound();
  const posts = getPostsByTopic(topic);
  if (posts.length === 0) notFound();

  const series = new Map<string, LearnMeta[]>();
  const standalone: LearnMeta[] = [];
  for (const m of posts) {
    if (m.series) (series.get(m.series) ?? series.set(m.series, []).get(m.series)!).push(m);
    else standalone.push(m);
  }

  const label = TOPICS[topic].label;
  return (
    <section className="reading min-h-screen pb-20 pt-[--bar]">
      <ShellHeader trail={[['/lab', 'Dev Lab']]} here={label} />
      <Container className="pt-10">
        <h1 className="text-4xl sm:text-5xl">{label} tutorials</h1>
        <p className="mt-4 max-w-[38em] text-xl text-pearl/85">{TOPICS[topic].blurb}</p>
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] items-start gap-7 lg:grid-cols-2">
          {[...series.entries()].map(([name, chapters]) => (
            <section key={name} className="clay p-6 sm:p-8">
              <h2 className="mb-4 text-3xl"><Link href={`/lab/${topic}/${name}`} className="hover:text-gold">{chapters.find((m) => m.seriesTitle)?.seriesTitle ?? name.replace(/-/g, ' ')}</Link></h2>
              <ol>{chapters.slice().sort((a, b) => (a.part ?? 0) - (b.part ?? 0)).map((m) => <PostRow key={m.slug} m={m} />)}</ol>
            </section>
          ))}
          {standalone.length > 0 ? <section className="clay p-6 sm:p-8"><h2 className="mb-4 text-3xl">On their own</h2><ul>{standalone.map((m) => <PostRow key={m.slug} m={m} />)}</ul></section> : null}
        </div>
      </Container>
    </section>
  );
}
