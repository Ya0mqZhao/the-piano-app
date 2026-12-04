import type { Section, Step } from '../lib/tutorial';

export function StepHead({
  step,
  section,
  stepIndex,
  stepCount,
  handLabel,
  onBack,
  onNext,
}: {
  step: Step;
  section: Section | null;
  stepIndex: number;
  stepCount: number;
  handLabel: string;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="step-head">
      <div>
        <p className="step-kicker">
          Step {stepIndex + 1} of {stepCount} · {section ? section.name : 'The whole piece'}
        </p>
        <h2>{step.title}</h2>
        <p className="step-range">
          bars {step.from}–{step.to} · {handLabel} · start at {step.bpm} bpm
        </p>
      </div>
      <div className="step-nav">
        <button type="button" className="ghost-btn" onClick={onBack} disabled={stepIndex === 0}>
          Back
        </button>
        <button type="button" className="primary-btn" onClick={onNext} disabled={stepIndex === stepCount - 1}>
          Next step
        </button>
      </div>
    </div>
  );
}
