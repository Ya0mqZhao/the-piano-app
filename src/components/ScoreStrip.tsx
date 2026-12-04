import { useEffect, useMemo, useRef } from 'react';
import type { Hand, Note, Piece } from '../lib/model';
import { noteLabel } from '../lib/tutorial';

type SectionMark = { name: string; from: number; to: number };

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
  onSelectBar: (index: number) => void;
  onHearNote: (note: Note) => void;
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
  onSelectBar,
  onHearNote,
}: Props) {
  const headRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rollRef = useRef<HTMLDivElement | null>(null);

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

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = Math.max(0, Math.min(0.9999, (e.clientX - rect.left) / rect.width));
    onSelectBar(Math.floor(rx * bars));
  };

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
              style={{
                height: `${gridH}px`,
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), repeating-linear-gradient(to bottom, rgba(255,255,255,0.03) 0 1px, transparent 1px)',
                backgroundSize: `${100 / totalBeats}% 100%, 100% ${laneH}px`,
              }}
              onClick={seek}
            >
              <div
                className="roll-focus"
                style={{ left: `${((from - 1) / bars) * 100}%`, width: `${((to - from + 1) / bars) * 100}%` }}
              />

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
                  return (
                    <button
                      key={n.id}
                      type="button"
                      tabIndex={-1}
                      className={`note-chip ${n.hand} ${active ? 'is-on' : ''} ${outside ? 'is-out' : ''} ${wrongHand ? 'is-muted' : ''}`}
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
                      <span className="note-chip-name">{hiRes(n)}</span>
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
        Click anywhere in the roll to jump there, or tap a note to hear it. Bars {from}–{to} are the ones in this step.
      </p>
    </div>
  );
}

/** Only label a chip when it is wide enough on screen to read. */
function hiRes(n: Note): string {
  return n.duration >= 1 ? noteLabel(n.midi) : '';
}
