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
import type { Piece } from './model';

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

/**
 * Wrap one or more recognised pages in the same course shape the built-in
 * pieces use. Bars run straight on from page to page, so four photographs
 * become one piece rather than four.
 */
export function photoCourse(pages: OmrResult[], name: string): Course {
  const measures = pages.flatMap((p) => p.piece.measures);
  const bars = measures.length;

  /* One misread page shouldn't set the metre or the key of a whole piece: take
     what most of the pages agree on. */
  const mode = <T,>(values: T[], fallback: T): T => {
    const counts = new Map<T, number>();
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
    let best = fallback;
    let bestCount = 0;
    for (const [value, count] of counts) {
      if (count > bestCount) {
        best = value;
        bestCount = count;
      }
    }
    return best;
  };

  const beatsPerBar = mode(pages.map((p) => p.piece.beatsPerBar), 4);
  const key = mode(pages.map((p) => p.piece.key), pages[0]?.piece.key ?? 'C');

  /* Progress is keyed by what the score actually contains, so ticks from one
     photographed piece never appear on the next one. */
  const totalNotes = measures.reduce((n, m) => n + m.notes.length, 0);
  let hash = 0;
  for (const m of measures) {
    for (const n of m.notes) hash = (Math.imul(hash, 31) + n.midi * 17 + Math.round(n.beat * 4)) | 0;
  }
  const id = `photo-${bars}b${totalNotes}n${(hash >>> 0).toString(36)}`;

  const piece: Piece = { title: name, source: 'photo', key, beatsPerBar, measures };

  const staffs = pages.reduce((n, p) => n + p.stats.staffs, 0);
  const noteheads = pages.reduce((n, p) => n + p.stats.noteheads, 0);
  const confidence = pages.length ? pages.reduce((n, p) => n + p.confidence, 0) / pages.length : 0;

  const sections: Section[] = [];
  const steps: Step[] = [];

  for (let from = 1; from <= bars; from += CHUNK) {
    const to = Math.min(bars, from + CHUNK - 1);
    const sectionId = `${id}-${from}`;
    const label = `Bars ${from}–${to}`;

    /* a page with one staff has nothing for the other hand; don't offer an empty step */
    const within = measures.slice(from - 1, to);
    const hasLeft = within.some((m) => m.notes.some((n) => n.hand === 'L'));
    const hasRight = within.some((m) => m.notes.some((n) => n.hand === 'R'));

    sections.push({
      id: sectionId,
      name: label,
      from,
      to,
      tip: `Bars ${from}–${to} as the reader found them. Check the accidentals and any note it left out against your own copy before you commit them to memory — a photographed page is a starting point, not an edition.`,
      left:
        'Start with the lower staff alone at a slow tempo. If a bass note is missing, fill it in from your copy rather than playing round it.',
      right:
        'Then the upper staff alone, watching which finger lands where. The fingers here are a suggestion; the keys are the ones the reader found.',
    });

    if (hasLeft) {
      steps.push({
        id: `${sectionId}-left`,
        sectionId,
        title: 'Left hand alone',
        from,
        to,
        hand: 'L',
        bpm: 60,
        brief: `Bars ${from}–${to}, lower staff only. Slow enough to see every key. Where the reader missed a bass note, add it from your copy rather than skipping the beat.`,
      });
    }
    if (hasRight) {
      steps.push({
        id: `${sectionId}-right`,
        sectionId,
        title: 'Right hand alone',
        from,
        to,
        hand: 'R',
        bpm: 60,
        brief: `Bars ${from}–${to}, upper staff only. Find the shape of the line before the left hand joins it; the notes are the reader's, the fingers are yours to choose.`,
      });
    }
    steps.push({
      id: `${sectionId}-both`,
      sectionId,
      title: 'Both hands',
      from,
      to,
      hand: 'both',
      bpm: 72,
      brief: `Bars ${from}–${to}, hands together. Loop them until the shape is in your hands, then take the tempo up a notch. Anything that looks wrong is the reader guessing — your copy wins.`,
    });
  }

  const meta: CourseMeta = {
    title: name,
    composer: 'Read from your own copy',
    year: 'photo',
    grade: 'Your score',
    syllabus: 'read in the browser',
    list: `${bars} bar${bars === 1 ? '' : 's'}${pages.length > 1 ? ` · ${pages.length} pages` : ''}`,
    edition: `${staffs} staves · ${noteheads} noteheads · ${Math.round(confidence * 100)}% confident`,
    keyLabel: key,
    time: `${beatsPerBar}/4`,
    beatsPerBar,
    bars,
    performanceBpm: 72,
    recording: 'set your own',
    recordingLabel: 'no reference recording —',
  };

  return {
    id,
    meta,
    sections,
    steps,
    build: () => piece,
    noteLabel: labelFor(key),
    storageKey: `${id}-progress`,
  };
}
