import type { Hand } from '../lib/model';

type Props = {
  playing: boolean;
  onToggle: () => void;
  bpm: number;
  setBpm: (value: number) => void;
  hands: 'both' | Hand;
  setHands: (value: 'both' | Hand) => void;
  barByBar: boolean;
  setBarByBar: (value: boolean) => void;
  loopBar: boolean;
  setLoopBar: (value: boolean) => void;
  currentBar: number;
  barCount: number;
  onBar: (index: number) => void;
};

export function Transport({
  playing,
  onToggle,
  bpm,
  setBpm,
  hands,
  setHands,
  barByBar,
  setBarByBar,
  loopBar,
  setLoopBar,
  currentBar,
  barCount,
  onBar,
}: Props) {
  return (
    <div className="transport">
      <button type="button" className={`play-btn ${playing ? 'is-playing' : ''}`} onClick={onToggle}>
        {playing ? <span className="stop-icon" /> : <span className="play-icon" />}
        {playing ? 'Stop' : 'Play'}
      </button>

      <div className="bar-nav">
        <button type="button" onClick={() => onBar(currentBar - 1)} aria-label="previous bar">
          ‹
        </button>
        <span>
          bar {currentBar + 1} <em>/ {barCount}</em>
        </span>
        <button type="button" onClick={() => onBar(currentBar + 1)} aria-label="next bar">
          ›
        </button>
      </div>

      <label className="tempo">
        <span>
          {bpm} <em>bpm</em>
        </span>
        <input
          type="range"
          min={30}
          max={160}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          aria-label="tempo"
        />
      </label>

      <div className="segmented" role="group" aria-label="hands">
        {(['both', 'L', 'R'] as const).map((h) => (
          <button
            key={h}
            type="button"
            className={hands === h ? 'is-active' : ''}
            onClick={() => setHands(h)}
          >
            {h === 'both' ? 'both hands' : h === 'L' ? 'left' : 'right'}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`chip-toggle ${barByBar ? 'is-on' : ''}`}
        onClick={() => setBarByBar(!barByBar)}
      >
        bar by bar
      </button>
      <button
        type="button"
        className={`chip-toggle ${loopBar ? 'is-on' : ''}`}
        onClick={() => setLoopBar(!loopBar)}
      >
        loop this bar
      </button>
    </div>
  );
}
