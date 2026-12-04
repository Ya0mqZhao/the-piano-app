import type { Hand } from './pitch';
import { PART1 } from './reveriePart1';
import { PART2 } from './reveriePart2';
import { PART3 } from './reveriePart3';
import { PART4 } from './reveriePart4';
import { PART5 } from './reveriePart5';
import { PART6 } from './reveriePart6';
import { PART7 } from './reveriePart7';

/** [midi, beat within the bar, length in beats, hand] */
export type RawNote = [number, number, number, Hand];

/**
 * Rêverie — Claude Debussy (1890), L. 68 / CD 76. Public domain.
 *
 * Taken from the note table of the DCML "Debussy — Other Piano Pieces" corpus
 * (github.com/DCMLab/debussy_other_piano_pieces, piece l068_reverie, 101 bars,
 * released CC BY-NC-SA 4.0), which encodes the 1905 Fromont first edition.
 * Each row's staff gives the hand (staff 1 = right, staff 2 = left); tie
 * continuations are merged into the note that starts the tie, the doubled
 * unisons of the two annotated voices are dropped, and everything is laid on
 * the piece's 4/4 grid. Bar 75 is the one 3/4 bar and keeps its fourth beat
 * empty, just as the printed page does.
 *
 * Onsets and lengths are in quarter-note beats, so a pedal held across a
 * barline is one long note (the opening's B♭3 runs for twelve beats, through
 * bars 1–3) and a note that only starts mid-bar lands where it should.
 *
 * The note data lives in reveriePart1–7, sixteen bars at a time.
 */
export const REVERIE_BARS: RawNote[][] = [
  ...PART1,
  ...PART2,
  ...PART3,
  ...PART4,
  ...PART5,
  ...PART6,
  ...PART7,
];
