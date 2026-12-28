import Image from 'next/image';
import Link from 'next/link';
import { Apple, ExternalLink, Play, Smartphone } from 'lucide-react';
import type { Game } from '@/content/models';
import { credits } from '@/content/data/games';
import { Container } from '@/shared/ui/Container';
import { NextUp } from '@/shared/ui/NextUp';
import { PageHead } from '@/shared/ui/PageHead';
import { Sea } from '@/shared/ui/Sea';

/** A title UV looks after for someone else. The owner's name is always on the card. */
function PartnerGame({ game }: { game: Game }) {
  const { links = {} } = game;
  return (
    <article className="clay grid gap-8 p-7 sm:p-10 lg:grid-cols-[auto_1.4fr_1fr] lg:gap-12">
      {game.screenshots?.[0] ? <Image src={game.screenshots[0]} alt={`${game.title} on a phone`} width={296} height={640} unoptimized className="mx-auto h-80 w-auto rounded-2xl" /> : null}
      <div>
        <h2 className="text-4xl sm:text-5xl">{game.title}</h2>
        <p className="mt-3 text-lg font-bold text-gold">{game.role} for {game.partnerName}</p>
        <p className="mt-4 max-w-[38em] text-lg text-pearl/90">{game.summary}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          {links.android ? <a className="btn btn-gold" href={links.android} target="_blank" rel="noreferrer"><Smartphone />Google Play</a> : null}
          {links.ios ? <a className="btn" href={links.ios} target="_blank" rel="noreferrer"><Apple />App Store</a> : null}
          {links.video ? <a className="btn" href={links.video} target="_blank" rel="noreferrer"><Play />Watch gameplay</a> : null}
          {links.partnerUrl ? <a className="btn" href={links.partnerUrl} target="_blank" rel="noreferrer"><ExternalLink />{game.partnerName}</a> : null}
        </div>
      </div>
      <dl className="grid content-start gap-4 text-lg">
        {[['Kind', game.genre], ['When', game.year], ['Built with', game.tags?.join(', ')], ['So far', game.highlights?.join('. ')], ['Owner', game.attribution]].map(([k, v]) => v ? (
          <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-3">
            <dt className="font-bold text-gold">{k}</dt><dd>{v}</dd>
          </div>
        ) : null)}
      </dl>
    </article>
  );
}

export function GamesView({ games }: { games: Game[] }) {
  return (
    <>
      <PageHead title="Games, made and looked after" art={{ src: '/art/cabinet.webp', width: 464, height: 820 }}>
        One live game to keep running, two you can play right now, and one that is still grey boxes.
      </PageHead>
      <Sea out="deep"><Container className="grid gap-7 pb-40">
        {games.filter((g) => g.ownership === 'partner').map((g) => <PartnerGame key={g.id} game={g} />)}
        <div className="grid gap-7 lg:grid-cols-3">
          <article className="clay flex flex-col p-7 sm:p-9">
            <Image src="/art/half.webp" alt="A block of ocean, half grey boxes and half finished." width={988} height={1100} unoptimized className="mx-auto h-64 w-auto" />
            <h2 className="mt-5 text-3xl">The dive</h2>
            <p className="mb-6 mt-3 text-lg text-pearl/90">The small game on the home page. Steer a submarine through a sea of grey boxes and add physics, art, sound, light and juice on the way down.</p>
            <Link href="/" className="btn btn-gold mt-auto self-start">Play it</Link>
          </article>
          {games.filter((g) => g.playableUrl).map((g) => (
            <article key={g.id} className="clay flex flex-col p-7 sm:p-9">
              <Image src={g.screenshots![0]} alt="A bamboo frame filled with round cartoon animals of every size." width={768} height={880} unoptimized className="mx-auto h-64 w-auto rounded-2xl" />
              <h2 className="mt-5 text-3xl">{g.title}</h2>
              <p className="mt-3 text-lg text-pearl/90">{g.summary}</p>
              <p className="mb-6 mt-3 text-lg font-bold text-gold">In development, in {g.engine}</p>
              <Link href={g.playableUrl!} prefetch={false} className="btn btn-gold mt-auto self-start">Play 60 seconds</Link>
            </article>
          ))}
          {games.filter((g) => g.ownership === 'original' && !g.playableUrl).map((g) => (
            <article key={g.id} className="clay clay-grey flex flex-col p-7 sm:p-9">
              <Image src="/art/grey.webp" alt="The same block of ocean, still all grey boxes." width={813} height={900} unoptimized className="mx-auto h-64 w-auto" />
              <h2 className="mt-5 text-3xl">Still grey boxes</h2>
              <p className="mb-6 mt-3 text-lg text-pearl">{g.summary}</p>
              <p className="mt-auto flex min-h-[54px] items-center text-lg font-bold">In development, in {g.engine}</p>
            </article>
          ))}
        </div>
        <section className="mt-14">
          <h2 className="text-4xl">Made in good company</h2>
          <p className="mt-3 max-w-[38em] text-lg text-pearl/90">Games Bhuvanesh helped make as part of other studios. They belong to those studios and their clients, and the credit is shared with everyone who built them.</p>
          <div className="mt-8 grid gap-7">
            {credits.map((c) => (
              <article key={c.studio} className="clay p-7 sm:p-9">
                <h3 className="text-3xl">{c.studio}</h3>
                <p className="mt-3 max-w-[38em] text-lg text-pearl/90">{c.note}</p>
                <ul className={`mt-7 grid gap-10 md:grid-cols-2 lg:gap-8 ${c.games.length > 2 ? 'lg:grid-cols-3' : ''}`}>
                  {c.games.map((g) => (
                    <li key={g.title}>
                      <Image src={g.image} alt="" width={960} height={540} unoptimized className="mb-4 h-auto w-full rounded-2xl" />
                      <h4 className="text-xl font-bold">{g.title}</h4>
                      <p className="mt-1 text-lg text-pearl/90">{g.about}</p>
                      <p className="mt-2 text-lg"><b className="font-bold text-gold">Bhuvanesh&apos;s part:</b> {g.part}</p>
                      {g.video ? <a className="link mr-5 mt-1 inline-flex min-h-9 items-center" href={g.video} target="_blank" rel="noreferrer" aria-label={`${g.title}: watch gameplay on YouTube`}>Watch gameplay</a> : null}
                      <a className="link inline-flex min-h-9 items-center" href={g.link.href} target="_blank" rel="noreferrer" aria-label={`${g.title}: ${g.link.label}`}>{g.link.label}</a>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
        <NextUp here="/games" className="mt-10" />
      </Container></Sea>
    </>
  );
}
