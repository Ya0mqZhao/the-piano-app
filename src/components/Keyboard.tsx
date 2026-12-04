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

  const blacks: number[] = [];
  for (let m = low; m <= high; m++) if (isBlackKey(m)) blacks.push(m);

  return (
    <div className="keyboard">
      <div className="hand-rail" aria-hidden="true">
        {spans.map((span) => {
          const from = whiteIndexBelow(span.low, index);
          const to = whiteIndexBelow(span.high, index);
          const left = from * whiteW;
          const width = Math.max(1, to - from + 1) * whiteW;
          return (
            <div key={span.hand} className={`span-brace ${span.hand}`} style={{ left: `${left}%`, width: `${width}%` }}>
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
          const name = midiToName(midi);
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
              aria-label={name}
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
  );
}
