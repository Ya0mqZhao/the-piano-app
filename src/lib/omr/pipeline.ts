/** The whole pipeline: image in, bars of notes out. */
import {
  accidentalForDiatonic,
  diatonicToMidi,
  newId,
  type Hand,
  type KeyName,
  type Measure,
  type Note,
  type Piece,
} from '../model';
import {
  OMR_TUNING,
  clamp,
  median,
  type Img,
  type OmrResult,
  type RawNote,
} from './base';
import {
  binarize,
  buildStaffs,
  clearStaffLines,
  deskew,
  staffBands,
  toGray,
} from './image';
import {
  findBarlines,
} from './symbols';
import {
  readHeads,
} from './heads';
import {
  detectKey,
  diatonicOf,
  markDots,
  pairSystems,
  readGlyphs,
  systemBounds,
} from './glyphs';

export function recognizeSheet(img: Img): OmrResult {
  const warnings: string[] = [];
  const base = toGray(img);
  const { gray, tan } = deskew(base);
  const bin = binarize(gray);
  const w = gray.w;
  const h = gray.h;
  const staffs = buildStaffs(staffBands(bin), w);
  const angle = (Math.atan(tan) * 180) / Math.PI;

  const emptyPiece = (title: string): Piece => ({
    title,
    source: 'photo',
    key: 'C',
    beatsPerBar: 4,
    measures: Array.from({ length: 4 }, () => ({ notes: [] as Note[] })),
  });
  const empty = (confidence: number): OmrResult => ({
    piece: emptyPiece('Untitled sheet'),
    stats: { staffs: staffs.length, systems: 0, noteheads: 0, bars: 4, angle },
    warnings,
    confidence,
  });

  if (staffs.length === 0) {
    warnings.push("We couldn't find a music staff in this photo — fill in the bars by hand below.");
    return empty(0);
  }

  const work = clearStaffLines(bin, staffs);
  const medianSpace = median(staffs.map((s) => s.space));

  // each staff only looks between itself and its neighbours, so a note is
  // never counted twice or given to the wrong hand
  const headsByStaff = staffs.map((staff, i) => {
    const prev = staffs[i - 1];
    const next = staffs[i + 1];
    const top = prev
      ? Math.max(staff.top - staff.space * 5, (prev.bottom + staff.top) / 2)
      : staff.top - staff.space * 5;
    const bottom = next
      ? Math.min(staff.bottom + staff.space * 5, (staff.bottom + next.top) / 2)
      : staff.bottom + staff.space * 5;
    return readHeads(work, staff, top, bottom);
  });

  // bar lines are found with the noteheads in hand, so stems are skipped
  const barlines = staffs.map((s, i) => findBarlines(bin, s, headsByStaff[i]));
  const systems = pairSystems(staffs, barlines);
  const glyphsByStaff = staffs.map((s) => readGlyphs(work, s));

  // Key signature: read once, from the top staff of the first system, and then
  // drop those glyphs so they are not mistaken for accidentals.
  const topStaff = systems.length ? systems[0][0] : 0;
  const keyInfo = detectKey(glyphsByStaff[topStaff], headsByStaff[topStaff], staffs[topStaff]);
  const key = keyInfo.key;

  // key-signature glyphs sit exactly where a sharp or flat would on a note,
  // so drop any "head" found at their x position
  if (keyInfo.used.length) {
    for (let i = 0; i < headsByStaff.length; i++) {
      const reach = staffs[i].space * 1.3;
      headsByStaff[i] = headsByStaff[i].filter(
        (h) => !keyInfo.used.some((x) => Math.abs(x - h.cx) < reach),
      );
    }
  }


  const rawByStaff: RawNote[][] = staffs.map(() => []);
  let headCount = 0;

  for (const system of systems) {
    for (let within = 0; within < system.length; within++) {
      const staffIndex = system[within];
      const staff = staffs[staffIndex];
      const isBass = system.length === 2 && within === 1;
      const hand: Hand = isBass ? 'L' : 'R';
      const heads = headsByStaff[staffIndex];
      headCount += heads.length;
      markDots(work, heads, staff.space);

      const firstHead = heads.length ? Math.min(...heads.map((x) => x.cx)) : staff.x1;
      const glyphs = glyphsByStaff[staffIndex].filter((g) => {
        if (keyInfo.used.some((x) => Math.abs(x - g.cx) < staff.space * 0.7)) return false;
        // clef / time-signature zone at the very start of a system
        return g.cx > firstHead - staff.space * 0.8 || g.cx > staff.x0 + staff.space * 5.2;
      });

      for (const head of heads) {
        const diatonic = diatonicOf(head.cy, staff, isBass);
        if (diatonic < 8 || diatonic > 76) continue;

        let accidental: -1 | 0 | 1 | null = null;
        let bestDist = staff.space * 2.5;
        for (const g of glyphs) {
          if (g.cx >= head.cx) continue;
          if (Math.abs(g.cy - head.cy) > staff.space * 0.9) continue;
          const dist = head.cx - g.cx;
          if (dist < bestDist) {
            bestDist = dist;
            accidental = g.kind;
          }
        }

        rawByStaff[staffIndex].push({
          x: head.cx,
          y: head.cy,
          diatonic,
          duration: head.duration,
          accidental,
          hand,
        });
      }
    }
  }

  if (headCount === 0) {
    warnings.push("We found a staff but couldn't pick out any notes — the photo may be too soft or tilted.");
    return empty(0.1);
  }

  // Group into bars, system by system, in reading order.
  const measureNotes: RawNote[][] = [];
  for (const system of systems) {
    const bounds = systemBounds(system, staffs, barlines);
    for (let b = 0; b < bounds.length - 1; b++) {
      const lo = bounds[b];
      const hi = bounds[b + 1];
      const bar: RawNote[] = [];
      for (const idx of system) {
        for (const n of rawByStaff[idx]) if (n.x >= lo && n.x < hi + 0.001) bar.push(n);
      }
      measureNotes.push(bar);
    }
  }

  // trim blank bars at the very start and end of the page
  while (measureNotes.length && measureNotes[0].length === 0) measureNotes.shift();
  while (measureNotes.length && measureNotes[measureNotes.length - 1].length === 0) measureNotes.pop();
  if (measureNotes.length === 0) measureNotes.push([]);

  const beatsPerBar = inferBeats(measureNotes, medianSpace);
  const measures: Measure[] = measureNotes.map((bar) => toMeasure(bar, beatsPerBar, key, medianSpace));

  const filledBars = measures.filter((m) => m.notes.length > 0).length;
  const barFill = filledBars / measures.length;
  let timed = 0;
  let timedBars = 0;
  for (const m of measures) {
    if (!m.notes.length) continue;
    timedBars++;
    const end = Math.max(...m.notes.map((n) => n.beat + n.duration));
    if (Math.abs(end - beatsPerBar) <= 0.6) timed++;
  }
  const timingFit = timedBars ? timed / timedBars : 0;
  const confidence = clamp(0.55 * barFill + 0.45 * timingFit, 0, 1);

  if (staffs.length === 1) {
    warnings.push('Only one staff found, so every note is given to the right hand. Move notes to the left hand below.');
  }
  if (key !== 'C') warnings.push(`Read the key signature: ${key} major.`);
  if (Math.abs(angle) >= 0.4) warnings.push(`Straightened the page by ${Math.abs(angle).toFixed(1)}°.`);
  if (systems.length > 1) {
    warnings.push(`Read ${systems.length} lines of music across the page (${measures.length} bars).`);
  }
  warnings.push('Check each bar below. Tap a note to change its pitch, length, accidental or hand.');
  warnings.push('Note lengths are read from note shapes (filled, open, beamed, dotted) — the most likely thing to need a tweak.');

  return {
    piece: {
      title: 'Your photo',
      source: 'photo',
      key,
      beatsPerBar,
      measures,
    },
    stats: { staffs: staffs.length, systems: systems.length, noteheads: headCount, bars: measures.length, angle },
    warnings,
    confidence,
  };
}

