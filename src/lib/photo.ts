/**
 * A photo of the player's own copy, turned into something they can practise.
 *
 * Everything happens in the browser: the image is drawn to a canvas, the
 * recogniser reads it, and the notes exist only in this tab. Nothing is
 * uploaded and nothing is stored anywhere but localStorage.
 */
import type { Course, CourseMeta } from './courses';
import type { Section, Step } from './tutorial';
import { recognizeSheet, type OmrResult } from './omr';

export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

/** Spell notes the way the page's key signature does. */
export function labelFor(key: string): (midi: number) => string {
  const names = key.includes('b') ? FLAT_NAMES : SHARP_NAMES;
  return (midi: number) => `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/** Decode and shrink a photo before the recogniser sees it. */
export async function readImageFile(file: File, maxWidth = 1800): Promise<Pixels> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser can’t read images into a canvas.');

  // photocopies and photos come with grey or coloured paper; flatten to white
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  if ('close' in bitmap) bitmap.close();

  const { data } = ctx.getImageData(0, 0, width, height);
  return { data, width, height };
}

/** Read a page, in the browser, with no network involved. */
export function readPage(pixels: Pixels): OmrResult {
  return recognizeSheet(pixels);
}

const CHUNK = 4;

/** Wrap a recognised page in the same course shape the built-in pieces use. */
export function photoCourse(result: OmrResult, name: string): Course {
  const piece = result.piece;
  const bars = piece.measures.length;

  const sections: Section[] = [];
  const steps: Step[] = [];

  for (let from = 1; from <= bars; from += CHUNK) {
    const to = Math.min(bars, from + CHUNK - 1);
    const id = `photo-${from}`;
    const name = `Bars ${from}–${to}`;

    sections.push({
      id,
      name,
      from,
      to,
      tip: `Bars ${from}–${to} as the reader found them. Check the accidentals and any note it left out against your own copy before you commit them to memory — a photographed page is a starting point, not an edition.`,
      left:
        'Start with the lower staff alone at a slow tempo. If a bass note is missing, fill it in from your copy rather than playing round it.',
      right:
        'Then the upper staff alone, watching which finger lands where. The fingers here are a suggestion; the keys are the ones the reader found.',
    });

    steps.push({
      id: `${id}-both`,
      sectionId: id,
      title: name,
      from,
      to,
      hand: 'both',
      bpm: 72,
      brief: `Bars ${from}–${to}. Loop them until the shape is in your hands, then take the tempo up a notch. Anything that looks wrong is the reader guessing — your copy wins.`,
    });
  }

  const meta: CourseMeta = {
    title: name,
    composer: 'Read from your own copy',
    year: 'photo',
    grade: 'Your score',
    syllabus: 'read in the browser',
    list: `${bars} bar${bars === 1 ? '' : 's'}`,
    edition: `${result.stats.staffs} staves · ${result.stats.noteheads} noteheads · ${Math.round(
      result.confidence * 100,
    )}% confident`,
    keyLabel: piece.key,
    time: `${piece.beatsPerBar}/4`,
    beatsPerBar: piece.beatsPerBar,
    bars,
    performanceBpm: 72,
    recording: 'set your own',
    recordingLabel: 'no reference recording —',
  };

  return {
    id: 'photo',
    meta,
    sections,
    steps,
    build: () => piece,
    noteLabel: labelFor(piece.key),
    storageKey: 'photo-tutorial-progress',
  };
}
