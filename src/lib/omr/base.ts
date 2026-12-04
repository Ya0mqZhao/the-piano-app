/** Pixel, staff and result types, the tuning knobs, and the arithmetic they share. */
import {
  type Hand,
  type KeyName,
  type Piece,
} from '../model';

export type Img = { data: Uint8ClampedArray; width: number; height: number };
export type Gray = { data: Float32Array; w: number; h: number };
export type Bitmap = { data: Uint8Array; w: number; h: number };

/**
 * Knobs that the synthetic benchmark (scripts/omr-bench.ts) sweeps. The app
 * always runs with the values below, which are the ones that scored best.
 */
export type OmrTuning = {
  /** straighten the page before anything else */
  deskew: boolean;
  /** interior ink below this counts as a hollow (half/whole) notehead */
  openInk: number;
  /** how long a stroke beside a head must be, in staff spaces, to be a stem */
  stemReach: number;
  /** noteheads closer together than this, in staff spaces, are one chord */
  chordGap: number;
  /** ink fill above this means the blob is a box/beam/rest, not a notehead */
  solidLimit: number;
};

export const OMR_TUNING: OmrTuning = {
  deskew: true,
  openInk: 0.5,
  stemReach: 1.35,
  chordGap: 0.72,
  solidLimit: 0.94,
};

export type LineBand = { y0: number; y1: number; center: number; minX: number; maxX: number };

export type Staff = {
  bands: LineBand[];
  top: number;
  bottom: number;
  space: number;
  x0: number;
  x1: number;
};

export type Comp = {
  x0: number; y0: number; x1: number; y1: number;
  w: number; h: number; area: number; cx: number; cy: number;
};

export type Glyph = { cx: number; cy: number; kind: -1 | 0 | 1 };

export type RawNote = {
  x: number;
  y: number;
  diatonic: number;
  duration: number;
  accidental: -1 | 0 | 1 | null;
  hand: Hand;
};

export type OmrResult = {
  piece: Piece;
  stats: { staffs: number; systems: number; noteheads: number; bars: number; angle: number };
  warnings: string[];
  confidence: number;
};

export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F
export const SHARP_KEYS: KeyName[] = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
export const FLAT_KEYS: KeyName[] = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Gb'];

export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/* ------------------------------------------------------------------ */
/* pixels                                                              */
/* ------------------------------------------------------------------ */
