import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import rehypePrettyCode from 'rehype-pretty-code';
import { Container } from '@/shared/ui/Container';
import { JsonLd } from '@/shared/seo/JsonLd';
import { pageMetadata } from '@/lib/seo/metadata';
import { studioConfig } from '@/content/data/config';
import {
  TOPICS, getAllPosts, getPost, getSeriesChapters, getSeriesList, getSeriesNav, getTopicTree,
  isTopic, seriesTitleOf, versionLabel, type LearnTopic,
} from '@/features/learn/learn';
import { ShellHeader } from '@/features/learn/ShellHeader';
import { ShellSidebar } from '@/features/learn/ShellSidebar';
import { PageToc, type TocHeading } from '@/features/learn/PageToc';
import { SeriesLanding } from '@/features/learn/SeriesLanding';
import { DiagramLint } from '@/features/learn/DiagramLint';
import { TeacherToggle } from '@/features/learn/teacher';
import { learnMdxComponents } from '@/features/learn/mdx-components';

/* This route serves two kinds of page: a chapter (/lab/unity/coin-rush-00-setup) and a
   series landing page (/lab/unity/coin-rush). A chapter slug wins if the two ever collide.
   why one route: a sibling /lab/[topic]/series/[id] route would put a word in the URL
   that means nothing to the reader. */
export function generateStaticParams() {
  const posts = getAllPosts().map((m) => ({ topic: m.topic as string, slug: m.slug }));
  const taken = new Set(posts.map((p) => `${p.topic}/${p.slug}`));
  const series = getSeriesList()
    .map((s) => ({ topic: s.topic as string, slug: s.series }))
    .filter((p) => !taken.has(`${p.topic}/${p.slug}`));
  return [...posts, ...series];
}

export const dynamicParams = false;

type Params = Promise<{ topic: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { topic, slug } = await params;
  if (!isTopic(topic)) return {};
  const post = getPost(topic, slug);
  if (post) return pageMetadata(post.meta.title, post.meta.description, `/lab/${topic}/${slug}`);
  const chapters = getSeriesChapters(topic, slug);
  if (chapters.length === 0) return {};
  return pageMetadata(
    `${seriesTitleOf(chapters)} — tutorial series`,
    chapters[0].seriesDescription ?? chapters[0].description,
    `/lab/${topic}/${slug}`,
  );
}

const mdxOptions = {
  mdxOptions: {
    remarkPlugins: [remarkGfm] as never[],
    rehypePlugins: [
      rehypeSlug,
      [rehypePrettyCode, { theme: 'github-dark-dimmed', keepBackground: false }],
    ] as never[],
  },
};

/** Mirror rehype-slug (github-slugger) for TOC anchors: lower-case, drop punctuation
 *  but keep `_` and `-`, then turn EACH space into a hyphen ("A — B" → "a--b"). */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')   // no trim: an emoji at the start leaves its space, and so a leading hyphen
    .replace(/ /g, '-');
}

/** `##` and `###` headings, in order. Fenced code is removed first, so a `### comment`
 *  inside a code block is not mistaken for a heading. Repeated headings get the same
 *  -1, -2 suffixes rehype-slug gives them. */
