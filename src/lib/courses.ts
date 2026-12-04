import type { Piece } from './model';
import { MLR, SECTIONS, STEPS, mapleLeafRag, noteLabel, type Section, type Step } from './tutorial';
import { TURCA, TURCA_SECTIONS, TURCA_STEPS, allaTurca, turcaNoteLabel } from './turca';
import { REVERIE, REVERIE_SECTIONS, REVERIE_STEPS, reverie, reverieNoteLabel } from './reverie';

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
  /** how the tempo line names its reference recording — "ABRSM recording" by default */
  recordingLabel?: string;
  /** how the source line is introduced — "Exam edition" by default */
  editionLabel?: string;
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

export const REVERIE_COURSE: Course = {
  id: 'reverie',
  meta: {
    title: REVERIE.title,
    composer: REVERIE.composer,
    year: REVERIE.year,
    grade: REVERIE.grade,
    syllabus: REVERIE.syllabus,
    list: REVERIE.list,
    edition: REVERIE.edition,
    editionLabel: 'Source',
    keyLabel: REVERIE.keyLabel,
    time: REVERIE.time,
    beatsPerBar: REVERIE.beatsPerBar,
    bars: REVERIE.bars,
    performanceBpm: REVERIE.performanceBpm,
    recording: REVERIE.recording,
    recordingLabel: 'a typical recording runs',
  },
  sections: REVERIE_SECTIONS,
  steps: REVERIE_STEPS,
  build: reverie,
  noteLabel: reverieNoteLabel,
  storageKey: 'reverie-tutorial-progress',
};

const BY_ID: Record<string, Course> = {
  [MLR_COURSE.id]: MLR_COURSE,
  [TURCA_COURSE.id]: TURCA_COURSE,
  [REVERIE_COURSE.id]: REVERIE_COURSE,
};

/** The course behind a card, or null while its notes are still missing. */
export function courseFor(id: string): Course | null {
  return BY_ID[id] ?? null;
}
