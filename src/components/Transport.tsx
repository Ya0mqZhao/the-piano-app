import type { Hand } from '../lib/model';
import type { SoundMode } from './usePlayback';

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
  /** the bars a loop would repeat: a hand-picked range, or the whole step */
  loopFrom: number;
  loopTo: number;
  /** true when those bars are a selection rather than the step's own range */
  hasSelection: boolean;
  onClearSelection: () => void;
  countIn: boolean;
  setCountIn: (value: boolean) => void;
  sound: SoundMode;
  setSound: (value: SoundMode) => void;
  currentBar: number;
  to: number;
  onStepBar: (delta: number) => void;
};

const SOUNDS: Array<{ id: SoundMode; label: string }> = [
  { id: 'notes', label: 'notes' },
  { id: 'notes+click', label: 'notes + click' },
  { id: 'click', label: 'click only' },
];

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
  loopFrom,
  loopTo,
  hasSelection,
  onClearSelection,
  countIn,
  setCountIn,
  sound,
  setSound,
  currentBar,
  to,
  onStepBar,
}: Props) {
  return (
    <div className="transport">
      <div className="transport-row">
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
      </div>

      <div className="transport-row">
        <button
          type="button"
          className={`chip-toggle ${loop ? 'is-on' : ''}`}
          onClick={() => setLoop(!loop)}
          aria-pressed={loop}
          title={
            hasSelection
              ? 'Repeat the bars you dragged in the score, with the bar before them as a lead-in'
              : 'Repeat this step’s bars'
          }
        >
          loop bars {loopFrom}–{loopTo}
        </button>

        {hasSelection && (
          <button type="button" className="chip-clear" onClick={onClearSelection}>
            use whole step
          </button>
        )}

        <button
          type="button"
          className={`chip-toggle ${countIn ? 'is-on' : ''}`}
          onClick={() => setCountIn(!countIn)}
          aria-pressed={countIn}
          title="One bar of clicks before the music starts"
        >
          count-in
        </button>

        <div className="segmented" role="group" aria-label="sound">
          {SOUNDS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={sound === s.id ? 'is-active' : ''}
              onClick={() => setSound(s.id)}
              title={s.id === 'click' ? 'Clicks only, so you can play the notes yourself' : undefined}
            >
              {s.label}
            </button>
          ))}
        </div>

        <span className="transport-note">
          {sound === 'click' ? 'the notes are silent — play them yourself' : 'drag bars in the score to loop just those'}
        </span>
      </div>
    </div>
  );
}
