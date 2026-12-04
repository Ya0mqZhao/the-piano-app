import type { Hand, Piece } from './model';
import { midiToDiatonic } from './pitch';
import { TURCA_BARS } from './turcaScore';
import type { Section, Step } from './tutorial';
import { TURCA_SECTIONS } from './turcaSections';

export { TURCA_SECTIONS };

export const TURCA = {
  title: 'Alla Turca',
  composer: 'W. A. Mozart',
  year: '1783',
  grade: 'ABRSM Grade 8',
  syllabus: '2025 & 2026',
  list: 'List A, No. 1',
  edition: 'Piano Exam Pieces 2025 & 2026, Grade 8 (ABRSM)',
  key: 'C' as const,
  keyLabel: 'A minor',
  time: '2/4',
  beatsPerBar: 2,
  bars: TURCA_BARS.length,
  /**
   * 127 bars x 2 beats = 254 beats. At 93 bpm that is 2:44, against the 2:45 of
   * ABRSM's own recording — so this is the tempo the exam version sits at, even
   * though the march sections will feel faster and the theme slower.
   */
  performanceBpm: 93,
  recording: '2:45',
};

/**
 * Mozart keeps his repeats, and so does the syllabus: "with first, third and
 * final repeat". The public-domain MIDI export already plays them, so the bar
 * numbers below are what you actually hear, not the printed numbers.
 */
function sectionSteps(section: Section): Step[] {
  return [
    {
      id: `${section.id}-left`,
      sectionId: section.id,
      title: 'Left hand alone',
      from: section.from,
      to: section.to,
      hand: 'L',
      bpm: 60,
      brief: section.left,
    },
    {
      id: `${section.id}-right`,
      sectionId: section.id,
      title: 'Right hand alone',
      from: section.from,
      to: section.to,
      hand: 'R',
      bpm: 60,
      brief: section.right,
    },
    {
      id: `${section.id}-both`,
      sectionId: section.id,
      title: 'Hands together',
      from: section.from,
      to: section.to,
      hand: 'both',
      bpm: 52,
      brief:
        'Slow enough that nothing surprises you. The left hand keeps the drum going while the right hand ornaments on top; if they stop being independent, go back a step.',
    },
  ];
}

const PERFORMANCE: Step[] = [
  {
    id: 'run-slow',
    sectionId: 'run',
    title: 'All the way through, slowly',
    from: 1,
    to: TURCA_BARS.length,
    hand: 'both',
    bpm: 66,
    brief:
      'The whole rondo, repeats and all, with no stopping. Note the two or three bars that wobble and take those sections back to their own steps afterwards.',
  },
  {
    id: 'run-tempo',
    sectionId: 'run',
    title: 'At exam tempo',
    from: 1,
    to: TURCA_BARS.length,
    hand: 'both',
    bpm: TURCA.performanceBpm,
    brief:
      'ABRSM’s recording runs 2:45, and 254 beats at 93 bpm takes 2:44. The march sections sit faster than that and the theme slower — 93 is the average, so let the tempo breathe rather than holding the metronome through the whole piece.',
  },
];

export const TURCA_STEPS: Step[] = [...TURCA_SECTIONS.flatMap(sectionSteps), ...PERFORMANCE];

const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Spell a pitch the way this key does — C♯5, not D♭5. */
export function turcaNoteLabel(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  return `${SHARPS[pc]}${Math.floor(midi / 12) - 1}`;
}

/** Build the playable piece from the transcribed bars. */
export function allaTurca(): Piece {
  return {
    title: `${TURCA.title} — ${TURCA.composer}`,
    source: 'tutorial',
    key: TURCA.key,
    beatsPerBar: TURCA.beatsPerBar,
    measures: TURCA_BARS.map((bar, barIndex) => ({
      notes: bar.map(([midi, beat, duration, hand], noteIndex) => {
        const { diatonic, accidental } = midiToDiatonic(midi);
        return {
          id: `t${barIndex}-${noteIndex}`,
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
