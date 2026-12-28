import type { Metadata, Viewport } from 'next';
import { Baloo_2, Space_Grotesk, Caveat } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import '@/styles/globals.css';
import { SiteOnly } from '@/app/SiteOnly';
import { PageTransition } from '@/app/PageTransition';
import { NavBar } from '@/shared/layout/NavBar';
import { Footer } from '@/shared/layout/Footer';
import { Leo } from '@/features/leo/Leo';
import { JsonLd } from '@/shared/seo/JsonLd';
import { baseMetadata } from '@/lib/seo/metadata';
import { organizationLd, personLd } from '@/lib/seo/jsonld';
import { studioConfig } from '@/content/data/config';

export const metadata: Metadata = baseMetadata;
export const viewport: Viewport = { themeColor: '#4433b2' };

const baloo = Baloo_2({ subsets: ['latin'], variable: '--font-ui', display: 'swap' });
// Lesson text and handwritten notes. preload off: only tutorials use them, and the dive must not wait for them.
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-read', display: 'swap', preload: false });
const caveat = Caveat({ weight: ['500', '600'], subsets: ['latin'], variable: '--font-hand', display: 'swap', preload: false });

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
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
