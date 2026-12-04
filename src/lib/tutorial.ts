import type { Hand, Piece } from './model';
import { midiToDiatonic } from './pitch';
import { MLR_BARS } from './mlrScore';

export const MLR = {
  title: 'Maple Leaf Rag',
  composer: 'Scott Joplin',
  year: '1899',
  grade: 'ABRSM Grade 8',
  syllabus: '2025 & 2026',
  list: 'List C, No. 2',
  edition: 'Piano Exam Pieces 2025 & 2026, Grade 8 (ABRSM)',
  key: 'Ab' as const,
  time: '2/4',
  beatsPerBar: 2,
  bars: 80,
  /**
   * 80 bars x 2 beats = 160 beats. At 82 bpm that is 1:57, which is the length of
   * ABRSM's own recording of the piece (1:58) — so this is the tempo to aim at.
   */
  performanceBpm: 82,
  recording: '1:58',
};

export type Section = {
  id: string;
  name: string;
  /** 1-based bar numbers in this sequence, inclusive */
  from: number;
  to: number;
  /** what the section is for, in one or two sentences */
  tip: string;
  left: string;
  right: string;
};

export const SECTIONS: Section[] = [
  {
    id: 'intro',
    name: 'Introduction',
    from: 1,
    to: 8,
    tip:
      'Two short chords a bar, the left hand answering the right. Nothing here is fast — the introduction only has to sound light and even, and it sets the character for everything after it.',
    left:
      'Bass octave on beat 1, chord on beat 2, and let both go early. The octaves are the pulse the whole rag hangs on, so keep them quiet and absolutely regular.',
    right:
      'The chords sit just after the beat, and they are staccato. Aim for the top note of each chord and let the lower notes fall in behind it.',
  },
  {
    id: 'strain-a',
    name: 'First strain',
    from: 9,
    to: 16,
    tip:
      'Eight bars, played once: the exam does not take the repeat, so the strain runs straight into its second ending — the cadence that closes it. It opens on four A♭ octaves, A♭5 under A♭6, over a B diminished chord, and the tune proper arrives in the second bar, falling from E♭6.',
    right:
      'Bar 1 is nothing but repeated A♭5/A♭6 octaves: play each pair as one sound, with a loose wrist rather than a lifted arm. From bar 2 the line stays high, mostly between C6 and F6 — keep the hand close to the keys.',
    left:
      'Boom–cha, but the chords change on every eighth: B diminished first, then A♭ major and E♭ major. Name the chord out loud before you play it, and never let the pattern hurry.',
  },
  {
    id: 'strain-b',
    name: 'Second strain',
    from: 17,
    to: 32,
    tip:
      'The tune climbs higher and the harmony leaves A♭. The hinge is bars 28–29, where the bass steps straight down — A♭, G, G♭, F — onto F major before the cadence pulls back home.',
    left:
      'Learn bars 28–29 as a separate exercise: the bass walks down a semitone at a time under chords that change on every eighth. That descent is the whole strain in miniature.',
    right:
      'The top notes repeat in pairs, so the temptation is to lift the hand between them and lose the evenness. Stay close to the keys and let the fingers do the work.',
  },
  {
    id: 'strain-a-repeat',
    name: 'First strain, taken again',
    from: 33,
    to: 48,
    tip:
      'The composer writes the whole sixteen-bar unit out again — the same eight-bar lead-in first, then the strain — and this time it runs straight through to its own final bar. It should sound easier than it did the first time: same touch, no extra accents, no extra speed.',
    left:
      'You know it now, so the only job is quietness: the chords sit under the melody and must not compete with it.',
    right:
      'Play it once slowly and listen for any note that thumps. The melody is a single line, even when the chords make it look busier.',
  },
  {
    id: 'trio',
    name: 'The trio, in D♭',
    from: 49,
    to: 64,
    tip:
      'A new key: D♭ major, five flats. The left hand alternates a bass note with a three-note chord on every eighth — it opens on E♭ with G♭–C–A♭ — and the chords change faster than anywhere else in the piece.',
    left:
      'Read the chords as three-note blocks under one hand shape, then move the shape rather than reading three separate notes. The bass note still lands on beat 1 every time.',
    right:
      'The tune is mostly stepwise here, so the fingering matters more than the notes: work out which finger takes which note and keep it the same every lap.',
  },
  {
    id: 'strain-d',
    name: 'Last strain',
    from: 65,
    to: 80,
    tip:
      'Back in A♭ for the last strain and the close. This is the easiest place in the piece to rush, because it feels like the finish line.',
    left:
      'Count the two beats out loud and do not let the last bars accelerate. The final chord has to land with the left hand, not after it.',
    right:
      'Keep the syncopation sharp to the very end — the last phrase is exactly the same trick as the first one.',
  },
];

export type Step = {
  id: string;
  sectionId: string;
  title: string;
  /** 1-based inclusive bars this step loops */
  from: number;
  to: number;
  hand: 'both' | Hand;
  bpm: number;
  brief: string;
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
        'Slow enough that nothing surprises you. If it falls apart, go back a step and let the left hand settle the pulse again — then come back at this tempo.',
    },
  ];
}

const PERFORMANCE: Step[] = [
  {
    id: 'run-slow',
    sectionId: 'run',
    title: 'All the way through, slowly',
    from: 1,
    to: MLR_BARS.length,
    hand: 'both',
    bpm: 66,
    brief:
      'No stopping and no going back. Note where it wobbles as you play and take that one section back to its own steps afterwards.',
  },
  {
    id: 'run-tempo',
    sectionId: 'run',
    title: 'At exam tempo',
    from: 1,
    to: MLR_BARS.length,
    hand: 'both',
    bpm: MLR.performanceBpm,
    brief:
      'Joplin asks for “Tempo di marcia” — a march, not a sprint. ABRSM’s own recording of the piece runs 1:58, and eighty bars at this tempo takes 1:57. If the last strain drags or the first one gallops, the tempo was wrong before you started.',
  },
];

export const STEPS: Step[] = [...SECTIONS.flatMap(sectionSteps), ...PERFORMANCE];

export function sectionOf(step: Step): Section | null {
  return SECTIONS.find((s) => s.id === step.sectionId) ?? null;
}

const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

/** Spell a pitch the way the key does — A♭6, not G♯6. */
export function noteLabel(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  return `${FLATS[pc]}${Math.floor(midi / 12) - 1}`;
}

/** Build the playable piece from the transcribed bars. */
export function mapleLeafRag(): Piece {
  return {
    title: `${MLR.title} — ${MLR.composer}`,
    source: 'tutorial',
    key: MLR.key,
    beatsPerBar: MLR.beatsPerBar,
    measures: MLR_BARS.map((bar, barIndex) => ({
      notes: bar.map(([midi, beat, duration, hand], noteIndex) => {
        const { diatonic, accidental } = midiToDiatonic(midi);
        return {
          id: `m${barIndex}-${noteIndex}`,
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
