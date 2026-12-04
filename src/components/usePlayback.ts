import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../lib/audio';
import { buildSequence, fingersFor, type Hand, type Piece } from '../lib/model';

/** what the player hears: the notes, the notes with a click, or the click alone */
export type SoundMode = 'notes' | 'notes+click' | 'click';

type Options = {
  bpm: number;
  hands: 'both' | Hand;
  /** 1-based inclusive bar range to repeat. Both null plays through to the end. */
  loopFrom: number | null;
  loopTo: number | null;
  /** when the range is hand-picked, play the bar before it first, to enter in tempo */
  leadIn: boolean;
  /** one bar of clicks before the music starts */
  countIn: boolean;
  sound: SoundMode;
};

export type ActiveKeys = Map<number, { hand: Hand; finger?: number }>;

type StartOpts = { countIn?: boolean };

/**
 * The playback clock: the whole sequence is scheduled on the audio clock, then
 * followed with requestAnimationFrame so the UI can light up the right bar,
 * the right notes and the right keys. Clicks — count-in and metronome — are
 * scheduled on that same clock, so they land with the notes and not near them.
 */
export function usePlayback(piece: Piece, opts: Options) {
  const [playing, setPlaying] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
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
  const leadInRef = useRef(opts.leadIn);
  const countInRef = useRef(opts.countIn);
  const soundRef = useRef(opts.sound);
  const indexRef = useRef(noteIndex);
  seqRef.current = seq;
  loopFromRef.current = opts.loopFrom;
  loopToRef.current = opts.loopTo;
  leadInRef.current = opts.leadIn;
  countInRef.current = opts.countIn;
  soundRef.current = opts.sound;
  indexRef.current = noteIndex;

  const frame = useRef(0);
  const playingRef = useRef(false);
  const countingRef = useRef(false);
  const audioStart = useRef(0);
  const seqOffset = useRef(0);
  const lastIds = useRef('');
  const lastBar = useRef(0);
  const bpbRef = useRef(piece.beatsPerBar);
  const bpmRef = useRef(opts.bpm);
  const startRef = useRef<(bar: number, o?: StartOpts) => void>(() => {});
  bpbRef.current = piece.beatsPerBar;
  bpmRef.current = opts.bpm;

  const stop = useCallback(() => {
    playingRef.current = false;
    countingRef.current = false;
    cancelAnimationFrame(frame.current);
    engine.stopAll();
    setPlaying(false);
    setCountingIn(false);
    setActiveIds(new Set());
    setActiveMidis(new Map());
    lastIds.current = '';
  }, []);

  const start = useCallback(
    (bar: number, o: StartOpts = {}) => {
      const s = seqRef.current;
      const bpb = bpbRef.current;
      const bpm = bpmRef.current;
      const spb = 60 / Math.max(20, bpm);
      const loopFrom = loopFromRef.current;
      const loopTo = loopToRef.current;

      let barIndex = Math.max(0, Math.min(s.starts.length - 1, bar));
      // A hand-picked range is entered with the bar before it, so the hands are
      // already moving in tempo when the loop proper arrives.
      if (loopFrom != null && leadInRef.current && loopFrom > 1 && barIndex === loopFrom - 1) {
        barIndex = loopFrom - 2;
      }

      const from = s.starts[barIndex] ?? 0;
      const countBeats = (o.countIn ?? countInRef.current) ? bpb : 0;
      const sound = soundRef.current;

      engine.stopAll();
      const base = engine.play(s.events, from, { silent: sound === 'click', delay: countBeats * spb });
      audioStart.current = base;
      seqOffset.current = from;

      if (countBeats) {
        for (let i = 0; i < countBeats; i++) engine.tick(base - countBeats * spb + i * spb, i === 0);
      }
      if (sound !== 'notes') {
        const lastClickBar = loopTo != null ? loopTo - 1 : s.starts.length - 1;
        for (let b = barIndex; b <= lastClickBar; b++) {
          const barStart = base + ((s.starts[b] ?? 0) - from);
          for (let i = 0; i < bpb; i++) engine.tick(barStart + i * spb, i === 0);
        }
      }

      playingRef.current = true;
      countingRef.current = countBeats > 0;
      lastBar.current = barIndex;
      setPlaying(true);
      setCountingIn(countBeats > 0);
      setCurrentBar(barIndex);
      cancelAnimationFrame(frame.current);

      const tick = () => {
        if (!playingRef.current) return;
        const live = seqRef.current;
        const t = seqOffset.current + (engine.now() - audioStart.current);
        const loopFromNow = loopFromRef.current;
        const loopToNow = loopToRef.current;
        const scopeEnd = loopToNow != null ? live.ends[loopToNow - 1] ?? live.total : live.total;

        const counting = t < seqOffset.current - 0.001;
        if (counting !== countingRef.current) {
          countingRef.current = counting;
          setCountingIn(counting);
        }

        if (t >= scopeEnd) {
          if (loopFromNow != null) {
            startRef.current(Math.max(0, loopFromNow - 1), { countIn: false });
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
        // the schedule starts a lookahead early, so right after a restart t sits
        // a hair before the pass's first bar: show that bar, not the one before
        if (b < barIndex) b = barIndex;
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

  // switching the click on or off mid-run restarts the pass where it stands,
  // rather than dropping the player back to silence
  useEffect(() => {
    if (playingRef.current) startRef.current(lastBar.current, { countIn: false });
  }, [opts.sound]);

  const goToBar = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(seqRef.current.starts.length - 1, index));
      setCurrentBar(clamped);
      if (playingRef.current) start(clamped, { countIn: false });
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

  return { playing, countingIn, currentBar, goToBar, activeIds, activeMidis, start, stop, getBeat };
}
