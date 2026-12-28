'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, ListFilter } from 'lucide-react';
import { clsx } from 'clsx';
import { useMounted, useProgress, type ChapterRef } from '@/features/learn/progress';

export interface SidebarSeries {
  series: string;
  title: string;
  chapters: ChapterRef[];
}

/** Topic-wide chapter tree: every series in the topic, collapsible, filterable.
 *  Sticky sidebar at xl+, a native <details> drawer + progress bar below xl.
 *  Marks the current chapter completed on mount (visited = done). */
export function ShellSidebar({ topic, topicLabel, version, tree, series, part }: {
  topic: string;
  topicLabel: string;
  version?: string;
  tree: SidebarSeries[];
  series: string;
  part: number;
}) {
  const mounted = useMounted();
  const markDone = useProgress((s) => s.markDone);
  const done = useProgress((s) => s.done);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<string[]>([series]);

  useEffect(() => {
    markDone(series, part);
  }, [series, part, markDone]);

  const isDone = (s: string, p: number) => mounted && (done[s] ?? []).includes(p);

  const current = tree.find((s) => s.series === series);
  const total = current?.chapters.length ?? 0;
  const doneCount = current ? current.chapters.filter((c) => isDone(series, c.part)).length : 0;

  const q = filter.trim().toLowerCase();
  const shown = tree
    .map((s) => ({
      ...s,
      // A match on the series title keeps all its chapters; otherwise keep matching chapters.
      chapters: !q || s.title.toLowerCase().includes(q)
        ? s.chapters
        : s.chapters.filter((c) => (c.title ?? c.slug).toLowerCase().includes(q)),
    }))
    .filter((s) => s.chapters.length > 0);

  const toggle = (id: string) =>
    setOpen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  // why a render function and not a component: both layouts share this component's
  // state (filter, open), and a nested component would remount the input on each key press.
  const renderTree = (idPrefix: string) => (
    <>
      <label className="relative mb-3 block">
        <span className="sr-only">Filter chapters by title</span>
        <ListFilter size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pearl/80" />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by title"
          className="field py-2 pl-8 pr-3"
        />
      </label>

      {shown.length === 0 && <p className="px-2 text-pearl/85">No chapter matches.</p>}

      <ul className="space-y-1">
        {shown.map((s) => {
          const expanded = q !== '' || open.includes(s.series);
          const panelId = `${idPrefix}-${s.series}`;
          const sDone = s.chapters.filter((c) => isDone(s.series, c.part)).length;
          return (
            <li key={s.series}>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => toggle(s.series)}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  aria-label={`${expanded ? 'Collapse' : 'Expand'} ${s.title}`}
                  className="grid h-9 w-6 shrink-0 place-items-center text-pearl/80 hover:text-pearl"
                >
                  <ChevronRight size={13} className={clsx('transition-transform', expanded && 'rotate-90')} />
                </button>
                <Link
                  href={`/lab/${topic}/${s.series}`}
                  className={clsx(
                    'min-w-0 flex-1 py-1 font-bold leading-snug hover:text-gold',
                    s.series === series ? 'text-pearl' : 'text-pearl/85',
                  )}
                >
                  {s.title}
                </Link>
                <span className="shrink-0 pl-2 text-sm tabular-nums text-pearl/80">
                  {sDone}/{s.chapters.length}
                </span>
              </div>

              {expanded && (
                <ol id={panelId} className="mb-2 ml-2 space-y-0.5 border-l-2 border-pearl/15 pl-2">
                  {s.chapters.map((c) => {
                    const isCurrent = s.series === series && c.part === part;
                    return (
                      <li key={c.slug}>
                        <Link
                          href={`/lab/${topic}/${c.slug}`}
                          aria-current={isCurrent ? 'page' : undefined}
                          className={clsx(
                            'flex items-start gap-2 rounded-xl px-2 pb-1 pt-1.5 leading-snug transition-colors',
                            isCurrent ? 'bg-[--clay] font-bold text-gold' : 'text-pearl/85 hover:text-gold',
                          )}
                        >
                          <span
                            className={clsx(
                              'mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                              isDone(s.series, c.part) ? 'border-gold bg-gold/20 text-gold' : 'border-pearl/50 text-transparent',
                            )}
                          >
                            <Check size={10} strokeWidth={3} />
                          </span>
                          <span>{c.part}. {c.title ?? c.slug}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );

  return (
    <>
      {/* Sidebar — wide screens */}
      <nav aria-label="Chapters" className="sticky top-40 hidden max-h-[calc(100vh-11rem)] self-start overflow-y-auto p-1 pr-2 xl:block">
        <Link href={`/lab/${topic}`} className="mb-0.5 block text-xl font-extrabold text-gold hover:underline">
          {topicLabel}
        </Link>
        <p className="mb-3 text-pearl/85">
          {version ? `${version} · ` : ''}{doneCount} of {total} opened
        </p>
        {renderTree('side')}
      </nav>

      {/* Progress bar + chapter drawer — smaller screens.
          lg:col-span-2 keeps this row above the article instead of taking its grid column. */}
      <div className="lg:col-span-2 xl:hidden">
        <div className="flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-[--well]">
            <div
              className="h-full rounded-full bg-[#ffa21f] transition-all"
              style={{ width: `${(doneCount / Math.max(total, 1)) * 100}%` }}
            />
          </div>
          <span className="shrink-0 text-pearl/85">{doneCount} of {total}</span>
        </div>
        <details className="clay mt-3">
          <summary className="cursor-pointer px-5 pb-2 pt-3 font-bold">
            All chapters{version ? ` · ${version}` : ''}
          </summary>
          <div className="px-4 pb-4 pt-1">{renderTree('drawer')}</div>
        </details>
      </div>
    </>
  );
}
