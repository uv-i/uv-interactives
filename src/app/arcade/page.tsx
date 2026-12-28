import type { Metadata } from 'next';
import { Arcade } from '@/arcade/Arcade';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  ...pageMetadata('MergeVerse arcade', 'Drop animals, merge twins. How big an animal can you make in 60 seconds?', '/arcade'),
  robots: { index: false },   // a test page until it moves into the dive's arcade machine
};

export default function ArcadePage() {
  return <Arcade />;
}
