import type { Hand } from './pitch';
import { PART1 } from './turcaPart1';
import { PART2 } from './turcaPart2';
import { PART3 } from './turcaPart3';
import { PART4 } from './turcaPart4';
import { PART5 } from './turcaPart5';
import { PART6 } from './turcaPart6';
import { PART7 } from './turcaPart7';
import { PART8 } from './turcaPart8';

/** [midi, beat within the bar, length in beats, hand] */
export type RawNote = [number, number, number, Hand];

/**
 * Rondo alla Turca — W. A. Mozart, Sonata in A major K. 331, third movement
 * (1783). Public domain.
 *
 * Taken from the Mutopia Project engraving (Rune Zedeler and Chris Sawer,
 * Mutopia-2015/08/13-108, placed in the public domain) via its MIDI export.
 * The export already plays the repeats the ABRSM 2025 & 2026 syllabus asks for
 * ("with first, third and final repeat"), so nothing is folded away here: the
 * music is 2/4 throughout, one beat of anacrusis, then 127 bars.
 *
 * MIDI ticks were reduced to a 2/4 grid at a quarter-note resolution of four
 * steps; anything shorter than a semiquaver, or left hanging across a barline,
 * is clipped to the bar. RH is track 2 of the MIDI, LH track 3. The note data
 * lives in turcaPart1–8, sixteen bars at a time.
 */
export const TURCA_BARS: RawNote[][] = [
  ...PART1,
  ...PART2,
  ...PART3,
  ...PART4,
  ...PART5,
  ...PART6,
  ...PART7,
  ...PART8,
];
