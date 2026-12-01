import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../lib/audio';
import { buildSequence, fingersFor, type Hand, type Piece } from '../lib/model';

type Options = { bpm: number; hands: 'both' | Hand; barByBar: boolean; loopBar: boolean };

export type ActiveKeys = Map<number, { hand: Hand; finger?: number }>;

/**
 * The playback clock: schedules a whole sequence on the audio clock, then
 * follows it with requestAnimationFrame so the UI can light up the right bar,
 * the right notes and the right keys.
 */
export function usePlayback(piece: Piece, opts: Options) {
  const [playing, setPlaying] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);
  const [activeIds, setActiveIds] = useState<Set<string>>(() => new Set());
  const [activeMidis, setActiveMidis] = useState<ActiveKeys>(() => new Map());

  const seq = useMemo(
    () => buildSequence(piece, { bpm: opts.bpm, hands: opts.hands, barByBar: opts.barByBar }),
    [piece, opts.bpm, opts.hands, opts.barByBar],
  );

  const noteIndex = useMemo(
    () =>
      piece.measures.map((m) => {
        const fl = fingersFor(m.notes, 'L');
        const fr = fingersFor(m.notes, 'R');
        const map = new Map<string, { hand: Hand; finger?: number }>();
        for (const n of m.notes) map.set(n.id, { hand: n.hand, finger: (n.hand === 'R' ? fr : fl)[n.id] });
        return map;
      }),
    [piece],
  );

  const seqRef = useRef(seq);
  const loopRef = useRef(opts.loopBar);
  const indexRef = useRef(noteIndex);
  seqRef.current = seq;
  loopRef.current = opts.loopBar;
  indexRef.current = noteIndex;

  const frame = useRef(0);
  const playingRef = useRef(false);
  const audioStart = useRef(0);
  const seqOffset = useRef(0);
  const lastIds = useRef('');
  const lastBar = useRef(0);

  const stop = useCallback(() => {
    playingRef.current = false;
    cancelAnimationFrame(frame.current);
    engine.stopAll();
    setPlaying(false);
    setActiveIds(new Set());
    setActiveMidis(new Map());
    lastIds.current = '';
  }, []);

  const start = useCallback(
    (bar: number) => {
      const s = seqRef.current;
      const barIndex = Math.max(0, Math.min(s.starts.length - 1, bar));
      const from = s.starts[barIndex] ?? 0;
      engine.stopAll();
      const base = engine.play(s.events, from);
      audioStart.current = base;
      seqOffset.current = from;
      playingRef.current = true;
      lastBar.current = barIndex;
      setPlaying(true);
      setCurrentBar(barIndex);
      cancelAnimationFrame(frame.current);

      const tick = () => {
        if (!playingRef.current) return;
        const live = seqRef.current;
        const t = seqOffset.current + (engine.now() - audioStart.current);
        const scopeEnd = loopRef.current ? live.ends[barIndex] ?? live.total : live.total;

        if (t >= scopeEnd) {
          if (loopRef.current) {
            start(barIndex);
            return;
          }
          stop();
          return;
        }

        let b = barIndex;
        for (let i = live.starts.length - 1; i >= 0; i--) {
          if (t >= live.starts[i]) {
            b = i;
            break;
          }
        }
        if (b !== lastBar.current) {
          lastBar.current = b;
          setCurrentBar(b);
        }

        const ids = new Set<string>();
        const midis: ActiveKeys = new Map();
        for (const ev of live.events) {
          if (t >= ev.time - 0.02 && t <= ev.time + ev.duration) {
            ids.add(ev.noteId);
            const hit = indexRef.current[ev.measure]?.get(ev.noteId);
            midis.set(ev.midi, { hand: ev.hand, finger: hit?.finger });
          }
        }
        const key = [...ids].sort().join(',');
        if (key !== lastIds.current) {
          lastIds.current = key;
          setActiveIds(ids);
          setActiveMidis(midis);
        }
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [stop],
  );

  useEffect(() => () => stop(), [stop]);

  // stop cleanly whenever the music or the playback settings change
  const signature = `${piece.measures.length}|${opts.bpm}|${opts.hands}|${opts.barByBar}|${opts.loopBar}|${piece.measures
    .map((m) => m.notes.map((n) => `${n.id}${n.midi}${n.beat}`).join('.'))
    .join('|')}`;

  useEffect(() => {
    stop();
  }, [signature, stop]);

  const goToBar = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(seqRef.current.starts.length - 1, index));
      setCurrentBar(clamped);
      if (playingRef.current) start(clamped);
    },
    [start],
  );

  return { playing, currentBar, goToBar, activeIds, activeMidis, start, stop };
}