function extractHeadings(mdx: string): TocHeading[] {
  const out: TocHeading[] = [];
  const seen = new Map<string, number>();
  const prose = mdx.replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1[^\n]*$/gm, '');
  for (const m of prose.matchAll(/^(#{2,3}) (.+)$/gm)) {
    const text = m[2].replace(/`|\*\*/g, '').trim();
    const base = slugify(text);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.push({ id: n === 0 ? base : `${base}-${n}`, text, depth: m[1].length === 2 ? 2 : 3 });
  }
  return out;
}

export default async function LabArticlePage({ params }: { params: Params }) {
  const { topic, slug } = await params;
  if (!isTopic(topic)) notFound();
  const post = getPost(topic as LearnTopic, slug);
  if (!post) {
    const chapters = getSeriesChapters(topic as LearnTopic, slug);
    if (chapters.length === 0) notFound();
    return <SeriesLanding topic={topic as LearnTopic} series={slug} chapters={chapters} />;
  }
  const { meta, content } = post;
  const { prev, next } = getSeriesNav(meta);
  const seriesPosts = meta.series ? getSeriesChapters(topic as LearnTopic, meta.series) : [];
  const seriesTitle = seriesTitleOf(seriesPosts);
  // Version is set per chapter but usually only on some; fall back to the series' first chapter.
  const version = versionLabel(meta) ?? (seriesPosts[0] ? versionLabel(seriesPosts[0]) : undefined);
  const headings = extractHeadings(content);

  return (
    <section className="reading min-h-screen pb-20 pt-[--bar]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          headline: meta.title,
          description: meta.description,
          dateModified: meta.updated,
          author: { '@type': 'Person', name: studioConfig.founderName },
          url: `${studioConfig.siteUrl}/lab/${topic}/${slug}`,
        }}
      />
      <ShellHeader
        trail={[['/lab', 'Dev Lab'], [`/lab/${topic}`, TOPICS[topic].label], ...(meta.series ? [[`/lab/${topic}/${meta.series}`, seriesTitle] as [string, string]] : [])]}
        here={meta.title}
      >
        <TeacherToggle />
      </ShellHeader>

      <Container className="pt-8">

        <div className="grid gap-10 xl:grid-cols-[220px_minmax(0,1fr)_180px] lg:grid-cols-[minmax(0,1fr)_180px]">
          {meta.series && typeof meta.part === 'number' ? (
            <ShellSidebar
              topic={topic}
              topicLabel={TOPICS[topic].label}
              version={version}
              tree={getTopicTree(topic as LearnTopic)}
              series={meta.series}
              part={meta.part}
            />
          ) : (
            <div className="hidden xl:block" />
          )}

          <div className="min-w-0 max-w-[820px]">
            <header className="mb-10">
              {meta.series && (
                <p className="mb-3 font-bold text-gold">
                  <Link href={`/lab/${topic}/${meta.series}`} className="hover:underline">{seriesTitle}</Link>
                  {typeof meta.part === 'number' && `, chapter ${meta.part}`}
                </p>
              )}
              <h1 className="text-4xl sm:text-5xl">{meta.title}</h1>
              <p className="mt-4 text-xl text-pearl/85">{meta.description}</p>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-pearl/85">
                {meta.level && <span className="capitalize">{meta.level}</span>}
                {version && <span>{version}</span>}
                <span>Updated {meta.updated}</span>
                {meta.packageRepo && (
                  <a
                    href={meta.packageRepo}
                    target="_blank"
                    rel="noreferrer"
                    className="link inline-flex min-h-9 items-center"
                  >
                    Get the package on GitHub
                  </a>
                )}
              </div>
            </header>

            {meta.hero && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={meta.hero} alt="" className="mb-10 block max-h-64 w-full rounded-3xl object-cover" />
            )}

            <article className="prose learn-prose max-w-none">
              <MDXRemote source={content} options={mdxOptions} components={learnMdxComponents} />
            </article>
            {process.env.NODE_ENV === 'development' && <DiagramLint />}

            {meta.series && (
              <nav aria-label="Series navigation" className="mt-14 grid gap-4 sm:grid-cols-2">
                {prev ? <Link href={`/lab/${prev.topic}/${prev.slug}`} className="clay block px-6 pb-4 pt-5 hover:text-gold"><span className="block text-pearl/85">Back to chapter {prev.part}</span><b className="font-bold">{prev.title}</b></Link> : <span />}
                {next
                  ? <Link href={`/lab/${next.topic}/${next.slug}`} className="clay btn-gold block px-6 pb-4 pt-5 text-right"><span className="block">Next, chapter {next.part}</span><b className="font-bold">{next.title}</b></Link>
                  : <Link href="/lab" className="clay btn-gold block px-6 pb-4 pt-5 text-right"><span className="block">Series complete</span><b className="font-bold">Pick your next package</b></Link>}
              </nav>
            )}
          </div>

          <PageToc headings={headings} />
        </div>
      </Container>
    </section>
  );
}
