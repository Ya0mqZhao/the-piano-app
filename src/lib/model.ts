import type { Hand, KeyName } from './pitch';
import { accidentalForDiatonic, diatonicToMidi } from './pitch';

export * from './pitch';
export { samplePiece } from './sample';

export type Note = {
  id: string;
  midi: number;
  /** absolute diatonic index: octave * 7 + letter (C=0 … B=6) */
  diatonic: number;
  accidental: -1 | 0 | 1;
  /** true once the player has set the accidental by hand */
  accidentalLocked?: boolean;
  /** length in beats */
  duration: number;
  /** offset inside the bar, in beats */
  beat: number;
  hand: Hand;
};

export type Measure = { notes: Note[] };

export type Piece = {
  title: string;
  source: 'photo' | 'sample' | 'tutorial';
  key: KeyName;
  beatsPerBar: number;
  measures: Measure[];
};

export function retune(note: Note, key: KeyName, accidental: -1 | 0 | 1): Note {
  return { ...note, accidental, midi: diatonicToMidi(note.diatonic, accidental) };
}

export function shiftDiatonic(note: Note, steps: number, key: KeyName): Note {
  const diatonic = Math.max(6, Math.min(80, note.diatonic + steps));
  const accidental = note.accidentalLocked ? note.accidental : accidentalForDiatonic(diatonic, key);
  return { ...note, diatonic, accidental, midi: diatonicToMidi(diatonic, accidental) };
}

export function shiftSemitone(note: Note, steps: number): Note {
  const midi = Math.max(21, Math.min(108, note.midi + steps));
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const map: Record<number, [number, -1 | 0 | 1]> = {
    0: [0, 0], 1: [0, 1], 2: [1, 0], 3: [2, -1], 4: [2, 0], 5: [3, 0],
    6: [3, 1], 7: [4, 0], 8: [5, -1], 9: [5, 0], 10: [6, -1], 11: [6, 0],
  };
  const [letter, accidental] = map[pc];
  return { ...note, midi, diatonic: octave * 7 + letter, accidental, accidentalLocked: true };
}

export function makeNote(
  midi: number,
  beat: number,
  duration: number,
  hand: Hand,
  key: KeyName = 'C',
): Note {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const map: Record<number, [number, -1 | 0 | 1]> = {
    0: [0, 0], 1: [0, 1], 2: [1, 0], 3: [2, -1], 4: [2, 0], 5: [3, 0],
    6: [3, 1], 7: [4, 0], 8: [5, -1], 9: [5, 0], 10: [6, -1], 11: [6, 0],
  };
  const [letter, accidental] = map[pc];
  const diatonic = octave * 7 + letter;
  return {
    id: `${midi}-${beat}-${Math.random().toString(36).slice(2, 8)}`,
    midi,
    diatonic,
    accidental,
    duration,
    beat,
    hand,
    accidentalLocked: accidental !== 0 || accidentalForDiatonic(diatonic, key) !== 0,
  };
}

/* ------------------------------------------------------------------ */
/* playback sequence                                                   */
/* ------------------------------------------------------------------ */

export type PlayEvent = {
  time: number;
  midi: number;
  hand: Hand;
  duration: number;
  noteId: string;
  measure: number;
};

export type Sequence = {
  events: PlayEvent[];
  starts: number[];
  ends: number[];
  total: number;
  barDur: number;
};

export function buildSequence(
  piece: Piece,
  opts: { bpm: number; hands: 'both' | Hand; barByBar: boolean },
): Sequence {
  const spb = 60 / Math.max(20, opts.bpm);
  const barDur = piece.beatsPerBar * spb;
  const gap = opts.barByBar ? Math.min(0.6, spb * 0.75) : 0;
  const events: PlayEvent[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let t = 0;
  piece.measures.forEach((m, i) => {
    starts[i] = t;
    ends[i] = t + barDur;
    for (const n of m.notes) {
      if (opts.hands !== 'both' && n.hand !== opts.hands) continue;
      if (n.beat >= piece.beatsPerBar) continue;
      events.push({
        time: t + n.beat * spb,
        midi: n.midi,
        hand: n.hand,
        duration: Math.max(0.09, n.duration * spb * 0.95),
        noteId: n.id,
        measure: i,
      });
    }
    t += barDur + gap;
  });
  return { events, starts, ends, total: t, barDur };
}

/* ------------------------------------------------------------------ */
/* helpers for the UI                                                  */
/* ------------------------------------------------------------------ */

export function pieceRange(piece: Piece): { low: number; high: number } {
  let low = 127;
  let high = 0;
  for (const m of piece.measures) {
    for (const n of m.notes) {
      low = Math.min(low, n.midi);
      high = Math.max(high, n.midi);
    }
  }
  if (low > high) return { low: 55, high: 79 };
  while (high - low < 24) {
    if (low > 24) low -= 12;
    else high += 12;
  }
  return { low: Math.floor(low / 12) * 12 + 12, high: Math.floor(high / 12) * 12 + 12 };
}

/** A simple, readable fingering guess: one finger per note, spread over the hand. */
export function fingersFor(notes: Note[], hand: Hand): Record<string, number> {
  const mine = notes.filter((n) => n.hand === hand);
  const sorted = [...mine].sort((a, b) => a.midi - b.midi);
  const out: Record<string, number> = {};
  if (sorted.length === 0) return out;
  if (sorted.length === 1) {
    out[sorted[0].id] = hand === 'R' ? 1 : 5;
    return out;
  }
  const span = Math.max(1, sorted.length - 1);
  sorted.forEach((n, i) => {
    const rank = Math.round((i / span) * 4);
    out[n.id] = hand === 'R' ? rank + 1 : 5 - rank;
  });
  return out;
}

export function measureBeats(measure: Measure): number {
  return measure.notes.reduce((max, n) => Math.max(max, n.beat + n.duration), 0);
}
