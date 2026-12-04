import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine } from '../lib/audio';
import { buildSequence, fingersFor, type Hand, type Piece } from '../lib/model';

/** what the player hears: the notes, the notes with a click, or the click alone */
export type SoundMode = 'notes' | 'notes+click' | 'click';

type Options = {
  bpm: number;
  hands: 'both' | Hand;
  /** 1-based inclusive bar range to repeat. Both null plays without repeating. */
  loopFrom: number | null;
  loopTo: number | null;
  /** the last bar of a single pass — the step's own bars, or the selection's */
  scopeTo: number | null;
  /** when the range is hand-picked, play the bar before it first, to enter in tempo */
  leadIn: boolean;
  /** one bar of clicks before the music starts */
  countIn: boolean;
  sound: SoundMode;
};

export type ActiveKeys = Map<number, { hand: Hand; finger?: number }>;

type StartOpts = { countIn?: boolean; leadIn?: boolean };

/**
 * The playback clock: the whole sequence is scheduled on the audio clock, then
 * followed with requestAnimationFrame so the UI can light up the right bar,
 * the right notes and the right keys. Clicks — count-in and metronome — are
 * scheduled on the same clock, a bar ahead of the notes they belong to.
 */
export function usePlayback(piece: Piece, opts: Options) {
  const [playing, setPlaying] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  /** how many full passes of the current range have been heard */
  const [passes, setPasses] = useState(0);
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
  const scopeToRef = useRef(opts.scopeTo);
  /** audio-clock sequence time where the current pass ends */
  const passEnd = useRef(0);
  const leadInRef = useRef(opts.leadIn);
  const countInRef = useRef(opts.countIn);
  const soundRef = useRef(opts.sound);
  const indexRef = useRef(noteIndex);
  seqRef.current = seq;
  loopFromRef.current = opts.loopFrom;
  loopToRef.current = opts.loopTo;
  scopeToRef.current = opts.scopeTo;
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
  /** audio time the count-in hands over to the music, and how many beats it was */
  const countEnd = useRef(0);
  const countBeatsRef = useRef(0);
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
    setPasses(0);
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
      // already moving in tempo when the loop proper arrives. Only the first
      // pass gets that run-up: a repeat starts on its own first bar.
      const wantLeadIn = o.leadIn ?? leadInRef.current;
      if (loopFrom != null && wantLeadIn && loopFrom > 1 && barIndex === loopFrom - 1) {
        barIndex = loopFrom - 2;
      }

      const from = s.starts[barIndex] ?? 0;
      const countBeats = (o.countIn ?? countInRef.current) ? bpb : 0;
      const sound = soundRef.current;
      // A pass ends with the step's bars (or the hand-picked range), unless it
      // starts past them: then there is nothing left to practise, so it runs on.
      const scopeTo = loopTo ?? scopeToRef.current;
      const scoped = scopeTo != null && barIndex <= scopeTo - 1;
      const until = scoped ? s.ends[scopeTo - 1] ?? s.total : s.total;
      passEnd.current = until;

      engine.stopAll();
      const base = engine.play(s.events, from, { silent: sound === 'click', delay: countBeats * spb, until });
      audioStart.current = base;
      seqOffset.current = from;
      countEnd.current = base;
      countBeatsRef.current = countBeats;

      if (countBeats) {
        for (let i = 0; i < countBeats; i++) engine.tick(base - countBeats * spb + i * spb, i === 0);
      }
      if (sound !== 'notes') {
        const lastClickBar = scoped ? scopeTo! - 1 : s.starts.length - 1;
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
        const scopeEnd = passEnd.current;

        const counting = countBeatsRef.current > 0 && engine.now() < countEnd.current;
        if (counting !== countingRef.current) {
          countingRef.current = counting;
          setCountingIn(counting);
        }

        if (t >= scopeEnd) {
          if (loopFromNow != null) {
            setPasses((n) => n + 1);
            startRef.current(Math.max(0, loopFromNow - 1), { countIn: false, leadIn: false });
            return;
          }
          stop();
          setPasses((n) => n + 1);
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
    if (playingRef.current) startRef.current(lastBar.current, { countIn: false, leadIn: false });
  }, [opts.sound]);

  const goToBar = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(seqRef.current.starts.length - 1, index));
      setCurrentBar(clamped);
      if (playingRef.current) start(clamped, { countIn: false, leadIn: false });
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

  return { playing, countingIn, passes, currentBar, goToBar, activeIds, activeMidis, start, stop, getBeat };
}
