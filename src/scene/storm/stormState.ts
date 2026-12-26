/**
 * Shared storm state, mutated once per frame by <StormDirector> and read by
 * the sky, ocean, boats, rain and window drops.
 *
 * why: a plain module object, not a zustand store — these values change every
 * frame, and a store would notify subscribers 60×/s for numbers that only
 * shaders read. Rejected: React context (does not cross the R3F canvas).
 */
export const storm = {
  /** 0 = calm (dawn), 1 = full storm (dusk). Lerped on theme change. */
  amount: 0,
  /** Lightning brightness, 0..1. Decays within ~0.5s of a strike. */
  flash: 0,
  /** 1 right after a cut to a page, decaying over ~1.5s: a sheet of rain runs down the glass. */
  wash: 0,
};

/** Extra wave height at full storm. Ocean.tsx (GLSL) and BoatBuoyancy2.tsx (JS)
 *  must both use this or the boats leave the water surface. */
export const STORM_WAVE_GAIN = 0.8;
