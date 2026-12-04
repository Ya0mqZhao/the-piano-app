import type { Section, Step } from '../lib/tutorial';

export function StepsPanel({
  steps,
  sections,
  stepIndex,
  done,
  onSelect,
}: {
  steps: Step[];
  sections: Section[];
  stepIndex: number;
  done: Set<string>;
  onSelect: (index: number) => void;
}) {
  return (
    <aside className="steps-panel">
      <div className="steps-head">
        <strong>Your route</strong>
        <span>
          {done.size}/{steps.length} done
        </span>
      </div>
      <div className="progress-track">
        <div style={{ width: `${(done.size / steps.length) * 100}%` }} />
      </div>

      <ol className="step-list">
        {steps.map((s, i) => {
          const showGroup = i === 0 || steps[i - 1].sectionId !== s.sectionId;
          const group = sections.find((x) => x.id === s.sectionId) ?? null;
          return (
            <li key={s.id}>
              {showGroup && <div className="step-group">{group ? group.name : 'The whole piece'}</div>}
              <button
                type="button"
                className={`step-row ${i === stepIndex ? 'is-active' : ''} ${done.has(s.id) ? 'is-done' : ''}`}
                onClick={() => onSelect(i)}
              >
                <span className="tick" aria-hidden="true">
                  {done.has(s.id) ? '✓' : i + 1}
                </span>
                <span className="step-label">
                  {s.title}
                  <span className="step-meta">
                    bars {s.from}–{s.to} · {s.hand === 'both' ? 'both hands' : s.hand === 'L' ? 'left' : 'right'} ·{' '}
                    {s.bpm} bpm
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
