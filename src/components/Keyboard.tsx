import { useEffect, useRef } from 'react';
import { isBlackKey, midiToName, type Hand } from '../lib/model';

export type HandSpan = { hand: Hand; low: number; high: number };

type Props = {
  low: number;
  high: number;
  active: Map<number, { hand: Hand; finger?: number }>;
  spans: HandSpan[];
  onPress: (midi: number) => void;
  /** the course's own spelling, so a flat key stays a flat */
  noteLabel: (midi: number) => string;
};

export function whiteKeysInRange(low: number, high: number): number[] {
  const out: number[] = [];
  for (let m = low; m <= high; m++) if (!isBlackKey(m)) out.push(m);
  return out;
}

function whiteIndexBelow(midi: number, index: Map<number, number>): number {
  let m = midi;
  while (m > 0 && !index.has(m)) m -= 1;
  return index.get(m) ?? 0;
}

export function Keyboard({ low, high, active, spans, onPress, noteLabel }: Props) {
  const whites = whiteKeysInRange(low, high);
  const index = new Map<number, number>();
  whites.forEach((m, i) => index.set(m, i));
  const whiteW = 100 / whites.length;
  const blackW = whiteW * 0.62;
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // A key never gets narrower than this; when the range is too wide for the
  // panel the keyboard scrolls, following whatever is sounding (or, at rest,
  // the hands' span in this bar) so the keys in use stay on screen.
  const keyMin = 34;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const whitesNow = whiteKeysInRange(low, high);
    const idx = new Map<number, number>();
    whitesNow.forEach((m, i) => idx.set(m, i));
    const busy = [...active.keys()];
    const wanted = busy.length
      ? { from: whiteIndexBelow(Math.min(...busy), idx), to: whiteIndexBelow(Math.max(...busy), idx) }
      : spans.length
        ? {
            from: whiteIndexBelow(Math.min(...spans.map((s) => s.low)), idx),
            to: whiteIndexBelow(Math.max(...spans.map((s) => s.high)), idx),
          }
        : null;
    if (!wanted) return;
    const keyW = el.scrollWidth / whitesNow.length;
    const left = wanted.from * keyW;
    const right = (wanted.to + 1) * keyW;
    if (left >= el.scrollLeft + 8 && right <= el.scrollLeft + el.clientWidth - 8) return;
    const target = (left + right) / 2 - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: busy.length ? 'smooth' : 'auto' });
  }, [active, spans, low, high]);

  const blacks: number[] = [];
  for (let m = low; m <= high; m++) if (isBlackKey(m)) blacks.push(m);

  return (
    <div className="keyboard">
      <div className="keyboard-scroll" ref={scrollRef}>
        <div className="keyboard-inner" style={{ minWidth: `${whites.length * keyMin}px` }}>
          <div className="hand-rail" aria-hidden="true">
            {spans.map((span) => {
              const from = whiteIndexBelow(span.low, index);
              const to = whiteIndexBelow(span.high, index);
              const left = from * whiteW;
              const width = Math.max(1, to - from + 1) * whiteW;
              return (
                <div
                  key={span.hand}
                  className={`span-brace ${span.hand}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                >
                  <span className="span-label">
                    {span.hand === 'L' ? 'left hand' : 'right hand'} · {noteLabel(span.low)}–{noteLabel(span.high)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="keys">
            {whites.map((midi) => {
              const hit = active.get(midi);
              const name = noteLabel(midi);
              const isC = ((midi % 12) + 12) % 12 === 0;
              return (
                <button
                  key={midi}
                  type="button"
                  className={`key white ${hit ? `on ${hit.hand}` : ''}`}
                  style={{ width: `${whiteW}%` }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onPress(midi);
                  }}
                  aria-label={midiToName(midi)}
                  title={name}
                >
                  {hit && (
                    <span className={`key-badge ${hit.hand}`}>
                      {hit.hand}
                      {hit.finger ? <em>{hit.finger}</em> : null}
                    </span>
                  )}
                  <span className={isC ? 'key-name is-c' : 'key-name'}>{name}</span>
                </button>
              );
            })}

            {blacks.map((midi) => {
              const hit = active.get(midi);
              const priorWhite = midi - 1;
              const left = (whiteIndexBelow(priorWhite, index) + 1) * whiteW - blackW / 2;
              return (
                <button
                  key={midi}
                  type="button"
                  className={`key black ${hit ? `on ${hit.hand}` : ''}`}
                  style={{ left: `${left}%`, width: `${blackW}%` }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onPress(midi);
                  }}
                  aria-label={noteLabel(midi)}
                >
                  {hit && (
                    <span className={`key-badge ${hit.hand}`}>
                      {hit.hand}
                      {hit.finger ? <em>{hit.finger}</em> : null}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
