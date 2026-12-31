import type { Metadata } from 'next';
import { studioConfig } from '@/content/data/config';

const { studio, siteUrl } = studioConfig;

/** The share card (src/app/opengraph-image.jpg), for pages that set their own openGraph. */
export const SHARE_IMAGE = { url: '/opengraph-image.jpg', width: 1200, height: 630, alt: `${studio} — a cut-open game studio where a developer writes code, and a block of ocean with a gold submarine comes out of the big monitor` };

/** Site-wide metadata defaults (App Router merges per-route overrides). */
export const baseMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${studio} — Playable worlds, built with code and craft`,
    template: `%s · ${studio}`,
  },
  description:
    'Playable worlds from a one-person game studio. Dive for six lights and watch each one turn grey boxes into a game, then learn to build your own with free Unity and C# tutorials.',
  applicationName: studio,
  keywords: [
    'game development',
    'Unity tutorials',
    'C# game dev',
    'Unreal Engine',
    'UEFN',
    'Fortnite Verse',
    'free game dev learning',
    'UV Interactives',
  ],
  authors: [{ name: studioConfig.founderName }],
  openGraph: {
    type: 'website',
    siteName: studio,
    title: `${studio} — Playable worlds, built with code and craft`,
    description: 'A small playable world from a one-person game studio: dive for six lights, and watch each one turn grey boxes into a game.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${studio} — Playable worlds, built with code and craft`,
    description: 'A small playable world from a one-person game studio: dive for six lights, and watch each one turn grey boxes into a game.',
  },
  robots: { index: true, follow: true },
};

/** Convenience for per-page metadata. */
export function pageMetadata(title: string, description: string, path = '/'): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // images repeated here on purpose: a page's own openGraph REPLACES the
    // site-wide one, and inner pages were going out with no preview image.
    openGraph: { title, description, url: `${siteUrl}${path}`, siteName: studio, type: 'website', images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE.url] },
  };
}
