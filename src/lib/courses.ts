import type { Piece } from './model';
import { MLR, SECTIONS, STEPS, mapleLeafRag, noteLabel, type Section, type Step } from './tutorial';
import { TURCA, TURCA_SECTIONS, TURCA_STEPS, allaTurca, turcaNoteLabel } from './turca';

export type CourseMeta = {
  title: string;
  composer: string;
  year: string;
  grade: string;
  syllabus: string;
  list: string;
  edition: string;
  /** how the key reads in a sentence: "A minor", "Ab major" */
  keyLabel: string;
  time: string;
  beatsPerBar: number;
  bars: number;
  performanceBpm: number;
  recording: string;
};

export type Course = {
  id: string;
  meta: CourseMeta;
  sections: Section[];
  steps: Step[];
  build: () => Piece;
  noteLabel: (midi: number) => string;
  /** progress is kept per piece, so switching courses starts clean */
  storageKey: string;
};

export const MLR_COURSE: Course = {
  id: 'maple-leaf-rag',
  meta: {
    title: MLR.title,
    composer: MLR.composer,
    year: MLR.year,
    grade: MLR.grade,
    syllabus: MLR.syllabus,
    list: MLR.list,
    edition: MLR.edition,
    keyLabel: `${MLR.key} major`,
    time: MLR.time,
    beatsPerBar: MLR.beatsPerBar,
    bars: MLR.bars,
    performanceBpm: MLR.performanceBpm,
    recording: MLR.recording,
  },
  sections: SECTIONS,
  steps: STEPS,
  build: mapleLeafRag,
  noteLabel,
  storageKey: 'mlr-tutorial-progress',
};

export const TURCA_COURSE: Course = {
  id: 'alla-turca',
  meta: {
    title: TURCA.title,
    composer: TURCA.composer,
    year: TURCA.year,
    grade: TURCA.grade,
    syllabus: TURCA.syllabus,
    list: TURCA.list,
    edition: TURCA.edition,
    keyLabel: TURCA.keyLabel,
    time: TURCA.time,
    beatsPerBar: TURCA.beatsPerBar,
    bars: TURCA.bars,
    performanceBpm: TURCA.performanceBpm,
    recording: TURCA.recording,
  },
  sections: TURCA_SECTIONS,
  steps: TURCA_STEPS,
  build: allaTurca,
  noteLabel: turcaNoteLabel,
  storageKey: 'turca-tutorial-progress',
};

const BY_ID: Record<string, Course> = {
  [MLR_COURSE.id]: MLR_COURSE,
  [TURCA_COURSE.id]: TURCA_COURSE,
};

/** The course behind a card, or null while its notes are still missing. */
export function courseFor(id: string): Course | null {
  return BY_ID[id] ?? null;
}
