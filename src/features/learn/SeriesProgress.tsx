'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { useMounted, useProgress, useSeriesCta, type SeriesProgressData } from '@/features/learn/progress';

/** Start → Continue — Chapter X → Completed, from the reader's saved progress. */
export function SeriesStartButton({ data }: { data: SeriesProgressData }) {
  const cta = useSeriesCta(data);
  if (!cta) return null;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Link
        href={cta.href}
        className="btn btn-gold"
      >
        {cta.label}
      </Link>
      <span className="text-pearl/85">{cta.done} of {cta.total} chapters opened</span>
    </div>
  );
}

export interface ChapterCard {
  part: number;
  slug: string;
  title: string;
  description: string;
}

/** One card per chapter, ticked when the reader has opened it. */
export function SeriesChapterCards({ series, topic, chapters }: {
  series: string; topic: string; chapters: ChapterCard[];
}) {
  const mounted = useMounted();
  const doneParts = useProgress((s) => s.done[series]);
  return (
    <ol className="space-y-4">
      {chapters.map((c) => {
        const isDone = mounted && (doneParts ?? []).includes(c.part);
        return (
          <li key={c.slug}>
            <Link
              href={`/lab/${topic}/${c.slug}`}
              className="clay group flex items-start gap-4 px-5 py-5"
            >
              <span
                className={clsx(
                  'grid h-10 w-10 shrink-0 place-items-center rounded-full pt-0.5 text-lg font-extrabold tabular-nums',
                  isDone ? 'btn-gold' : 'bg-[--well]',
                )}
              >
                {isDone ? <Check size={16} strokeWidth={3} /> : c.part}
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-bold group-hover:text-gold">{c.title}</span>
                <span className="mt-0.5 block text-pearl/85">{c.description}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
