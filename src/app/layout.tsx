import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import '@/styles/globals.css';
import { SiteOnly } from '@/app/SiteOnly';
import { PageTransition } from '@/app/PageTransition';
import { NavBar } from '@/shared/layout/NavBar';
import { Footer } from '@/shared/layout/Footer';
import { ClickSound } from '@/shared/ui/ClickSound';
import { Leo } from '@/features/leo/Leo';
import { JsonLd } from '@/shared/seo/JsonLd';
import { baseMetadata } from '@/lib/seo/metadata';
import { organizationLd, personLd } from '@/lib/seo/jsonld';
import { studioConfig } from '@/content/data/config';

export const metadata: Metadata = baseMetadata;
export const viewport: Viewport = { themeColor: '#4433b2' };

// The files live in the project: next/font/google downloads them at every build, and a failed download fails the build.
const baloo = localFont({ src: '../fonts/baloo-2.woff2', weight: '400 800', variable: '--font-ui', display: 'swap' });
// Lesson text and handwritten notes. preload off: only tutorials use them, and the dive must not wait for them.
const spaceGrotesk = localFont({ src: '../fonts/space-grotesk.woff2', weight: '300 700', variable: '--font-read', display: 'swap', preload: false });
const caveat = localFont({ src: '../fonts/caveat.woff2', weight: '500 600', variable: '--font-hand', display: 'swap', preload: false });

/** Runs before the first paint, so a tutorial never flashes the wrong colours. */
const READING = `try{var s=localStorage.getItem('uvi-reading')}catch(e){}document.documentElement.dataset.reading=s==='light'||s==='dark'?s:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${baloo.variable} ${spaceGrotesk.variable} ${caveat.variable}`} suppressHydrationWarning>
      <body className="font-sans" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: READING }} />
        <JsonLd data={organizationLd(studioConfig)} />
        <JsonLd data={personLd(studioConfig)} />
        <SiteOnly><NavBar /></SiteOnly>
        <PageTransition>
          <main id="main">{children}</main>
        </PageTransition>
        <SiteOnly><Footer /><Leo /></SiteOnly>
        <ClickSound />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
