import { engine } from '../lib/audio';
import type { Hand, Piece } from '../lib/model';
import type { Step } from '../lib/tutorial';
import { Keyboard, type HandSpan } from './Keyboard';
import { Transport } from './Transport';
import type { SoundMode } from './usePlayback';

export function PracticePanel({
  step,
  playing,
  countingIn,
  onToggle,
  bpm,
  setBpm,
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
  onStepBar,
  readout,
  piece,
  range,
  spans,
  activeMidis,
  noteLabel,
  wholeKeys,
  setWholeKeys,
}: {
  step: Step;
  playing: boolean;
  countingIn: boolean;
  onToggle: () => void;
  bpm: number;
  setBpm: (bpm: number) => void;
  hands: 'both' | Hand;
  setHands: (hands: 'both' | Hand) => void;
  loop: boolean;
  setLoop: (loop: boolean) => void;
  loopFrom: number;
  loopTo: number;
  hasSelection: boolean;
  onClearSelection: () => void;
  countIn: boolean;
  setCountIn: (countIn: boolean) => void;
  sound: SoundMode;
  setSound: (sound: SoundMode) => void;
  currentBar: number;
  onStepBar: (delta: number) => void;
  readout: string;
  piece: Piece;
  range: { low: number; high: number };
  spans: HandSpan[];
  activeMidis: Map<number, { hand: Hand; finger?: number }>;
  noteLabel: (midi: number) => string;
  wholeKeys: boolean;
  setWholeKeys: (whole: boolean) => void;
}) {
  return (
    <section className="panel practice-panel">
      <Transport
        playing={playing}
        onToggle={onToggle}
        bpm={bpm}
        setBpm={setBpm}
        targetBpm={step.bpm}
        hands={hands}
        setHands={setHands}
        loop={loop}
        setLoop={setLoop}
        loopFrom={loopFrom}
        loopTo={loopTo}
        hasSelection={hasSelection}
        onClearSelection={onClearSelection}
        countIn={countIn}
        setCountIn={setCountIn}
        sound={sound}
        setSound={setSound}
        currentBar={currentBar}
        to={step.to}
        onStepBar={onStepBar}
      />

      <div className="now-playing">
        <span className={`dot ${playing ? 'is-live' : ''} ${countingIn ? 'is-counting' : ''}`} />
        {countingIn ? <span className="counting">count-in</span> : null}
        <span className="now-bar">bar {currentBar + 1}</span>
        <span className={`now-notes ${readout === 'rest' ? 'is-rest' : ''}`}>{readout}</span>
      </div>

      <Keyboard
        low={range.low}
        high={range.high}
        active={activeMidis}
        spans={spans}
        onPress={(midi: number) => engine.note(midi, engine.now(), 0.9, 0.7)}
        noteLabel={noteLabel}
      />

      <div className="legend">
        <span className="legend-item">
          <i className="swatch R" /> right hand
        </span>
        <span className="legend-item">
          <i className="swatch L" /> left hand
        </span>
        <span className="legend-hint">
          the number on a key is the finger the line expects · click any key to hear it
        </span>
        <button
          type="button"
          className={`chip-toggle ${wholeKeys ? 'is-on' : ''}`}
          onClick={() => setWholeKeys(!wholeKeys)}
          aria-pressed={wholeKeys}
          title={
            wholeKeys
              ? 'Zoom back in to just the keys this step uses'
              : 'Show every key the whole piece uses; the keys get narrower'
          }
        >
          {wholeKeys ? 'whole range' : 'step range'}
        </button>
      </div>
    </section>
  );
}
