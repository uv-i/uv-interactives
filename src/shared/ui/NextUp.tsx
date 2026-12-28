import Link from 'next/link';
import { WAYS } from '@/shared/ways';

/** The foot of a page: nobody should reach the sea floor with nowhere to go. `here` leaves out the page you are on. */
export function NextUp({ here, className = '' }: { here: string; className?: string }) {
  const ways = WAYS.filter(([href]) => href !== here), main = here === '/contact' ? '/games' : '/contact';
  return (
    <section className={`mt-20 pb-20 ${className}`}>
      <h2 className="text-4xl">Where next?</h2>
      <div className="mt-6 flex flex-wrap gap-3">
        {ways.map(([href, label]) => <Link key={href} href={href} className={`btn ${href === main ? 'btn-gold' : ''}`}>{label}</Link>)}
        <Link href="/" className="btn">Take the dive</Link>
      </div>
    </section>
  );
}
