import type { Metadata } from 'next';
import { studioConfig } from '@/content/data/config';

const { studio, siteUrl } = studioConfig;

/** The share card (src/app/opengraph-image.jpg), for pages that set their own openGraph. */
export const SHARE_IMAGE = { url: '/opengraph-image.jpg', width: 1200, height: 630, alt: `${studio} — a gold lion submarine in a cut-out block of ocean, a dark lighthouse above it and a whale leaping, with the headline "Dive into an unfinished game"` };

/** Site-wide metadata defaults (App Router merges per-route overrides). */
export const baseMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${studio} — Dive into an unfinished game`,
    template: `%s · ${studio}`,
  },
  description:
    'Steer a submarine through a game that starts as grey boxes and add physics, art, light, sound and juice on the way down. Plus free Unity and C# tutorials from a one-person game studio.',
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
    title: `${studio} — Dive into an unfinished game`,
    description: 'Every depth adds a layer. Play it in your browser.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${studio} — Dive into an unfinished game`,
    description: 'Every depth adds a layer. Play it in your browser.',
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
