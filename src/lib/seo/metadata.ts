import type { Metadata } from 'next';
import { studioConfig } from '@/content/data/config';

const { studio, tagline, siteUrl } = studioConfig;

/** The share card (src/app/opengraph-image.jpg), for pages that set their own openGraph. */
export const SHARE_IMAGE = { url: '/opengraph-image.jpg', width: 1200, height: 630, alt: `${studio} — storm-night archipelago` };

/** Site-wide metadata defaults (App Router merges per-route overrides). */
export const baseMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${studio} — Game Studio & Free Learning`,
    template: `%s · ${studio}`,
  },
  description:
    'UV Interactives builds games and shares free Unity & C# learning packages. Unreal, UEFN and Fortnite tracks coming soon. A rising tide lifts all boats.',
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
    title: `${studio} — Game Studio & Free Learning`,
    description: tagline,
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${studio} — Game Studio & Free Learning`,
    description: tagline,
  },
  robots: { index: false, follow: false },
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
