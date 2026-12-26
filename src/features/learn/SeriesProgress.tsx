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
        className="inline-flex items-center rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-[#160b32] transition-transform hover:-translate-y-0.5"
      >
        {cta.label} →
      </Link>
      <span className="text-xs text-pearl/55">{cta.done}/{cta.total} chapters completed</span>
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
    <ol className="space-y-3">
      {chapters.map((c) => {
        const isDone = mounted && (doneParts ?? []).includes(c.part);
        return (
          <li key={c.slug}>
            <Link
              href={`/lab/${topic}/${c.slug}`}
              className="group flex items-start gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4 transition-colors hover:border-gold/50 hover:bg-violet/10"
            >
              <span
                className={clsx(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-lg border text-sm font-bold tabular-nums',
                  isDone ? 'border-gold bg-gold/20 text-gold' : 'border-white/20 text-pearl/70',
                )}
              >
                {isDone ? <Check size={16} strokeWidth={3} /> : c.part}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-pearl group-hover:text-gold">{c.title}</span>
                <span className="mt-0.5 block text-sm text-pearl/60">{c.description}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
