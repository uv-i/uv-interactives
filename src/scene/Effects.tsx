'use client';

import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useEffect, useState } from 'react';
import { UnsignedByteType } from 'three';
import { useQualityStore } from '@/scene/quality/qualityStore';
import { useTheme } from '@/scene/theme/themeStore';
import { WindowDrops } from '@/scene/storm/WindowDrops';

/**
 * Post-processing, theme-aware:
 *   dusk  → rain on the window, bloom on light sources,
 *           heavy vignette, filmic tone curve — the storm-night grade
 *   dawn  → bloom glow + vignette
 * Off entirely on low tier.
 *
 * All effects in a branch compile into ONE full-screen pass (plus bloom's
 * blur chain), so the storm look costs one pass, not four.
 *
 * Measured on Intel UHD integrated graphics, 1430×1050, dev build
 * (2026-12-26): no composer 55-60 fps · composer + drops ≈ 50 · + bloom ≈ 45.
 * That is why bloom is high-tier only at dusk.
 */
const DRY_OFF_MS = 4000;

export function Effects() {
  const tier = useQualityStore((s) => s.tier);
  const resolved = useTheme((s) => s.resolved);
  // Going dusk -> dawn, the storm chain stays up a few seconds longer: the
  // drops on the glass (scaled by storm.amount) dry off as the sky clears
  // instead of vanishing on the click. Dawn -> dusk switches at once.
  const [theme, setTheme] = useState(resolved);
  useEffect(() => {
    if (resolved === 'dusk') { setTheme('dusk'); return; }
    const id = setTimeout(() => setTheme('dawn'), DRY_OFF_MS);
    return () => clearTimeout(id);
  }, [resolved]);
  if (tier === 'low') return null;

  if (theme === 'dusk') {
    return (
      // why 8-bit buffers: the default half-float buffers cost ~4 fps on
      // integrated GPUs and the night grade has nothing brighter than white
      // worth keeping. Rejected: half-float + HDR bloom threshold.
      <EffectComposer key="dusk" multisampling={0} frameBufferType={UnsignedByteType}>
        {/* WindowDrops must stay first — see its doc comment */}
        <WindowDrops />
        {/* high threshold: only lamps, torches, lava, the beam, lit windows and the moon glow */}
        <Bloom mipmapBlur levels={4} resolutionScale={0.5} intensity={0.8} luminanceThreshold={0.72} luminanceSmoothing={0.2} />
        <Vignette offset={0.25} darkness={0.72} eskil={false} />
        {/* why here: the composer switches the renderer's own tone mapping off,
            so without this effect dusk would have no film curve at all */}
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer key="dawn" multisampling={0}>
      <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.75} luminanceSmoothing={0.2} />
      <Vignette offset={0.3} darkness={0.55} eskil={false} />
    </EffectComposer>
  );
}
