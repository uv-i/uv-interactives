import type { Metadata } from 'next';
import { Baloo_2 } from 'next/font/google';
import { Dive } from '@/dive/Dive';
import { pageMetadata } from '@/lib/seo/metadata';

const baloo = Baloo_2({ subsets: ['latin'], weight: ['500', '600', '700', '800'], display: 'swap' });

export const metadata: Metadata = {
  ...pageMetadata('Dive into an unfinished game', 'Steer a submarine through a game that starts as grey boxes. Every depth adds a layer: physics, art, light, sound and juice.', '/dive'),
  robots: { index: false, follow: true },   // prototype: goes public when it becomes the home page
};

export default function DivePage() {
  return <Dive font={baloo.className} />;
}
