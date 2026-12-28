import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/shared/ui/PageHead';
import { WAYS } from '@/shared/ways';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <PageHead title="This part isn’t built yet" art={{ src: '/art/grey.webp', width: 813, height: 900 }}>
      <p>There is no page at this address. It may have moved, or it never left the grey box stage.</p>
      <div className="mt-7 flex flex-wrap gap-3"><Link href="/" className="btn btn-gold">Go to the dive</Link>{WAYS.map(([href, label]) => <Link key={href} href={href} className="btn">{label}</Link>)}</div>
    </PageHead>
  );
}
