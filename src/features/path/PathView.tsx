import Image from 'next/image';
import Link from 'next/link';
import { Container } from '@/shared/ui/Container';
import { PageHead } from '@/shared/ui/PageHead';
import { Sea } from '@/shared/ui/Sea';

/** Where v0.1 lives (branch `archive/v0.1`, see its ARCHIVE.md). Empty hides the button. */
const ARCHIVE_URL = 'https://uv-i-v01.vercel.app';

const STEPS = [
  { when: 'June 2026', title: 'Grey cones', src: 'cones', w: 1280, h: 695, alt: 'Grey cones and boxes standing in for mountains, a castle, a lighthouse and a dock on a flat blue sea.',
    text: 'A castle, a volcano, a lighthouse and a dock, all as cones and boxes. No detail and hardly any colour, only where things stand.',
    kept: 'If a layout doesn’t work in grey, colour won’t save it.' },
  { when: 'July 2026', version: 'v0.1', title: 'The islands', src: 'islands', w: 1280, h: 678, alt: 'Low-poly green islands with a red castle, a smoking volcano, a lighthouse and a wooden dock.',
    text: 'The first site: islands turning slowly behind the pages, with a signpost for each one. The first free Unity and C# lessons went up beside it.',
    kept: 'It ran slowly because of 1,420 separate draw calls, not because of triangles. Merging them brought it down to about 110.' },
  { when: 'December 2026', version: 'v0.1', title: 'Storm night', src: 'storm', w: 1280, h: 586, alt: 'The same islands at night in a storm, with glowing volcanoes, a lighthouse beam and a lit ship on a dark sea.',
    text: 'The same islands, with rain, lightning, a ship coming in and a sea lit by its own waves.',
    kept: 'It was lovely to look at, and there was nothing to do.' },
  { when: 'December 2026', title: 'Five looks', src: 'looks', w: 1500, h: 414, alt: 'One block of ocean in five colour styles: warm sand, deep blue, pink, green, and violet.',
    text: 'A new idea: a block of ocean you can dive through. One scene, five styles, side by side. Violet and gold won.',
    kept: 'Compare options next to each other, never from memory.' },
  { when: 'December 2026', title: 'Five submarines', src: 'submarines', w: 1500, h: 562, alt: 'Five toy submarines: classic, bubble, lion, angler and bell.',
    text: 'The lion was already my logo, so it got the job. Later I redrew it from photos of real two-seaters, with a glass bubble in front. The claw and the drill stayed.',
    kept: 'A character has to work as a machine before it can be cute.' },
  { when: 'December 2026', version: 'v1.0', title: 'Bring the light back', src: 'dive', w: 1080, h: 900, alt: 'A gold submarine with a glass bubble in a cut-out block of ocean, with a lighthouse above it and a whale leaping.',
    text: 'The home page became a small game. Each light you find adds a layer: physics, art, sound, light and juice, until it ships.',
    kept: 'With realistic sizes, nothing stood out. The submarine and lighthouse are far too big, and that’s why it works.' },
  { when: 'January 2027', version: 'v1.1', title: 'The studio', src: 'studio', w: 1030, h: 800, alt: 'A cut-open violet studio: someone at a laptop full of code, and the block of ocean floating out of a big monitor, half grey boxes and half finished.',
    text: 'The home page now opens on the room where the ocean gets made. It comes out of the monitor half grey and half finished, and the dive starts from there.',
    kept: 'On its own, the ocean looked like a site about the sea. The first picture has to say what I do.' },
];

export function PathView() {
  return (
    <>
      <PageHead title="The path here" art={{ src: '/art/half.webp', width: 988, height: 1100 }}>
        This site has been islands, a storm, a dive, and now a studio. Here is each version, and what I learned from it.
      </PageHead>
      <Sea><Container className="pb-40">
        <ol className="grid">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative grid gap-5 pb-14 pl-9 md:grid-cols-[1.25fr_1fr] md:items-center md:gap-12 md:pl-14">
              {/* the footpath, with a lamp at every stop */}
              {i < STEPS.length - 1 ? <span aria-hidden="true" className="absolute -bottom-3 left-[9px] top-3 border-l-4 border-dotted border-gold/50 md:left-[13px]" /> : null}
              <span aria-hidden="true" className="absolute left-0 top-1 h-[22px] w-[22px] rounded-full bg-gold shadow-[0_0_18px_4px_rgb(255_162_31/0.45)] md:h-[30px] md:w-[30px]" />
              <Image src={`/path/${s.src}.webp`} alt={s.alt} width={s.w} height={s.h} unoptimized className="order-2 h-auto max-h-[460px] w-full rounded-3xl object-cover md:order-1" />
              <div className="contents md:order-2 md:block">
                <div className="order-1">
                  <p className="font-bold text-gold">{s.version ? `${s.version}, ` : ''}{s.when}</p>
                  <h2 className="mt-1 text-3xl sm:text-4xl">{s.title}</h2>
                </div>
                <div className="order-3 max-w-[34em] text-lg md:mt-4">
                  <p className="text-pearl/90">{s.text}</p>
                  <p className="mt-4"><b className="text-gold">What I kept:</b> {s.kept}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3 pl-9 md:pl-14">
          <Link href="/" className="btn btn-gold">Take the dive</Link>
          {ARCHIVE_URL ? <a href={ARCHIVE_URL} className="btn">Visit v0.1</a> : null}
        </div>
      </Container></Sea>
    </>
  );
}
