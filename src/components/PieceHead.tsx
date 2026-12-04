import type { CourseMeta } from '../lib/courses';

export function PieceHead({ meta }: { meta: CourseMeta }) {
  return (
    <section className="piece-head">
      <span className="grade-pill">
        {meta.grade} · {meta.syllabus} · {meta.list}
      </span>
      <h1>{meta.title}</h1>
      <p className="piece-byline">
        {meta.composer} · {meta.year} · {meta.keyLabel} · {meta.time} · target {meta.performanceBpm} bpm (
        {meta.recordingLabel ?? 'ABRSM recording'} {meta.recording})
      </p>
      <p className="piece-source">
        {meta.editionLabel ?? 'Exam edition'}: {meta.edition}
      </p>
    </section>
  );
}