/** A conservative guess: only switch away from 4/4 on clear evidence. */
function inferBeats(bars: RawNote[][], space: number): number {
  const sums: number[] = [];
  for (const bar of bars) {
    if (!bar.length) continue;
    const groups = chordGroups(bar, space);
    sums.push(groups.reduce((a, g) => a + Math.max(...g.map((n) => n.duration)), 0));
  }
  if (sums.length < 3) return 4;
  const threes = sums.filter((s) => Math.abs(s - 3) < 0.01).length;
  if (threes / sums.length >= 0.7) return 3;
  return 4;
}

function chordGroups(bar: RawNote[], space: number): RawNote[][] {
  const sorted = [...bar].sort((a, b) => a.x - b.x || a.y - b.y);
  const groups: RawNote[][] = [];
  for (const n of sorted) {
    const last = groups[groups.length - 1];
    if (last && n.x - last[0].x <= space * OMR_TUNING.chordGap) last.push(n);
    else groups.push([n]);
  }
  return groups;
}

function toMeasure(bar: RawNote[], beatsPerBar: number, key: KeyName, space: number): Measure {
  const notes: Note[] = [];
  const carried = new Map<number, -1 | 0 | 1>();

  // Each hand is read as its own line of time. A left-hand whole note sits at
  // the same moment as the right hand's first note, so sharing one clock would
  // let it swallow the bar.
  for (const hand of ['R', 'L'] as Hand[]) {
    const mine = bar.filter((n) => n.hand === hand);
    if (!mine.length) continue;
    const groups = chordGroups(mine, space);
    const total = groups.reduce((a, g) => a + Math.max(...g.map((n) => n.duration)), 0);
    const scale = total > beatsPerBar * 1.4 ? beatsPerBar / total : 1;

    let beat = 0;
    for (const group of groups) {
      const duration = Math.max(...group.map((n) => n.duration)) * scale;
      if (beat >= beatsPerBar - 0.01) break;
      const at = beat;
      for (const n of group) {
        const explicit = n.accidental;
        let accidental: -1 | 0 | 1;
        if (explicit != null) {
          accidental = explicit;
          carried.set(n.diatonic, explicit);
        } else if (carried.has(n.diatonic)) {
          accidental = carried.get(n.diatonic) as -1 | 0 | 1;
        } else {
          accidental = accidentalForDiatonic(n.diatonic, key);
        }
        notes.push({
          id: newId(),
          diatonic: n.diatonic,
          accidental,
          accidentalLocked: explicit != null && explicit !== 0,
          midi: diatonicToMidi(n.diatonic, accidental),
          duration: Math.min(Math.max(0.25, duration), beatsPerBar - at),
          beat: at,
          hand,
        });
      }
      beat += duration;
    }
  }
  notes.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  return { notes };
}
