import type { Hand } from '../lib/model';

type Props = {
  playing: boolean;
  onToggle: () => void;
  bpm: number;
  setBpm: (value: number) => void;
  /** the tempo this step is aiming at */
  targetBpm: number;
  hands: 'both' | Hand;
  setHands: (value: 'both' | Hand) => void;
  loop: boolean;
  setLoop: (value: boolean) => void;
  currentBar: number;
  from: number;
  to: number;
  onStepBar: (delta: number) => void;
};

export function Transport({
  playing,
  onToggle,
  bpm,
  setBpm,
  targetBpm,
  hands,
  setHands,
  loop,
  setLoop,
  currentBar,
  from,
  to,
  onStepBar,
}: Props) {
  return (
    <div className="transport">
      <button type="button" className={`play-btn ${playing ? 'is-playing' : ''}`} onClick={onToggle}>
        {playing ? <span className="stop-icon" /> : <span className="play-icon" />}
        {playing ? 'Stop' : 'Play'}
      </button>

      <div className="bar-nav">
        <button type="button" onClick={() => onStepBar(-1)} aria-label="previous bar">
          ‹
        </button>
        <span>
          bar {currentBar + 1} <em>of {to}</em>
        </span>
        <button type="button" onClick={() => onStepBar(1)} aria-label="next bar">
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
          max={132}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          aria-label="tempo"
        />
        <em className="tempo-target">goal {targetBpm}</em>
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
        className={`chip-toggle ${loop ? 'is-on' : ''}`}
        onClick={() => setLoop(!loop)}
        aria-pressed={loop}
      >
        loop bars {from}–{to}
      </button>
    </div>
  );
}
