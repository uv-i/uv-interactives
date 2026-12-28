'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { PageHead } from '@/shared/ui/PageHead';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <PageHead title="Something broke" art={{ src: '/art/grey.webp', width: 813, height: 900 }}>
      <p>The page hit an error and stopped. Trying again usually fixes it.</p>
      <div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={reset} className="btn btn-gold">Try again</button><Link href="/" className="btn">Go to the dive</Link></div>
    </PageHead>
  );
}
