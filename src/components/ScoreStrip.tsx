import { useEffect, useMemo, useRef, useState } from 'react';
import type { Hand, Note, Piece } from '../lib/model';

type SectionMark = { name: string; from: number; to: number };

export type BarRange = { from: number; to: number };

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

  const lanes = useMemo(() => {
    const set = new Set<number>();
    for (const m of piece.measures) for (const n of m.notes) set.add(n.diatonic);
    return [...set].sort((a, b) => b - a);
  }, [piece]);

  const laneH = Math.max(7, Math.min(15, Math.round(380 / Math.max(1, lanes.length))));
  const gridH = lanes.length * laneH;

  const bars = Math.max(1, piece.measures.length);
  const bpb = piece.beatsPerBar;
  const totalBeats = bars * bpb;
  const pct = (beats: number) => `${(beats / totalBeats) * 100}%`;

  // The playhead rides the audio clock, so it crosses the notes as they sound.
  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    if (!playing) {
      el.style.left = pct(currentBar * bpb);
      return;
    }
    let raf = 0;
    const tick = () => {
      const beat = Math.max(0, Math.min(totalBeats, getBeat()));
      el.style.left = pct(beat);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, getBeat, currentBar, bpb, totalBeats]);

  // Keep the bar being practised on screen.
  useEffect(() => {
    const sc = scrollRef.current;
    const roll = rollRef.current;
    if (!sc || !roll) return;
    const barW = roll.clientWidth / bars;
    const target = currentBar * barW - sc.clientWidth / 2 + barW / 2;
    sc.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [currentBar, bars, from]);

  const barAt = (clientX: number) => {
    const el = gridRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const rx = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.floor(rx * bars);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // a note is its own button: tapping it should sound it, not start a drag
    if ((e.target as HTMLElement).closest('.note-chip')) return;
    const bar = barAt(e.clientX);
    down.current = { bar, x: e.clientX, moved: false };
    try {
      gridRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* no active pointer to capture: dragging still works inside the roll */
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
  const hlFrom = highlighted ? Math.min(highlighted.from, highlighted.to) : 0;
  const hlTo = highlighted ? Math.max(highlighted.from, highlighted.to) : 0;

  return (
    <div className="score">
      <div className="roll-wrap" ref={scrollRef}>
        <div className="roll" ref={rollRef} style={{ minWidth: `${Math.max(460, bars * 104)}px` }}>
          <div className="roll-inner">
            <div className="roll-labels">
              {sections.map((s) => (
                <span key={s.name + s.from} className="roll-section-label" style={{ left: `${((s.from - 1) / bars) * 100}%` }}>
                  {s.name}
                </span>
              ))}
            </div>

            <div className="roll-head">
              {piece.measures.map((_, i) => (
                <span
                  key={i}
                  className={`roll-num ${i === currentBar ? 'is-current' : ''} ${i < from - 1 || i > to - 1 ? 'is-out' : ''}`}
                  style={{ left: `${(i / bars) * 100}%` }}
                >
                  {i + 1}
                </span>
              ))}
            </div>

            <div
              className="roll-grid"
              ref={gridRef}
              style={{
                height: `${gridH}px`,
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), repeating-linear-gradient(to bottom, rgba(255,255,255,0.03) 0 1px, transparent 1px)',
                backgroundSize: `${100 / totalBeats}% 100%, 100% ${laneH}px`,
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
            >
              <div
                className="roll-focus"
                style={{ left: `${((from - 1) / bars) * 100}%`, width: `${((to - from + 1) / bars) * 100}%` }}
              />

              {highlighted && (
                <div
                  className={`roll-sel ${drag ? 'is-dragging' : ''}`}
                  style={{ left: `${((hlFrom - 1) / bars) * 100}%`, width: `${((hlTo - hlFrom + 1) / bars) * 100}%` }}
                />
              )}

              {piece.measures.map((_, i) =>
                i === 0 ? null : (
                  <div
                    key={`bar-${i}`}
                    className={`roll-barl ${sections.some((s) => s.from - 1 === i) ? 'is-section' : ''}`}
                    style={{ left: `${(i / bars) * 100}%` }}
                  />
                ),
              )}

              {piece.measures.map((measure, bar) =>
                measure.notes.map((n) => {
                  const lane = lanes.indexOf(n.diatonic);
                  const active = activeIds.has(n.id);
                  const outside = bar < from - 1 || bar > to - 1;
                  const wrongHand = hand !== 'both' && n.hand !== hand;
                  const inSelection = highlighted ? bar + 1 >= hlFrom && bar + 1 <= hlTo : false;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      tabIndex={-1}
                      className={`note-chip ${n.hand} ${active ? 'is-on' : ''} ${outside ? 'is-out' : ''} ${wrongHand ? 'is-muted' : ''} ${inSelection ? 'is-sel' : ''}`}
                      style={{
                        left: pct(bar * bpb + n.beat),
                        width: `calc(${(Math.min(n.duration, bpb - n.beat) / totalBeats) * 100}% - 1px)`,
                        top: `${(lane < 0 ? 0 : lane) * laneH}px`,
                        height: `${Math.max(5, laneH - 2)}px`,
                      }}
                      title={`${noteLabel(n.midi)} · bar ${bar + 1} · beat ${n.beat + 1} · ${n.hand === 'R' ? 'right' : 'left'} hand`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onHearNote(n);
                      }}
                    >
                      <span className="note-chip-name">{n.duration >= 1 ? noteLabel(n.midi) : ''}</span>
                    </button>
                  );
                }),
              )}
            </div>

            <div className="roll-playhead" ref={headRef} style={{ left: pct(currentBar * bpb) }} />
          </div>
        </div>
      </div>

      <p className="score-hint">
        Click the roll to jump to a bar, drag across bars to loop just those, or tap a note to hear it. Bars {from}–{to}{' '}
        are the ones in this step{selection ? `; bars ${Math.min(selection.from, selection.to)}–${Math.max(selection.from, selection.to)} are your selection` : ''}.
      </p>
    </div>
  );
}
