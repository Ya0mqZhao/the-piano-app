import type { PlayEvent } from './model';

/**
 * A small additive-synthesis piano. No samples to download: six partials per
 * note with a short hammer transient and per-partial decay, which reads as a
 * piano without shipping megabytes of audio.
 */
export class PianoEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private active: Array<{ osc: OscillatorNode[]; gain: GainNode; start: number; end: number }> = [];
  /** scheduled metronome/count-in clicks, so Stop can silence ones still to come */
  private clicks: OscillatorNode[] = [];

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 3;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Schedule one note. `when` and `dur` are in AudioContext seconds. */
  note(midi: number, when: number, dur: number, velocity = 0.75): void {
    const ctx = this.ensure();
    const t = Math.max(when, ctx.currentTime);
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.master!);

    const partials = [
      { n: 1, a: 1.0, d: 2.4 },
      { n: 2, a: 0.42, d: 1.5 },
      { n: 3, a: 0.21, d: 1.0 },
      { n: 4, a: 0.12, d: 0.7 },
      { n: 5, a: 0.07, d: 0.5 },
      { n: 6, a: 0.04, d: 0.38 },
    ];

    // darker high end as we go up the keyboard, like a real instrument
    const brightness = Math.max(0.35, Math.min(1, 1.15 - (midi - 48) / 90));
    const oscs: OscillatorNode[] = [];

    for (const p of partials) {
      if (p.n > 2 && brightness < 0.5 && p.n > 3) continue;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * p.n * (1 + 0.00035 * p.n * p.n);
      const g = ctx.createGain();
      const peak = p.a * 0.16 * brightness * velocity;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1 + p.d * (1.7 - Math.min(0.8, (midi - 40) / 90)));
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + dur + 2.6);
      oscs.push(osc);
    }

    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(1, t + 0.008);
    out.gain.setValueAtTime(1, t + Math.max(0.02, dur));
    out.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur) + 0.35);

    // keep every scheduled note reachable until it has finished, so Stop can
    // silence a loop's leftovers instead of only the most recent few
    this.active.push({ osc: oscs, gain: out, start: t, end: t + Math.max(0.05, dur) + 0.6 });
    if (this.active.length > 400) {
      const now = ctx.currentTime;
      this.active = this.active.filter((a) => a.end > now);
    }
  }

  /**
   * Play a pre-built note list, starting `from` seconds into the sequence and
   * stopping at `until` — a loop pass only ever queues its own bars.
   * `delay` pushes the music later on the audio clock so a count-in can run
   * first; `silent` schedules nothing, so the click can play on its own.
   * Returns the audio-clock time that sequence time `from` corresponds to.
   */
  play(events: PlayEvent[], from = 0, opts: { silent?: boolean; delay?: number; until?: number } = {}): number {
    const ctx = this.ensure();
    const base = ctx.currentTime + 0.08 + Math.max(0, opts.delay ?? 0);
    if (opts.silent) return base;
    const until = opts.until ?? Infinity;
    for (const ev of events) {
      if (ev.time + ev.duration < from - 0.02) continue;
      if (ev.time >= until) continue;
      const offset = Math.max(0, ev.time - from);
      this.note(ev.midi, base + offset, ev.duration, ev.hand === 'L' ? 0.62 : 0.78);
    }
    return base;
  }

  /** A short click: the count-in and the metronome, accented on the downbeat. */
  tick(when: number, accent = false): void {
    const ctx = this.ensure();
    const t = Math.max(when, ctx.currentTime);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = accent ? 1600 : 1150;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(accent ? 0.17 : 0.09, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(g);
    g.connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.12);
    this.clicks.push(osc);
    if (this.clicks.length > 600) this.clicks.splice(0, this.clicks.length - 600);
  }

  stopAll(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const c of this.clicks) {
      try {
        c.stop(t);
      } catch {
        /* already stopped */
      }
    }
    this.clicks = [];
    for (const a of this.active) {
      try {
        a.gain.gain.cancelScheduledValues(t);
        a.gain.gain.setTargetAtTime(0, t, 0.02);
        for (const o of a.osc) {
          try {
            o.stop(t + 0.12);
          } catch {
            /* already stopped */
          }
        }
      } catch {
        /* node already gone */
      }
    }
    this.active = [];
  }
}

export const engine = new PianoEngine();
