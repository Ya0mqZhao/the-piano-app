import { useMemo, useState } from 'react';
import {
  DURATIONS,
  DURATION_GLYPH,
  DURATION_LABEL,
  accidentalForDiatonic,
  diatonicToMidi,
  midiToName,
  shiftDiatonic,
  shiftSemitone,
  type KeyName,
  type Note,
  type Piece,
} from '../lib/model';

type Props = {
  piece: Piece;
  currentBar: number;
  activeIds: Set<string>;
  onSelectBar: (index: number) => void;
  onChangeNote: (bar: number, note: Note) => void;
  onDeleteNote: (bar: number, noteId: string) => void;
  onAddNote: (bar: number, note: Note) => void;
};

export function ScoreStrip({
  piece,
  currentBar,
  activeIds,
  onSelectBar,
  onChangeNote,
  onDeleteNote,
  onAddNote,
}: Props) {
  const [selected, setSelected] = useState<{ bar: number; id: string } | null>(null);

  const lanes = useMemo(() => {
    const set = new Set<number>();
    for (const m of piece.measures) for (const n of m.notes) set.add(n.diatonic);
    const arr = [...set].sort((a, b) => b - a);
    return arr.length ? arr : [28, 29, 30];
  }, [piece]);

  const laneH = Math.max(11, Math.min(18, Math.round(260 / lanes.length)));
  const gridH = lanes.length * laneH;

  const note =
    selected != null
      ? piece.measures[selected.bar]?.notes.find((n) => n.id === selected.id) ?? null
      : null;

  const patch = (next: Note) => {
    if (selected) onChangeNote(selected.bar, next);
  };

  return (
    <div className="score">
      <div className="score-strip">
        {piece.measures.map((measure, bar) => (
          <div
            key={bar}
            className={`bar-card ${bar === currentBar ? 'is-current' : ''}`}
            onClick={() => onSelectBar(bar)}
          >
            <div className="bar-head">
              <span className="bar-number">bar {bar + 1}</span>
              <span className="bar-count">
                {measure.notes.length ? `${measure.notes.length} notes` : 'empty'}
              </span>
            </div>

            <div
              className="bar-grid"
              style={{ height: `${gridH}px` }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const rx = (e.clientX - rect.left) / rect.width;
                const ry = (e.clientY - rect.top) / rect.height;
                const beat = Math.max(0, Math.min(piece.beatsPerBar - 1, Math.floor(rx * piece.beatsPerBar * 2) / 2));
                const lane = Math.max(0, Math.min(lanes.length - 1, Math.floor(ry * lanes.length)));
                const diatonic = lanes[lane];
                const accidental = accidentalForDiatonic(diatonic, piece.key as KeyName);
                onAddNote(bar, {
                  id: `add-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  diatonic,
                  accidental,
                  midi: diatonicToMidi(diatonic, accidental),
                  duration: 1,
                  beat,
                  hand: 'R',
                  accidentalLocked: accidental !== 0,
                });
              }}
            >
              <div className="bar-beats">
                {Array.from({ length: piece.beatsPerBar }).map((_, i) => (
                  <span key={i} className={`beat-line ${i === 0 ? 'is-first' : ''}`} />
                ))}
              </div>

              {measure.notes.map((n) => {
                const lane = lanes.indexOf(n.diatonic);
                const active = activeIds.has(n.id);
                const isSelected = selected?.bar === bar && selected.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`note-chip ${n.hand} ${active ? 'is-on' : ''} ${isSelected ? 'is-sel' : ''}`}
                    style={{
                      left: `${(n.beat / piece.beatsPerBar) * 100}%`,
                      width: `calc(${Math.min(n.duration, piece.beatsPerBar - n.beat) / piece.beatsPerBar * 100}% - 2px)`,
                      top: `${(lane < 0 ? 0 : lane) * laneH}px`,
                      height: `${laneH - 2}px`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectBar(bar);
                      setSelected({ bar, id: n.id });
                    }}
                  >
                    <span className="note-chip-name">{midiToName(n.midi)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {note && selected ? (
        <div className="inspector">
          <div className="insp-title">
            <strong>{midiToName(note.midi)}</strong>
            <span>
              bar {selected.bar + 1} · beat {note.beat + 1} · {note.hand === 'R' ? 'right' : 'left'} hand
            </span>
          </div>

          <div className="insp-group">
            <span className="insp-label">pitch</span>
            <button type="button" onClick={() => patch(shiftDiatonic(note, -1, piece.key))} title="one step lower">
              ↓
            </button>
            <button type="button" onClick={() => patch(shiftDiatonic(note, 1, piece.key))} title="one step higher">
              ↑
            </button>
            <button type="button" onClick={() => patch(shiftDiatonic(note, -7, piece.key))} title="down an octave">
              −8
            </button>
            <button type="button" onClick={() => patch(shiftDiatonic(note, 7, piece.key))} title="up an octave">
              +8
            </button>
          </div>

          <div className="insp-group">
            <span className="insp-label">tune</span>
            <button type="button" onClick={() => patch(shiftSemitone(note, -1))} title="a semitone lower">
              ♭
            </button>
            <button type="button" onClick={() => patch(shiftSemitone(note, 1))} title="a semitone higher">
              ♯
            </button>
          </div>

          <div className="insp-group insp-durations">
            <span className="insp-label">length</span>
            {DURATIONS.filter((d) => d <= piece.beatsPerBar).map((d) => (
              <button
                key={d}
                type="button"
                className={note.duration === d ? 'is-active' : ''}
                onClick={() => patch({ ...note, duration: d })}
                title={DURATION_LABEL[String(d)]}
              >
                {DURATION_GLYPH[String(d)]}
              </button>
            ))}
          </div>

          <div className="insp-group">
            <span className="insp-label">hand</span>
            <button
              type="button"
              className={note.hand === 'L' ? 'is-active' : ''}
              onClick={() => patch({ ...note, hand: 'L' })}
            >
              L
            </button>
            <button
              type="button"
              className={note.hand === 'R' ? 'is-active' : ''}
              onClick={() => patch({ ...note, hand: 'R' })}
            >
              R
            </button>
          </div>

          <button
            type="button"
            className="insp-delete"
            onClick={() => {
              onDeleteNote(selected.bar, selected.id);
              setSelected(null);
            }}
          >
            delete
          </button>
          <button type="button" className="insp-close" onClick={() => setSelected(null)}>
            done
          </button>
        </div>
      ) : (
        <p className="score-hint">
          Tap a note to fix it, or tap an empty spot in a bar to add one. Bars are read left to right.
        </p>
      )}
    </div>
  );
}
