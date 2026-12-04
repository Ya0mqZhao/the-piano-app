import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../lib/audio';
import { pieceRange, type Hand, type Note } from '../lib/model';
import { MLR, SECTIONS, STEPS, mapleLeafRag, noteLabel, sectionOf } from '../lib/tutorial';
import { Keyboard, type HandSpan } from './Keyboard';
import { ScoreStrip } from './ScoreStrip';
import { Transport } from './Transport';
import { usePlayback } from './usePlayback';

const STORAGE_KEY = 'mlr-tutorial-progress';
const SECTION_MARKS = SECTIONS.map((s) => ({ name: s.name, from: s.from, to: s.to }));

function loadDone(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function Tutorial({ onRestart }: { onRestart: () => void }) {
  const piece = useMemo(() => mapleLeafRag(), []);
  const [stepIndex, setStepIndex] = useState(0);
  const [done, setDone] = useState<Set<string>>(() => loadDone());
  const step = STEPS[Math.min(stepIndex, STEPS.length - 1)];
  const section = sectionOf(step);

  const [bpm, setBpm] = useState(step.bpm);
  const [hands, setHands] = useState<'both' | Hand>(step.hand);
  const [loop, setLoop] = useState(true);

  const { playing, currentBar, goToBar, activeIds, activeMidis, start, stop, getBeat } = usePlayback(piece, {
    bpm,
    hands,
    loopFrom: loop ? step.from : null,
    loopTo: loop ? step.to : null,
  });

  const range = useMemo(() => pieceRange(piece), [piece]);

  const spans = useMemo<HandSpan[]>(() => {
    const measure = piece.measures[currentBar];
    if (!measure) return [];
    const out: HandSpan[] = [];
    for (const h of ['L', 'R'] as Hand[]) {
      const midis = measure.notes.filter((n) => n.hand === h).map((n) => n.midi);
      if (!midis.length) continue;
      out.push({ hand: h, low: Math.min(...midis), high: Math.max(...midis) });
    }
    return out;
  }, [piece, currentBar]);

  // Moving to a step re-tunes the transport to how that step should be practised.
  useEffect(() => {
    stop();
    setBpm(step.bpm);
    setHands(step.hand);
    goToBar(step.from - 1);
  }, [step.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const markDone = useCallback((id: string) => {
    setDone((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        /* private mode: progress just won't persist */
      }
      return next;
    });
  }, []);

  // Reaching the end of the step's bars counts as having played it.
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (wasPlaying.current && !playing && currentBar >= step.to - 1) markDone(step.id);
    wasPlaying.current = playing;
  }, [playing, currentBar, step.id, step.to, markDone]);

  const hear = useCallback((note: Note) => {
    engine.note(note.midi, engine.now(), 0.9, 0.8);
  }, []);

  const goStep = (delta: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    setStepIndex(next);
  };

  const stepBar = (delta: number) => {
    const next = Math.max(step.from - 1, Math.min(step.to - 1, currentBar + delta));
    goToBar(next);
  };

  const handLabel = hands === 'both' ? 'both hands' : hands === 'L' ? 'left hand only' : 'right hand only';
  const currentNotes = piece.measures[currentBar]?.notes ?? [];
  const readout = currentNotes.length
    ? currentNotes
        .filter((n) => hands === 'both' || n.hand === hands)
        .map((n) => noteLabel(n.midi))
        .join(' ')
    : 'rest';

  return (
    <div className="app">
      <header className="topbar">
        <div className="wordmark">
          the <strong>piano</strong> app
        </div>
        <div className="topbar-actions">
          <span className="source-pill tutorial">
            {MLR.grade} · {MLR.list}
          </span>
          <button type="button" className="ghost-btn" onClick={onRestart}>
            About this tutorial
          </button>
        </div>
      </header>

      <section className="piece-head">
        <span className="grade-pill">
          {MLR.grade} · {MLR.syllabus} · {MLR.list}
        </span>
        <h1>{MLR.title}</h1>
        <p className="piece-byline">
          {MLR.composer} · {MLR.year} · {MLR.key} major · {MLR.time} · target {MLR.performanceBpm} bpm (ABRSM recording{' '}
          {MLR.recording})
        </p>
        <p className="piece-source">Exam edition: {MLR.edition}</p>
      </section>

      <div className="tutorial-grid">
        <aside className="steps-panel">
          <div className="steps-head">
            <strong>Your route</strong>
            <span>
              {done.size}/{STEPS.length} done
            </span>
          </div>
          <div className="progress-track">
            <div style={{ width: `${(done.size / STEPS.length) * 100}%` }} />
          </div>

          <ol className="step-list">
            {STEPS.map((s, i) => {
              const showGroup = i === 0 || STEPS[i - 1].sectionId !== s.sectionId;
              const group = sectionOf(s);
              return (
                <li key={s.id}>
                  {showGroup && <div className="step-group">{group ? group.name : 'The whole piece'}</div>}
                  <button
                    type="button"
                    className={`step-row ${i === stepIndex ? 'is-active' : ''} ${done.has(s.id) ? 'is-done' : ''}`}
                    onClick={() => setStepIndex(i)}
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

        <div className="tutorial-main">
          <section className="panel">
            <div className="step-head">
              <div>
                <p className="step-kicker">
                  Step {stepIndex + 1} of {STEPS.length} · {section ? section.name : 'The whole piece'}
                </p>
                <h2>{step.title}</h2>
                <p className="step-range">
                  bars {step.from}–{step.to} · {handLabel} · start at {step.bpm} bpm
                </p>
              </div>
              <div className="step-nav">
                <button type="button" className="ghost-btn" onClick={() => goStep(-1)} disabled={stepIndex === 0}>
                  Back
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => goStep(1)}
                  disabled={stepIndex === STEPS.length - 1}
                >
                  Next step
                </button>
              </div>
            </div>

            <p className="step-brief">{step.brief}</p>
            {section && <p className="section-tip">{section.tip}</p>}

            <ScoreStrip
              piece={piece}
              currentBar={currentBar}
              activeIds={activeIds}
              playing={playing}
              getBeat={getBeat}
              hand={hands}
              from={step.from}
              to={step.to}
              sections={SECTION_MARKS}
              onSelectBar={goToBar}
              onHearNote={hear}
            />
          </section>

          <section className="panel practice-panel">
            <Transport
              playing={playing}
              onToggle={() => (playing ? stop() : start(currentBar))}
              bpm={bpm}
              setBpm={setBpm}
              targetBpm={step.bpm}
              hands={hands}
              setHands={setHands}
              loop={loop}
              setLoop={setLoop}
              currentBar={currentBar}
              from={step.from}
              to={step.to}
              onStepBar={stepBar}
            />

            <div className="now-playing">
              <span className={`dot ${playing ? 'is-live' : ''}`} />
              <span>
                bar {currentBar + 1}: {readout}
              </span>
            </div>

            <Keyboard
              low={range.low}
              high={range.high}
              active={activeMidis}
              spans={spans}
              onPress={(midi) => engine.note(midi, engine.now(), 0.9, 0.7)}
            />

            <div className="legend">
              <span className="legend-item">
                <i className="swatch R" /> right hand
              </span>
              <span className="legend-item">
                <i className="swatch L" /> left hand
              </span>
              <span className="legend-hint">
                the number on a key is the finger the line expects · click any key to hear it
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
