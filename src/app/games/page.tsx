import type { Metadata } from 'next';
import { getContentRepository } from '@/content';
import { GamesView } from '@/features/games/GamesView';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata(
  'Games',
  'Games by Bhuvanesh: the dive, an original in development, Guess In 10 for Skillmatics, and work with Visceral Technology and Hornbillfx.',
  '/games',
);

export default async function GamesPage() {
  return <GamesView games={await getContentRepository().getGames()} />;
}
