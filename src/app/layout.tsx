import type { Metadata } from 'next';
import { Archivo_Black, Space_Grotesk, Caveat } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import '@/styles/globals.css';
import { Providers } from '@/app/providers';
import { SiteOnly } from '@/app/SiteOnly';
import { PageTransition } from '@/app/PageTransition';
import { SceneBackdrop } from '@/scene/SceneBackdrop';
import { NavBar } from '@/shared/layout/NavBar';
import { Footer } from '@/shared/layout/Footer';
import { JsonLd } from '@/shared/seo/JsonLd';
import { PerfHud } from '@/scene/debug/PerfHud';
import { baseMetadata } from '@/lib/seo/metadata';
import { organizationLd, personLd } from '@/lib/seo/jsonld';
import { studioConfig } from '@/content/data/config';

export const metadata: Metadata = baseMetadata;

const archivoBlack = Archivo_Black({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display',
  display: 'optional',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

/* Handwritten accent — teacher margin notes, diagram callouts. Never body text. */
const caveat = Caveat({
  weight: ['500', '600'],
  subsets: ['latin'],
  variable: '--font-hand',
  display: 'swap',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivoBlack.variable} ${spaceGrotesk.variable} ${caveat.variable}`}>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <JsonLd data={organizationLd(studioConfig)} />
        <JsonLd data={personLd(studioConfig)} />
        <Providers>
          <SiteOnly>
            <SceneBackdrop className="pointer-events-none fixed inset-0 -z-10" />
            <NavBar />
          </SiteOnly>
          <PageTransition>
            <main id="main" className="pb-12">{children}</main>
          </PageTransition>
          <SiteOnly><Footer /></SiteOnly>
        </Providers>
        <SiteOnly><PerfHud /></SiteOnly>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
