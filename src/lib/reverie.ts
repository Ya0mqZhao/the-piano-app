import type { Hand, Piece } from './model';
import { midiToDiatonic } from './pitch';
import { REVERIE_BARS } from './reverieScore';
import type { Section, Step } from './tutorial';
import { REVERIE_SECTIONS_A } from './reverieSections1';
import { REVERIE_SECTIONS_B } from './reverieSections2';

const REVERIE_SECTIONS: Section[] = [...REVERIE_SECTIONS_A, ...REVERIE_SECTIONS_B];

export { REVERIE_SECTIONS };

export const REVERIE = {
  title: 'Rêverie',
  composer: 'Claude Debussy',
  year: '1890',
  grade: 'Repertoire',
  syllabus: 'Debussy',
  list: 'L. 68',
  edition: 'the 1905 Fromont first edition, as encoded by the DCML corpus',
  key: 'F' as const,
  keyLabel: 'F major',
  time: '4/4',
  beatsPerBar: 4,
  bars: REVERIE_BARS.length,
  /**
   * 101 bars of four beats, so 404 beats (bar 75 keeps a beat of rest at the
   * end rather than reflowing). At 92 bpm that is 4:23; recordings of the piece
   * run between about 4:20 and 4:40,
   * because almost nobody plays it at one speed for very long.
   */
  performanceBpm: 92,
  recording: '≈4:20',
};

function sectionSteps(section: Section): Step[] {
  return [
    {
      id: `${section.id}-left`,
      sectionId: section.id,
      title: 'Left hand alone',
      from: section.from,
      to: section.to,
      hand: 'L',
      bpm: 56,
      brief: section.left,
    },
    {
      id: `${section.id}-right`,
      sectionId: section.id,
      title: 'Right hand alone',
      from: section.from,
      to: section.to,
      hand: 'R',
      bpm: 56,
      brief: section.right,
    },
    {
      id: `${section.id}-both`,
      sectionId: section.id,
      title: 'Hands together',
      from: section.from,
      to: section.to,
      hand: 'both',
      bpm: 48,
      brief:
        'Slow enough that nothing surprises you. The rocking figure stays soft and even while the melody rides on top; if the two hands stop being independent, go back to the separate steps.',
    },
  ];
}

const PERFORMANCE: Step[] = [
  {
    id: 'run-slow',
    sectionId: 'run',
    title: 'All the way through, slowly',
    from: 1,
    to: REVERIE_BARS.length,
    hand: 'both',
    bpm: 66,
    brief:
      'The whole piece with no stopping, at a tempo where you can still hear yourself think. Note where it comes apart and take those bars back to their own steps afterwards.',
  },
  {
    id: 'run-tempo',
    sectionId: 'run',
    title: 'At tempo',
    from: 1,
    to: REVERIE_BARS.length,
    hand: 'both',
    bpm: REVERIE.performanceBpm,
    brief:
      '404 beats at 92 bpm is 4:23, which is where recordings of the piece sit. But nobody plays Rêverie at one speed: the climax pushes on and the coda holds back. 92 is a place to aim from, not a rule.',
  },
];

export const REVERIE_STEPS: Step[] = [...REVERIE_SECTIONS.flatMap(sectionSteps), ...PERFORMANCE];

/**
 * Rêverie sits in F major, so B♭ is the key signature; the chromatic writing
 * is spelled with sharps (C♯, F♯, G♯) and with E♭, which is how the first
 * edition writes it and roughly how the note data spells each pitch class.
 */
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];

export function reverieNoteLabel(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  return `${NAMES[pc]}${Math.floor(midi / 12) - 1}`;
}

/** Build the playable piece from the transcribed bars. */
export function reverie(): Piece {
  return {
    title: `${REVERIE.title} — ${REVERIE.composer}`,
    source: 'tutorial',
    key: REVERIE.key,
    beatsPerBar: REVERIE.beatsPerBar,
    measures: REVERIE_BARS.map((bar, barIndex) => ({
      notes: bar.map(([midi, beat, duration, hand], noteIndex) => {
        const { diatonic, accidental } = midiToDiatonic(midi);
        return {
          id: `r${barIndex}-${noteIndex}`,
          midi,
          diatonic,
          accidental,
          duration,
          beat,
          hand,
        };
      }),
    })),
  };
}
