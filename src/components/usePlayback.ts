import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../lib/audio';
import { buildSequence, fingersFor, type Hand, type Piece } from '../lib/model';

type Options = {
  bpm: number;
  hands: 'both' | Hand;
  /** 1-based inclusive bar range to repeat. Both null plays through to the end. */
  loopFrom: number | null;
  loopTo: number | null;
};

export type ActiveKeys = Map<number, { hand: Hand; finger?: number }>;

/**
 * The playback clock: the whole sequence is scheduled on the audio clock, then
 * followed with requestAnimationFrame so the UI can light up the right bar,
 * the right notes and the right keys.
 */
export function usePlayback(piece: Piece, opts: Options) {
  const [playing, setPlaying] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);
  const [activeIds, setActiveIds] = useState<Set<string>>(() => new Set());
  const [activeMidis, setActiveMidis] = useState<ActiveKeys>(() => new Map());

  const seq = useMemo(
    () => buildSequence(piece, { bpm: opts.bpm, hands: opts.hands, barByBar: false }),
    [piece, opts.bpm, opts.hands],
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
  const loopFromRef = useRef(opts.loopFrom);
  const loopToRef = useRef(opts.loopTo);
  const indexRef = useRef(noteIndex);
  seqRef.current = seq;
  loopFromRef.current = opts.loopFrom;
  loopToRef.current = opts.loopTo;
  indexRef.current = noteIndex;

  const frame = useRef(0);
  const playingRef = useRef(false);
  const audioStart = useRef(0);
  const seqOffset = useRef(0);
  const lastIds = useRef('');
  const lastBar = useRef(0);
  const bpbRef = useRef(piece.beatsPerBar);
  const bpmRef = useRef(opts.bpm);
  const startRef = useRef<(bar: number) => void>(() => {});
  bpbRef.current = piece.beatsPerBar;
  bpmRef.current = opts.bpm;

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
        const loopFrom = loopFromRef.current;
        const loopTo = loopToRef.current;
        const scopeEnd = loopTo != null ? live.ends[loopTo - 1] ?? live.total : live.total;

        if (t >= scopeEnd) {
          if (loopFrom != null) {
            startRef.current(Math.max(0, loopFrom - 1));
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
        // the schedule starts a lookahead early, so right after a loop restart t
        // sits a hair before the loop's first bar: show that bar, not the one before
        if (loopFrom != null && b < loopFrom - 1) b = loopFrom - 1;
        if (b !== lastBar.current) {
          lastBar.current = b;
          setCurrentBar(b);
        }

        const ids = new Set<string>();
        const midis: ActiveKeys = new Map();
        for (const ev of live.events) {
          if (t >= ev.time - 0.02 && t <= ev.time + Math.max(ev.duration, 0.18)) {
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

  startRef.current = start;

  useEffect(() => () => stop(), [stop]);

  // stop cleanly whenever the music or the playback settings change
  const signature = `${piece.measures.length}|${opts.bpm}|${opts.hands}|${opts.loopFrom}|${opts.loopTo}`;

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

  /**
   * Continuous position in beats, read straight from the audio clock so the
   * playhead can follow it without re-rendering on every frame.
   */
  const getBeat = useCallback(() => {
    const live = seqRef.current;
    const bar = lastBar.current;
    const bpb = bpbRef.current;
    if (!playingRef.current) return bar * bpb;
    const t = seqOffset.current + (engine.now() - audioStart.current);
    const within = Math.max(0, t - (live.starts[bar] ?? 0));
    return bar * bpb + within * (bpmRef.current / 60);
  }, []);

  return { playing, currentBar, goToBar, activeIds, activeMidis, start, stop, getBeat };
}
