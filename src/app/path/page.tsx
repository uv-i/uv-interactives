import type { Metadata } from 'next';
import { PathView } from '@/features/path/PathView';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata(
  'The path here',
  'Every version of this site, from grey cones to a studio, and what each one taught me.',
  '/path',
);

export default function PathPage() {
  return <PathView />;
}
