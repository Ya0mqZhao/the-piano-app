import { useCallback, useEffect, useMemo, useState } from 'react';
import { engine } from '../lib/audio';
import {
  KEYS,
  accidentalForDiatonic,
  diatonicToMidi,
  midiToName,
  pieceRange,
  type Hand,
  type KeyName,
  type Note,
  type Piece,
} from '../lib/model';
import { Keyboard, type HandSpan } from './Keyboard';
import { ScoreStrip } from './ScoreStrip';
import { Transport } from './Transport';
import { usePlayback } from './usePlayback';

type Props = {
  piece: Piece;
  meta: { warnings: string[]; confidence: number; stats?: { staffs: number; noteheads: number; bars: number } };
  setPiece: (update: (p: Piece) => Piece) => void;
  onNewPhoto: () => void;
};

const COMPUTER_KEYS: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
  k: 12, o: 13, l: 14, p: 15, ';': 16,
};

export function Practice({ piece, meta, setPiece, onNewPhoto }: Props) {
  const [bpm, setBpm] = useState(66);
  const [hands, setHands] = useState<'both' | Hand>('both');
  const [barByBar, setBarByBar] = useState(true);
  const [loopBar, setLoopBar] = useState(false);
  const [pressed, setPressed] = useState<Map<number, Hand>>(new Map());
  const [showWarnings, setShowWarnings] = useState(meta.warnings.length > 0);

  const { playing, currentBar, goToBar, activeIds, activeMidis, start, stop } = usePlayback(piece, {
    bpm,
    hands,
    barByBar,
    loopBar,
  });

  const range = useMemo(() => pieceRange(piece), [piece]);

  const spans = useMemo<HandSpan[]>(() => {
    const measure = piece.measures[currentBar];
    if (!measure) return [];
    const out: HandSpan[] = [];
    for (const hand of ['L', 'R'] as Hand[]) {
      const midis = measure.notes.filter((n) => n.hand === hand).map((n) => n.midi);
      if (!midis.length) continue;
      out.push({ hand, low: Math.min(...midis), high: Math.max(...midis) });
    }
    return out;
  }, [piece, currentBar]);

  const flash = useCallback((midi: number, hand: Hand) => {
    engine.note(midi, engine.now(), 1.1, 0.7);
    setPressed((prev) => new Map(prev).set(midi, hand));
    window.setTimeout(() => {
      setPressed((prev) => {
        if (!prev.has(midi)) return prev;
        const next = new Map(prev);
        next.delete(midi);
        return next;
      });
    }, 240);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const offset = COMPUTER_KEYS[e.key.toLowerCase()];
      if (offset == null) return;
      e.preventDefault();
      flash(60 + offset, 'R');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flash]);

  const shown = useMemo(() => {
    const map = new Map(activeMidis);
    for (const [midi, hand] of pressed) if (!map.has(midi)) map.set(midi, { hand });
    return map;
  }, [activeMidis, pressed]);

  const withMeasures = (update: (notes: Note[], index: number) => Note[]) => {
    stop();
    setPiece((p) => ({
      ...p,
      measures: p.measures.map((m, i) => ({ notes: update(m.notes, i) })),
    }));
  };

  const changeNote = (bar: number, note: Note) =>
    withMeasures((notes, i) => (i === bar ? notes.map((n) => (n.id === note.id ? note : n)) : notes));

  const addNote = (bar: number, note: Note) =>
    withMeasures((notes, i) =>
      i === bar ? [...notes.filter((n) => !(n.beat === note.beat && n.midi === note.midi)), note] : notes,
    );

  const deleteNote = (bar: number, id: string) =>
    withMeasures((notes, i) => (i === bar ? notes.filter((n) => n.id !== id) : notes));

  const changeKey = (key: KeyName) => {
    stop();
    setPiece((p) => ({
      ...p,
      key,
      measures: p.measures.map((m) => ({
        notes: m.notes.map((n) => {
          if (n.accidentalLocked) return n;
          const accidental = accidentalForDiatonic(n.diatonic, key);
          return { ...n, accidental, midi: diatonicToMidi(n.diatonic, accidental) };
        }),
      })),
    }));
  };

  const changeBeats = (beats: number) => {
    stop();
    setPiece((p) => ({
      ...p,
      beatsPerBar: beats,
      measures: p.measures.map((m) => ({
        notes: m.notes
          .filter((n) => n.beat < beats)
          .map((n) => ({ ...n, duration: Math.min(n.duration, beats - n.beat) })),
      })),
    }));
  };

  const bar = piece.measures[currentBar];
  const confidence = Math.round(meta.confidence * 100);

  return (
    <div className="app">
      <header className="topbar">
        <div className="wordmark">
          the <strong>piano</strong> app
        </div>
        <div className="topbar-actions">
          <span className={`source-pill ${piece.source}`}>
            {piece.source === 'photo' ? 'from your photo' : 'sample piece'}
          </span>
          <button type="button" className="ghost-btn" onClick={onNewPhoto}>
            New photo
          </button>
        </div>
      </header>

      {showWarnings && meta.warnings.length > 0 && (
        <div className={`banner ${confidence < 40 ? 'warn' : 'info'}`}>
          <div className="banner-body">
            <strong>{piece.source === 'photo' ? 'Read your sheet' : 'Welcome'}</strong>
            <ul>
              {meta.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
          <button type="button" className="banner-close" onClick={() => setShowWarnings(false)} aria-label="dismiss">
            ×
          </button>
        </div>
      )}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="piece-title">{piece.title}</h2>
            <p className="piece-sub">
              {piece.measures.length} bars · {piece.beatsPerBar} beats per bar
              {piece.source === 'photo' && meta.stats ? ` · ${meta.stats.noteheads} notes found` : ''}
            </p>
          </div>

          <div className="meta-controls">
            <label>
              key
              <select value={piece.key} onChange={(e) => changeKey(e.target.value as KeyName)}>
                {KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k} major
                  </option>
                ))}
              </select>
            </label>
            <label>
              time
              <select value={piece.beatsPerBar} onChange={(e) => changeBeats(Number(e.target.value))}>
                <option value={4}>4/4</option>
                <option value={3}>3/4</option>
                <option value={2}>2/4</option>
                <option value={6}>6/8</option>
              </select>
            </label>
          </div>
        </div>

        <ScoreStrip
          piece={piece}
          currentBar={currentBar}
          activeIds={activeIds}
          onSelectBar={goToBar}
          onChangeNote={changeNote}
          onDeleteNote={deleteNote}
          onAddNote={addNote}
        />
      </section>

      <section className="panel practice-panel">
        <Transport
          playing={playing}
          onToggle={() => (playing ? stop() : start(currentBar))}
          bpm={bpm}
          setBpm={setBpm}
          hands={hands}
          setHands={setHands}
          barByBar={barByBar}
          setBarByBar={setBarByBar}
          loopBar={loopBar}
          setLoopBar={setLoopBar}
          currentBar={currentBar}
          barCount={piece.measures.length}
          onBar={goToBar}
        />

        <div className="now-playing">
          <span className={`dot ${playing ? 'is-live' : ''}`} />
          <span>
            {bar && bar.notes.length
              ? `bar ${currentBar + 1}: ${bar.notes.map((n) => midiToName(n.midi)).join(' ')}`
              : 'this bar is empty — tap inside it to add notes'}
          </span>
        </div>

        <Keyboard
          low={range.low}
          high={range.high}
          active={shown}
          spans={spans}
          onPress={(midi) => flash(midi, 'R')}
        />

        <div className="legend">
          <span className="legend-item">
            <i className="swatch R" /> right hand
          </span>
          <span className="legend-item">
            <i className="swatch L" /> left hand
          </span>
          <span className="legend-hint">click the keys, or play along on your computer keyboard (A – ;)</span>
        </div>
      </section>
    </div>
  );
}
