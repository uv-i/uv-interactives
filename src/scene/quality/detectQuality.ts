/**
 * Device capability detection → quality tier (Strategy pattern input).
 * Pure, client-only. Conservative: unknown/low devices fall back gracefully.
 */
export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityProfile {
  tier: QualityTier;
  reducedMotion: boolean;
  /** Whether to mount the WebGL canvas at all. */
  enable3D: boolean;
  /** Clamp for renderer pixel ratio. */
  maxPixelRatio: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** null = no WebGL; otherwise the GPU name ('' when the browser hides it). */
function gpuName(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch {
    return null;
  }
}

// why: core count and RAM say nothing about fill-rate. A 20-core laptop on
// Intel UHD graphics was detected as 'high' and lost 10 fps to bloom.
// ponytail: one regex for the common integrated chips; unknown GPUs keep the
// old cores/memory rule. Upgrade path: a 1-second frame-time probe at startup.
const INTEGRATED_GPU = /Intel.*(UHD|HD Graphics|Iris)|SwiftShader|llvmpipe/i;

export function detectQuality(): QualityProfile {
  const reducedMotion = prefersReducedMotion();

  if (typeof window === 'undefined') {
    // SSR default — assume capable, refine on the client after mount.
    return { tier: 'high', reducedMotion: false, enable3D: true, maxPixelRatio: 2 };
  }

  const gpu = gpuName();
  const webgl = gpu !== null;
  // A phone = small screen AND a finger. Width alone also caught narrow
  // desktop windows, which then lost bloom, window drops and 3D rain.
  const isMobile =
    window.matchMedia('(max-width: 768px)').matches && window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;

  if (!webgl || reducedMotion) {
    return { tier: 'low', reducedMotion, enable3D: false, maxPixelRatio: 1 };
  }

  // Phones get the 3D world on the cheapest settings: no post-processing, no
  // 3D rain, coarse ocean, pixel ratio 1-1.25. (Until 2026-12 phones got no
  // WebGL at all.) ponytail: by screen width, not by GPU — a 1-second
  // frame-time probe that drops to MobileBackdrop is the upgrade if old
  // phones turn out to struggle.
  if (isMobile) {
    return { tier: 'low', reducedMotion, enable3D: true, maxPixelRatio: 1.25 };
  }

  const weak = cores <= 4 || deviceMemory <= 4 || INTEGRATED_GPU.test(gpu);

  if (weak) {
    return { tier: 'medium', reducedMotion, enable3D: true, maxPixelRatio: 1.5 };
  }

  return { tier: 'high', reducedMotion, enable3D: true, maxPixelRatio: 2 };
}
