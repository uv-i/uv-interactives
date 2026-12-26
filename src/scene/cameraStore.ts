import { create } from 'zustand';

/** 'in' = zooming toward world (before page switch), 'idle' = normal */
type ZoomPhase = 'idle' | 'in';

/**
 * How much of the frame is open water behind page content: 0 = the islands are
 * in view, 1 = only sea. Written every frame by NarrativeCamera; read by the
 * ocean, rain and window drops, which calm down as it rises.
 * why a plain object and not store state: it changes every frame.
 */
export const openWater = { amount: 0 };

/** How long the landmark shot (dock, lighthouse, beach) holds before the page switches, ms. */
export const SHOT_MS = 700;

interface CameraStore {
  routeTarget: string | null;
  zoomPhase: ZoomPhase;
  /** true while only calm sea is on screen: the canvas renders smaller and slower */
  calm: boolean;
  setCalm: (calm: boolean) => void;
  /** Counts the cuts from a landmark shot to a page. The lightning (dusk) and
   *  the cloud pass (dawn) fire when it changes. */
  cutId: number;
  setRouteTarget: (route: string) => void;
  clearRouteTarget: () => void;
  startZoomIn: () => void;
  endZoom: () => void;
}

export const useCameraStore = create<CameraStore>((set) => ({
  routeTarget: null,
  zoomPhase: 'idle',
  calm: false,
  cutId: 0,
  setCalm: (calm) => set({ calm }),
  setRouteTarget: (route) => set({ routeTarget: route }),
  clearRouteTarget: () => set({ routeTarget: null, zoomPhase: 'idle' }),
  startZoomIn: () => set({ zoomPhase: 'in' }),
  endZoom: () => set((s) => ({ zoomPhase: 'idle', cutId: s.cutId + 1 })),
}));
