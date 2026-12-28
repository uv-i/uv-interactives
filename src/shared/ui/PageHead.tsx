import type { ReactNode } from 'react';
import Image from 'next/image';
import { Container } from '@/shared/ui/Container';

/** Page title with a still from the dive beside it (cut-outs rendered by the dive's own engine). */
export function PageHead({ title, art, children }: {
  title: string; children: ReactNode;
  art: { src: string; width: number; height: number; className?: string };
}) {
  return (
    <Container className="grid items-center gap-6 pb-12 pt-[calc(var(--bar)+1.75rem)] md:min-h-[540px] md:grid-cols-[1.1fr_0.9fr] md:pt-24">
      <div>
        <h1 className="text-[clamp(2.6rem,6vw,5rem)] leading-[0.98]">{title}</h1>
        <div className="mt-5 max-w-[34em] text-xl text-pearl/90">{children}</div>
      </div>
      <Image src={art.src} alt="" width={art.width} height={art.height} priority unoptimized className={`mx-auto h-auto w-auto max-w-full ${art.className ?? 'max-h-[300px] md:max-h-[460px]'}`} />
    </Container>
  );
}
