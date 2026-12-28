import { studioConfig } from '@/content/data/config';

/** Archive: the form is switched off here. Messages belong on the current site. */
export function ContactForm() {
  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl border border-gold/30 bg-white/[0.03] p-8">
      <h3 className="text-xl font-semibold text-pearl">This is v0.1, kept as history</h3>
      <p className="text-sm text-pearl/70">The form is switched off here. The current site has a working one.</p>
      <a className="rounded-full bg-gold px-6 py-3 text-sm font-semibold text-ink" href={`${studioConfig.siteUrl}/contact`}>Write to me</a>
    </div>
  );
}
