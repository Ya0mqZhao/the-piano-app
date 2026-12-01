export type Hand = 'L' | 'R';

export type KeyName =
  | 'C' | 'G' | 'D' | 'A' | 'E' | 'B' | 'F#' | 'C#'
  | 'F' | 'Bb' | 'Eb' | 'Ab' | 'Db' | 'Gb';

export const KEYS: KeyName[] = [
  'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb',
];

const KEY_SIG: Record<KeyName, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7,
  F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6,
};

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_SEMIS = [0, 2, 4, 5, 7, 9, 11];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];

export const DURATIONS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];

export const DURATION_LABEL: Record<string, string> = {
  '4': 'whole',
  '3': 'dotted half',
  '2': 'half',
  '1.5': 'dotted quarter',
  '1': 'quarter',
  '0.75': 'dotted eighth',
  '0.5': 'eighth',
  '0.25': 'sixteenth',
};

export const DURATION_GLYPH: Record<string, string> = {
  '4': '𝅝',
  '3': '𝅗𝅥.',
  '2': '𝅗𝅥',
  '1.5': '♩.',
  '1': '♩',
  '0.75': '♪.',
  '0.5': '♪',
  '0.25': '𝅘𝅥𝅯',
};

export const HAND_LABEL: Record<Hand, string> = { L: 'left hand', R: 'right hand' };
export const HAND_SHORT: Record<Hand, string> = { L: 'L', R: 'R' };

let idCounter = 0;
export function newId(prefix = 'n'): string {
  idCounter += 1;
  return `${prefix}${idCounter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function diatonicToMidi(d: number, accidental = 0): number {
  const octave = Math.floor(d / 7);
  const letter = ((d % 7) + 7) % 7;
  return 12 * (octave + 1) + LETTER_SEMIS[letter] + accidental;
}

const PC_TO_DIATONIC: Record<number, [number, -1 | 0 | 1]> = {
  0: [0, 0], 1: [0, 1], 2: [1, 0], 3: [2, -1], 4: [2, 0], 5: [3, 0],
  6: [3, 1], 7: [4, 0], 8: [5, -1], 9: [5, 0], 10: [6, -1], 11: [6, 0],
};

export function midiToDiatonic(midi: number): { diatonic: number; accidental: -1 | 0 | 1 } {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const [letter, accidental] = PC_TO_DIATONIC[pc];
  return { diatonic: octave * 7 + letter, accidental };
}

export function midiToName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][pc];
  return `${name}${octave}`;
}

export function isBlackKey(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
}

export function accidentalForDiatonic(d: number, key: KeyName): -1 | 0 | 1 {
  const letter = ((d % 7) + 7) % 7;
  const sig = KEY_SIG[key] ?? 0;
  if (sig > 0) return SHARP_ORDER.indexOf(letter) < sig ? 1 : 0;
  if (sig < 0) return FLAT_ORDER.indexOf(letter) < -sig ? -1 : 0;
  return 0;
}
