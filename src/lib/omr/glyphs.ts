/** Staves read as music: accidental glyphs, key signature, systems and their bounds. */
import {
  type KeyName,
} from '../model';
import {
  FLAT_KEYS,
  FLAT_ORDER,
  SHARP_KEYS,
  SHARP_ORDER,
  type Bitmap,
  type Glyph,
  type Staff,
} from './base';
import {
  components,
  inkRatio,
} from './symbols';
import {
  type Head,
} from './heads';

export function markDots(work: Bitmap, heads: Head[], space: number): void {
  for (const head of heads) {
    if (head.open && head.duration >= 4) continue;
    const x = head.cx + space * 1.3;
    const y = head.cy;
    const near = heads.some((o) => o !== head && Math.abs(o.cx - x) < space * 1.5 && Math.abs(o.cy - y) < space * 0.9);
    if (near) continue;
    if (inkRatio(work, x, y, space * 0.22, space * 0.22) < 0.55) continue;
    const next = head.duration * 1.5;
    if (next <= 4.01) {
      head.dot = true;
      head.duration = next;
    }
  }
}

/* ------------------------------------------------------------------ */
/* accidentals and key signatures                                      */
/* ------------------------------------------------------------------ */

export function readGlyphs(work: Bitmap, staff: Staff): Glyph[] {
  const s = staff.space;
  const found = components(
    work,
    staff.x0,
    staff.top - s * 3.2,
    staff.x1,
    staff.bottom + s * 3.2,
  );
  const out: Glyph[] = [];
  for (const c of found) {
    if (c.h < s * 1.0 || c.h > s * 2.7) continue;
    if (c.w < s * 0.26 || c.w > s * 1.0) continue;
    if (c.area < 0.16 * c.w * c.h) continue;

    // count vertical strokes inside the glyph
    const strokes: number[] = [];
    let inStroke = false;
    for (let x = c.x0; x <= c.x1; x++) {
      let dark = 0;
      for (let y = c.y0; y <= c.y1; y++) if (work.data[y * work.w + x]) dark++;
      const isStroke = dark >= c.h * 0.55;
      if (isStroke && !inStroke) strokes.push(x);
      inStroke = isStroke;
    }
    if (strokes.length === 0) continue;

    let kind: -1 | 0 | 1;
    if (strokes.length === 1) {
      kind = -1; // flat
    } else {
      // sharp spans its full height with both strokes; a natural is offset
      const band = Math.max(1, Math.round(c.h * 0.16));
      const topDark = (x: number) =>
        work.data[(c.y0 + band / 2) * work.w + Math.round(x)] === 1;
      const botDark = (x: number) =>
        work.data[(c.y1 - band / 2) * work.w + Math.round(x)] === 1;
      const both = topDark(strokes[0]) && topDark(strokes[1]) && botDark(strokes[0]) && botDark(strokes[1]);
      kind = both ? 1 : 0;
    }
    out.push({ cx: c.cx, cy: c.cy, kind });
  }
  return out;
}

export function diatonicOf(cy: number, staff: Staff, isBass: boolean): number {
  const steps = (cy - staff.top) / (staff.space / 2);
  const anchor = isBass ? 26 : 38; // bass top line A3, treble top line F5
  return anchor - Math.round(steps);
}

export function detectKey(glyphs: Glyph[], heads: Head[], staff: Staff): { key: KeyName; used: number[] } {
  const s = staff.space;
  const firstHead = heads.length ? Math.min(...heads.map((h) => h.cx)) : staff.x1;
  const lead = glyphs
    .filter((g) => g.cx < firstHead - s * 0.6 && g.cx > staff.x0 + s * 0.5)
    .sort((a, b) => a.cx - b.cx);
  if (lead.length === 0 || lead.length > 7) return { key: 'C', used: [] };
  const kind = lead[0].kind;
  if (kind === 0 || lead.some((g) => g.kind !== kind)) return { key: 'C', used: [] };

  const order = kind === 1 ? SHARP_ORDER : FLAT_ORDER;
  for (let i = 0; i < lead.length; i++) {
    const d = diatonicOf(lead[i].cy, staff, false);
    const letter = ((d % 7) + 7) % 7;
    const want = order[i];
    const diff = Math.min((letter - want + 7) % 7, (want - letter + 7) % 7);
    if (diff > 1) return { key: 'C', used: [] };
  }
  const keys = kind === 1 ? SHARP_KEYS : FLAT_KEYS;
  return { key: keys[Math.min(7, lead.length)], used: lead.map((g) => g.cx) };
}

/* ------------------------------------------------------------------ */
/* systems and bars                                                    */
/* ------------------------------------------------------------------ */

export function pairSystems(staffs: Staff[], barlines: number[][]): number[][] {
  const order = staffs.map((_, i) => i).sort((a, b) => staffs[a].top - staffs[b].top);
  const systems: number[][] = [];
  for (let k = 0; k < order.length; ) {
    const a = order[k];
    const b = order[k + 1];
    let paired = false;
    if (b != null) {
      const sa = staffs[a];
      const sb = staffs[b];
      const gap = sb.top - sa.bottom;
      const overlap = Math.min(sa.x1, sb.x1) - Math.max(sa.x0, sb.x0);
      const width = Math.min(sa.x1 - sa.x0, sb.x1 - sb.x0);
      const barA = barlines[a];
      const barB = barlines[b];
      let match = 0;
      for (const x of barA) if (barB.some((y) => Math.abs(y - x) < sa.space * 1.6)) match++;
      const align = barA.length ? match / barA.length : 0;
      paired =
        overlap > width * 0.55 && gap < sa.space * 8.5 && (gap < sa.space * 6.5 || align > 0.5);
    }
    if (b != null && paired) {
      systems.push([a, b]);
      k += 2;
    } else {
      systems.push([a]);
      k += 1;
    }
  }
  return systems;
}

export function systemBounds(system: number[], staffs: Staff[], barlines: number[][]): number[] {
  const members = system.map((i) => staffs[i]);
  const x0 = Math.min(...members.map((s) => s.x0));
  const x1 = Math.max(...members.map((s) => s.x1));
  const tol = Math.max(...members.map((s) => s.space)) * 1.8;
  const all: number[] = [];
  for (const i of system) for (const x of barlines[i]) all.push(x);
  all.sort((a, b) => a - b);
  const merged: number[] = [];
  for (const x of all) {
    if (x - x0 <= tol * 0.6 || x1 - x <= tol * 0.6) continue;
    if (!merged.length || x - merged[merged.length - 1] > tol) merged.push(x);
  }
  if (!merged.length) {
    const steps = Math.max(1, Math.round((x1 - x0) / (Math.max(...members.map((s) => s.space)) * 26)));
    for (let k = 1; k < steps; k++) merged.push(x0 + ((x1 - x0) * k) / steps);
  }
  return [x0, ...merged, x1];
}

/* ------------------------------------------------------------------ */
/* main                                                               */
/* ------------------------------------------------------------------ */
