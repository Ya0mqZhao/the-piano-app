import type { Hand, Piece } from './model';
import { midiToDiatonic, newId } from './pitch';

/** [midi, beat, duration in beats, hand] */
type Bar = Array<[number, number, number, Hand]>;

const BARS: Bar[] = [
  [[64, 0, 1, 'R'], [64, 1, 1, 'R'], [65, 2, 1, 'R'], [67, 3, 1, 'R'], [48, 0, 4, 'L'], [55, 0, 4, 'L']],
  [[67, 0, 1, 'R'], [65, 1, 1, 'R'], [64, 2, 1, 'R'], [62, 3, 1, 'R'], [43, 0, 4, 'L'], [50, 0, 4, 'L']],
  [[60, 0, 1, 'R'], [60, 1, 1, 'R'], [62, 2, 1, 'R'], [64, 3, 1, 'R'], [48, 0, 4, 'L'], [55, 0, 4, 'L']],
  [[64, 0, 1, 'R'], [62, 1, 1, 'R'], [62, 2, 2, 'R'], [43, 0, 4, 'L'], [50, 0, 4, 'L']],
  [[64, 0, 1, 'R'], [64, 1, 1, 'R'], [65, 2, 1, 'R'], [67, 3, 1, 'R'], [48, 0, 4, 'L'], [55, 0, 4, 'L']],
  [[67, 0, 1, 'R'], [65, 1, 1, 'R'], [64, 2, 1, 'R'], [62, 3, 1, 'R'], [43, 0, 4, 'L'], [50, 0, 4, 'L']],
  [[60, 0, 1, 'R'], [60, 1, 1, 'R'], [62, 2, 1, 'R'], [64, 3, 1, 'R'], [48, 0, 4, 'L'], [55, 0, 4, 'L']],
  [[62, 0, 1, 'R'], [60, 1, 3, 'R'], [43, 0, 4, 'L'], [48, 0, 4, 'L'], [52, 0, 4, 'L']],
];

/** A built-in piece so the app is usable before any photo. */
export function samplePiece(): Piece {
  return {
    title: 'Ode to Joy — Beethoven',
    source: 'sample',
    key: 'C',
    beatsPerBar: 4,
    measures: BARS.map((bar) => ({
      notes: bar.map(([midi, beat, duration, hand]) => {
        const { diatonic, accidental } = midiToDiatonic(midi);
        return { id: newId(), midi, diatonic, accidental, duration, beat, hand };
      }),
    })),
  };
}
