import { useEffect, useMemo, useRef, useState } from 'react';
import type { Hand, Note, Piece } from '../lib/model';

type SectionMark = { name: string; from: number; to: number };

export type BarRange = { from: number; to: number };

export type ScoreScope = 'step' | 'piece';

type Props = {
  piece: Piece;
  currentBar: number;
  activeIds: Set<string>;
  playing: boolean;
  getBeat: () => number;
  /** which hand the current step practises */
  hand: 'both' | Hand;
  /** 1-based inclusive bars of the current step */
  from: number;
  to: number;
  sections: SectionMark[];
  /** bars the player dragged out to loop, if any */
  selection: BarRange | null;
  /** how much of the piece the roll draws: the step's bars, or all of them */
  scope: ScoreScope;
  onScope: (scope: ScoreScope) => void;
  onSelectBar: (index: number) => void;
  onSelectRange: (range: BarRange) => void;
  onHearNote: (note: Note) => void;
  /** the course's own spelling: sharps for Alla Turca, flats for the rag */
  noteLabel: (midi: number) => string;
};

export function ScoreStrip({
  piece,
  currentBar,
  activeIds,
  playing,
  getBeat,
  hand,
  from,
  to,
  sections,
  selection,
  scope,
  onScope,
  onSelectBar,
  onSelectRange,
  onHearNote,
  noteLabel,
}: Props) {
  const headRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rollRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const down = useRef<{ bar: number; x: number; moved: boolean } | null>(null);
  const [drag, setDrag] = useState<BarRange | null>(null);

  const bars = Math.max(1, piece.measures.length);
  const firstBar = scope === 'step' ? Math.max(0, Math.min(bars - 1, from - 1)) : 0;
  const lastBar = scope === 'step' ? Math.max(firstBar, Math.min(bars - 1, to - 1)) : bars - 1;
  const count = lastBar - firstBar + 1;
  const bpb = piece.beatsPerBar;
  const windowBeats = count * bpb;

  // Only the pitches that actually appear in the visible bars get a lane, so a
  // short step does not have to share its height with the whole piece's range.
  const lanes = useMemo(() => {
    const set = new Set<number>();
    for (let b = firstBar; b <= lastBar; b++) {
      for (const n of piece.measures[b]?.notes ?? []) {
        if (hand !== 'both' && n.hand !== hand) continue;
        set.add(n.diatonic);
      }
    }
    if (!set.size) {
      for (let b = firstBar; b <= lastBar; b++) {
        for (const n of piece.measures[b]?.notes ?? []) set.add(n.diatonic);
      }
    }
    return [...set].sort((a, b) => b - a);
  }, [piece, firstBar, lastBar, hand]);

  const laneH = Math.max(
    scope === 'step' ? 10 : 7,
    Math.min(scope === 'step' ? 20 : 15, Math.round(400 / Math.max(1, lanes.length))),
  );
  const gridH = lanes.length * laneH;

  const shownNotes = useMemo(() => {
    let n = 0;
    for (let b = firstBar; b <= lastBar; b++) {
      for (const note of piece.measures[b]?.notes ?? []) if (hand === 'both' || note.hand === hand) n += 1;
    }
    return n;
  }, [piece, firstBar, lastBar, hand]);

  const pct = (beats: number) => `${(Math.max(0, Math.min(windowBeats, beats)) / windowBeats) * 100}%`;
  const position = (bar: number) => `${((bar - firstBar) / count) * 100}%`;

  // The playhead rides the audio clock, so it crosses the notes as they sound.
  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    if (!playing) {
      el.style.left = pct((currentBar - firstBar) * bpb);
      return;
    }
    let raf = 0;
    const tick = () => {
      el.style.left = pct(getBeat() - firstBar * bpb);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, getBeat, currentBar, bpb, firstBar, windowBeats]);

  // Keep the bar being practised on screen.
  useEffect(() => {
    const sc = scrollRef.current;
    const roll = rollRef.current;
    if (!sc || !roll) return;
    const barW = roll.clientWidth / count;
    const target = (currentBar - firstBar) * barW - sc.clientWidth / 2 + barW / 2;
    sc.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [currentBar, count, firstBar, from]);

  const barAt = (clientX: number) => {
    const el = gridRef.current;
    if (!el) return firstBar;
    const rect = el.getBoundingClientRect();
    const rx = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.max(firstBar, Math.min(lastBar, firstBar + Math.floor(rx * count)));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // a note is its own button: tapping it should sound it, not start a drag
    if ((e.target as HTMLElement).closest('.note-chip')) return;
    const bar = barAt(e.clientX);
    down.current = { bar, x: e.clientX, moved: false };
    try {
      gridRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* no active pointer to capture: the drag still works inside the roll */
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = down.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.x) > 4) d.moved = true;
    if (!d.moved) return;
    const bar = barAt(e.clientX);
    setDrag({ from: Math.min(d.bar, bar) + 1, to: Math.max(d.bar, bar) + 1 });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = down.current;
    down.current = null;
    setDrag(null);
    if (!d) return;
    const bar = barAt(e.clientX);
    if (d.moved) onSelectRange({ from: Math.min(d.bar, bar) + 1, to: Math.max(d.bar, bar) + 1 });
    else onSelectBar(bar);
  };

  const onPointerCancel = () => {
    down.current = null;
    setDrag(null);
  };

  const highlighted = drag ?? selection;
  const hlFrom = highlighted ? Math.max(firstBar + 1, Math.min(highlighted.from, highlighted.to)) : 0;
  const hlTo = highlighted ? Math.min(lastBar + 1, Math.max(highlighted.from, highlighted.to)) : 0;
  const focusFrom = Math.max(firstBar + 1, from);
  const focusTo = Math.min(lastBar + 1, to);

  return (
    <div className={`score ${scope === 'step' ? 'is-step' : ''}`}>
      <div className="score-head">
        <div className="segmented" role="group" aria-label="score range">
          <button type="button" className={scope === 'step' ? 'is-active' : ''} onClick={() => onScope('step')}>
            this step
          </button>
          <button type="button" className={scope === 'piece' ? 'is-active' : ''} onClick={() => onScope('piece')}>
            whole piece
          </button>
        </div>
        <span className="score-head-note">
          {hand === 'both' ? `${shownNotes} notes` : `${hand === 'L' ? 'left' : 'right'} hand only`} · bars{' '}
          {firstBar + 1}–{lastBar + 1}
        </span>
      </div>

      <div className="roll-wrap" ref={scrollRef}>
        <div className="roll" ref={rollRef} style={{ minWidth: `${Math.max(460, count * (scope === 'step' ? 120 : 96))}px` }}>
          <div className="roll-inner">
            <div className="roll-labels">
              {sections
                .filter((s) => s.from - 1 >= firstBar && s.from - 1 <= lastBar)
                .map((s) => (
                  <span key={s.name + s.from} className="roll-section-label" style={{ left: position(s.from - 1) }}>
                    {s.name}
                  </span>
                ))}
            </div>

            <div className="roll-head">
              {piece.measures.map((_, i) =>
                i < firstBar || i > lastBar ? null : (
                  <span
                    key={i}
                    className={`roll-num ${i === currentBar ? 'is-current' : ''} ${
                      i < from - 1 || i > to - 1 ? 'is-out' : ''
                    }`}
                    style={{ left: position(i) }}
                  >
                    {i + 1}
                  </span>
                ),
              )}
            </div>

            <div
              className="roll-grid"
              ref={gridRef}
              style={{
                height: `${gridH}px`,
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), repeating-linear-gradient(to bottom, rgba(255,255,255,0.03) 0 1px, transparent 1px)',
                backgroundSize: `${100 / windowBeats}% 100%, 100% ${laneH}px`,
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
            >
              {focusTo >= focusFrom && (
                <div
                  className="roll-focus"
                  style={{ left: position(focusFrom - 1), width: `${((focusTo - focusFrom + 1) / count) * 100}%` }}
                />
              )}

              {highlighted && hlTo >= hlFrom && (
                <div
                  className={`roll-sel ${drag ? 'is-dragging' : ''}`}
                  style={{ left: position(hlFrom - 1), width: `${((hlTo - hlFrom + 1) / count) * 100}%` }}
                />
              )}

              {piece.measures.map((_, i) =>
                i <= firstBar || i > lastBar ? null : (
                  <div
                    key={`bar-${i}`}
                    className={`roll-barl ${sections.some((s) => s.from - 1 === i) ? 'is-section' : ''}`}
                    style={{ left: position(i) }}
                  />
                ),
              )}

              {Array.from({ length: count }, (_, offset) => firstBar + offset).map((bar) =>
                (piece.measures[bar]?.notes ?? []).map((n) => {
                  // one hand at a time is the whole method: the other hand's notes
                  // are simply not drawn, which is most of the clutter gone
                  if (hand !== 'both' && n.hand !== hand) return null;
                  const lane = lanes.indexOf(n.diatonic);
                  const active = activeIds.has(n.id);
                  const outside = bar < from - 1 || bar > to - 1;
                  const inSelection = highlighted ? bar + 1 >= hlFrom && bar + 1 <= hlTo : false;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      tabIndex={-1}
                      className={`note-chip ${n.hand} ${active ? 'is-on' : ''} ${outside ? 'is-out' : ''} ${
                        inSelection ? 'is-sel' : ''
                      }`}
                      style={{
                        left: pct((bar - firstBar) * bpb + n.beat),
                        width: `calc(${(Math.min(n.duration, bpb - n.beat) / windowBeats) * 100}% - 1px)`,
                        top: `${(lane < 0 ? 0 : lane) * laneH}px`,
                        height: `${Math.max(scope === 'step' ? 7 : 5, laneH - 2)}px`,
                      }}
                      title={`${noteLabel(n.midi)} · bar ${bar + 1} · beat ${n.beat + 1} · ${n.hand === 'R' ? 'right' : 'left'} hand`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onHearNote(n);
                      }}
                    >
                      <span className="note-chip-name">
                        {scope === 'step' || n.duration >= 1 ? noteLabel(n.midi) : ''}
                      </span>
                    </button>
                  );
                }),
              )}
            </div>

            <div className="roll-playhead" ref={headRef} style={{ left: pct((currentBar - firstBar) * bpb) }} />
          </div>
        </div>
      </div>

      <p className="score-hint">
        {scope === 'step' ? 'This step only.' : 'The whole piece.'} Click a bar to jump there, drag across bars to loop
        just those, or tap a note to hear it.
        {hand === 'both'
          ? ''
          : ` The ${hand === 'L' ? 'right' : 'left'} hand is hidden while you practise the other — switch to both hands to see it.`}
        {selection
          ? ` Looping bars ${Math.min(selection.from, selection.to)}–${Math.max(selection.from, selection.to)}.`
          : ''}
      </p>
    </div>
  );
}
