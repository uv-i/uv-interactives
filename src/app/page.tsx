import type { Metadata } from 'next';
import { Dive } from '@/dive/Dive';

// Title, description and share card are the site-wide ones (lib/seo/metadata.ts).
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function HomePage() {
  return <Dive />;
}
