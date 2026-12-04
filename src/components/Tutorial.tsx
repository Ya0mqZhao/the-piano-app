import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../lib/audio';
import { pieceRange, type Hand, type Note } from '../lib/model';
import type { Course } from '../lib/courses';
import { PieceHead } from './PieceHead';
import { PracticePanel } from './PracticePanel';
import { ScoreStrip, type BarRange } from './ScoreStrip';
import { StepHead } from './StepHead';
import { StepsPanel } from './StepsPanel';
import { TopBar } from './TopBar';
import { usePlayback, type SoundMode } from './usePlayback';
import type { HandSpan } from './Keyboard';

function loadDone(storageKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function Tutorial({ course, onRestart }: { course: Course; onRestart: () => void }) {
  const { meta, sections, steps, noteLabel } = course;
  const piece = useMemo(() => course.build(), [course]);
  const sectionMarks = useMemo(
    () => sections.map((s) => ({ name: s.name, from: s.from, to: s.to })),
    [sections],
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [done, setDone] = useState<Set<string>>(() => loadDone(course.storageKey));
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const section = sections.find((s) => s.id === step.sectionId) ?? null;

  const [bpm, setBpm] = useState(step.bpm);
  const [hands, setHands] = useState<'both' | Hand>(step.hand);
  const [loop, setLoop] = useState(true);
  /** bars dragged out in the score, which take the place of the step's range */
  const [selection, setSelection] = useState<BarRange | null>(null);
  const [countIn, setCountIn] = useState(true);
  const [sound, setSound] = useState<SoundMode>('notes');

  const loopFrom = selection ? Math.min(selection.from, selection.to) : step.from;
  const loopTo = selection ? Math.max(selection.from, selection.to) : step.to;

  const { playing, countingIn, passes, currentBar, goToBar, activeIds, activeMidis, start, stop, getBeat } = usePlayback(
    piece,
    {
      bpm,
      hands,
      loopFrom: loop ? loopFrom : null,
      loopTo: loop ? loopTo : null,
      scopeTo: loopTo,
      leadIn: selection !== null,
      countIn,
      sound,
    },
  );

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
    setSelection(null);
    goToBar(step.from - 1);
  }, [step.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const markDone = useCallback(
    (id: string) => {
      setDone((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        try {
          localStorage.setItem(course.storageKey, JSON.stringify([...next]));
        } catch {
          /* private mode: progress just won't persist */
        }
        return next;
      });
    },
    [course.storageKey],
  );

  // A full pass of the step's bars counts as having played it — the loop wraps
  // rather than stopping, so waiting for playback to end would never tick it.
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (passes > 0 || (wasPlaying.current && !playing && currentBar >= step.to - 1)) markDone(step.id);
    wasPlaying.current = playing;
  }, [passes, playing, currentBar, step.id, step.to, markDone]);

  const hear = useCallback((note: Note) => {
    engine.note(note.midi, engine.now(), 0.9, 0.8);
  }, []);

  const goStep = (delta: number) => {
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    setStepIndex(next);
  };

  const stepBar = (delta: number) => {
    const next = Math.max(step.from - 1, Math.min(step.to - 1, currentBar + delta));
    goToBar(next);
  };

  const selectRange = (r: BarRange) => {
    setSelection(r);
    goToBar(r.from - 1);
  };

  const clearSelection = () => {
    setSelection(null);
    goToBar(step.from - 1);
  };

  const handLabel = hands === 'both' ? 'both hands' : hands === 'L' ? 'left hand only' : 'right hand only';
  /* the bar can hold notes while the chosen hand has none — that is a rest too */
  const currentNotes = (piece.measures[currentBar]?.notes ?? []).filter(
    (n) => hands === 'both' || n.hand === hands,
  );
  const readout = currentNotes.length ? currentNotes.map((n) => noteLabel(n.midi)).join(' ') : 'rest';

  return (
    <div className="app">
      <TopBar pill={`${meta.grade} · ${meta.list}`} onRestart={onRestart} />

      <PieceHead meta={meta} />

      <div className="tutorial-grid">
        <StepsPanel steps={steps} sections={sections} stepIndex={stepIndex} done={done} onSelect={setStepIndex} />

        <div className="tutorial-main">
          <section className="panel">
            <StepHead
              step={step}
              section={section}
              stepIndex={stepIndex}
              stepCount={steps.length}
              handLabel={handLabel}
              onBack={() => goStep(-1)}
              onNext={() => goStep(1)}
            />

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
              sections={sectionMarks}
              selection={selection}
              onSelectBar={goToBar}
              onSelectRange={selectRange}
              onHearNote={hear}
              noteLabel={noteLabel}
            />
          </section>

          <PracticePanel
            step={step}
            playing={playing}
            countingIn={countingIn}
            onToggle={() => (playing ? stop() : start(currentBar))}
            bpm={bpm}
            setBpm={setBpm}
            hands={hands}
            setHands={setHands}
            loop={loop}
            setLoop={setLoop}
            loopFrom={loopFrom}
            loopTo={loopTo}
            hasSelection={selection !== null}
            onClearSelection={clearSelection}
            countIn={countIn}
            setCountIn={setCountIn}
            sound={sound}
            setSound={setSound}
            currentBar={currentBar}
            onStepBar={stepBar}
            readout={readout}
            piece={piece}
            range={range}
            spans={spans}
            activeMidis={activeMidis}
            noteLabel={noteLabel}
          />
        </div>
      </div>
    </div>
  );
}
