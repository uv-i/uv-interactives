import type { Service, StudioConfig } from '@/content/models';
import { Container } from '@/shared/ui/Container';
import { NextUp } from '@/shared/ui/NextUp';
import { PageHead } from '@/shared/ui/PageHead';
import { Sea } from '@/shared/ui/Sea';
import { ContactForm } from '@/features/contact/ContactForm';

export function ContactView({ config, services }: { config: StudioConfig; services: Service[] }) {
  return (
    <>
      <PageHead title="Tell me what you’re building" art={{ src: '/art/sub.webp', width: 1269, height: 941, className: 'max-h-[240px] md:max-h-[380px]' }}>
        UV Interactives is one person, {config.founderShort}, in {config.contactLocation}. Write about a project, a lesson that lost you, or a game you want to talk through.
      </PageHead>
      <Sea out="near"><Container className="grid gap-12 pb-40 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <ContactForm />
        <div>
          <h2 className="text-3xl">Work I take on</h2>
          <dl className="mt-5 grid gap-5 text-lg">
            {services.map((s) => <div key={s.id}><dt className="font-bold text-gold">{s.title}</dt><dd className="text-pearl/90">{s.description}</dd></div>)}
          </dl>
          <h2 className="mt-10 text-3xl">Rather use email?</h2>
          <p className="mt-3 text-lg"><a className="link break-all" href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a></p>
        </div>
        <NextUp here="/contact" className="!mt-4 lg:col-span-2" />
      </Container></Sea>
    </>
  );
}
