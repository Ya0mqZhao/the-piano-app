/** Noteheads: blobs that survive the ink tests, with their stems, beams, dots and lengths. */
import {
  OMR_TUNING,
  type Bitmap,
  type Comp,
  type Staff,
} from './base';
import {
  components,
  horizontalRunThrough,
  inkRatio,
  longestColumnRun,
} from './symbols';

export type Head = Comp & { duration: number; open: boolean; dot: boolean };

function beamCount(work: Bitmap, x: number, yTip: number, dir: number, space: number): number {
  const reach = Math.round(space * 2.8);
  let bands = 0;
  let inBand = false;
  for (let k = 0; k < reach; k++) {
    const y = yTip + dir * k;
    if (y < 0 || y >= work.h) break;
    const long = horizontalRunThrough(work, x, y) >= space * 1.5;
    if (long && !inBand) {
      bands++;
      inBand = true;
    } else if (!long) inBand = false;
  }
  return bands;
}

function headsInComponent(comp: Comp, work: Bitmap, s: number): Head[] {
  const w = work.w;
  const rows = comp.h;

  // A private mask of this component only: measuring rows against the whole
  // page would let a neighbouring stem or line join the wrong rows together.
  const mask = new Uint8Array(comp.w * comp.h);
  let seed = -1;
  for (let r = 0; r < rows && seed < 0; r++) {
    for (let x = 0; x < comp.w; x++) {
      if (work.data[(comp.y0 + r) * w + comp.x0 + x]) {
        seed = r * comp.w + x;
        break;
      }
    }
  }
  if (seed < 0) return [];
  const stack = [seed];
  mask[seed] = 1;
  while (stack.length) {
    const p = stack.pop() as number;
    const py = (p / comp.w) | 0;
    const px = p - py * comp.w;
    if (px > 0 && !mask[p - 1] && work.data[(comp.y0 + py) * w + comp.x0 + px - 1]) {
      mask[p - 1] = 1;
      stack.push(p - 1);
    }
    if (px < comp.w - 1 && !mask[p + 1] && work.data[(comp.y0 + py) * w + comp.x0 + px + 1]) {
      mask[p + 1] = 1;
      stack.push(p + 1);
    }
    if (py > 0 && !mask[p - comp.w] && work.data[(comp.y0 + py - 1) * w + comp.x0 + px]) {
      mask[p - comp.w] = 1;
      stack.push(p - comp.w);
    }
    if (py < rows - 1 && !mask[p + comp.w] && work.data[(comp.y0 + py + 1) * w + comp.x0 + px]) {
      mask[p + comp.w] = 1;
      stack.push(p + comp.w);
    }
  }
  const at = (x: number, y: number): number => mask[(y - comp.y0) * comp.w + (x - comp.x0)];

  const lo = new Int32Array(rows).fill(-1);
  const hi = new Int32Array(rows).fill(-1);
  for (let r = 0; r < rows; r++) {
    for (let x = 0; x < comp.w; x++) {
      if (!mask[r * comp.w + x]) continue;
      const xx = comp.x0 + x;
      if (lo[r] < 0) lo[r] = xx;
      hi[r] = xx;
    }
  }

  const out: Head[] = [];
  const bridge = Math.max(1, Math.round(s * 0.8));
  const maxWidth = s * 2.45;

  const emit = (bandTop: number, bandBottom: number): void => {
    const bandH = bandBottom - bandTop + 1;
    if (bandH < s * 0.3 || bandH > s * 1.55) return;
    let xLo = comp.x1;
    let xHi = comp.x0;
    for (let y = bandTop; y <= bandBottom; y++) {
      const r = y - comp.y0;
      if (lo[r] < 0) continue;
      if (lo[r] < xLo) xLo = lo[r];
      if (hi[r] > xHi) xHi = hi[r];
    }
    if (xLo > xHi) return;
    const cols = xHi - xLo + 1;

    const occupied = new Uint8Array(cols);
    for (let y = bandTop; y <= bandBottom; y++) {
      for (let x = xLo; x <= xHi; x++) if (at(x, y)) occupied[x - xLo] = 1;
    }

    let x = 0;
    while (x < cols) {
      if (!occupied[x]) {
        x++;
        continue;
      }
      const start = x;
      let last = x;
      let stop = x;
      for (;;) {
        let nx = last + 1;
        while (nx < cols && !occupied[nx] && nx - last <= bridge) nx++;
        if (nx >= cols || !occupied[nx]) break;
        if (nx - start >= maxWidth) break;
        last = nx;
        stop = nx;
      }
      x = stop + 1;
      const boxX0 = xLo + start;
      const boxX1 = xLo + stop;
      if (boxX1 - boxX0 + 1 < s * 0.55) continue;

      let area = 0;
      let sumX = 0;
      let sumY = 0;
      let mx0 = boxX1;
      let mx1 = boxX0;
      let my0 = bandBottom;
      let my1 = bandTop;
      let wideRows = 0;
      let boxRows = 0;
      for (let y = bandTop; y <= bandBottom; y++) {
        let rowLo = -1;
        let rowHi = -1;
        for (let xx = boxX0; xx <= boxX1; xx++) {
          if (!at(xx, y)) continue;
          area++;
          sumX += xx;
          sumY += y;
          if (rowLo < 0) rowLo = xx;
          rowHi = xx;
          if (xx < mx0) mx0 = xx;
          if (xx > mx1) mx1 = xx;
          if (y < my0) my0 = y;
          if (y > my1) my1 = y;
        }
        if (rowLo >= 0) {
          boxRows++;
          if (rowHi - rowLo + 1 >= (boxX1 - boxX0 + 1) * 0.6) wideRows++;
        }
      }
      if (!area) continue;
      // a notehead spans its own width on most of its rows; a slanted beam or a
      // stem only ever covers a slice of each row
      if (wideRows < boxRows * 0.3) continue;

      const head: Comp = {
        x0: mx0,
        y0: my0,
        x1: mx1,
        y1: my1,
        w: mx1 - mx0 + 1,
        h: my1 - my0 + 1,
        area,
        cx: sumX / area,
        cy: sumY / area,
      };
      if (head.w < s * 0.8 || head.w > s * 2.5) continue;
      // an engraved notehead is about 0.9 spaces tall; a beam or slur is thinner
      if (head.h < s * 0.7 || head.h > s * 1.55) continue;
      if (head.area < 0.22 * head.w * head.h) continue;
      const aspect = head.w / head.h;
      if (aspect < 0.7 || aspect > 3.4) continue;
      const fill = head.area / (head.w * head.h);
      if (fill > OMR_TUNING.solidLimit) continue; // a rest, beam or bar
      if (fill < 0.32) continue; // a slanted beam or a slur passes through
      out.push(finishHead(head, work, s));
    }
  };

  const minSpan = Math.max(2, Math.round(s * 0.66));
  let r = 0;
  while (r < rows) {
    if (lo[r] < 0 || hi[r] - lo[r] + 1 < minSpan) {
      r++;
      continue;
    }
    let end = r;
    while (end + 1 < rows && hi[end + 1] - lo[end + 1] + 1 >= minSpan) end++;
    const bandTop = comp.y0 + r;
    const bandBottom = comp.y0 + end;
    const bandH = bandBottom - bandTop + 1;

    if (bandH <= s * 1.55) {
      emit(bandTop, bandBottom);
    } else {
      // Noteheads a third apart touch each other, so a chord reads as one tall
      // slab. Slice it into head-height pieces, one per note of the chord.
      const slices = Math.max(2, Math.round(bandH / s));
      const step = bandH / slices;
      for (let k = 0; k < slices; k++) {
        emit(bandTop + Math.round(k * step), bandTop + Math.round((k + 1) * step) - 1);
      }
    }
    r = end + 1;
  }
  return out;
}

/** Work out the note length from the stem, its beams and the hollow centre. */
function finishHead(c: Comp, work: Bitmap, s: number): Head {
  let up = 0;
  let down = 0;
  const xa = Math.max(0, Math.round(c.x0) - 2);
  const xb = Math.min(work.w - 1, Math.round(c.x1) + 2);
  for (let x = xa; x <= xb; x++) {
    up = Math.max(up, longestColumnRun(work, x, Math.round(c.y0 - s * 3.9), Math.round(c.y0 - s * 0.4)));
    down = Math.max(down, longestColumnRun(work, x, Math.round(c.y1 + s * 0.4), Math.round(c.y1 + s * 3.9)));
  }
  const hasStem = Math.max(up, down) >= s * OMR_TUNING.stemReach;

  const interior = inkRatio(work, c.cx, c.cy, Math.max(1, c.w * 0.26), Math.max(1, c.h * 0.24));
  const open = interior < OMR_TUNING.openInk;

  let duration: number;
  if (!hasStem) {
    duration = 4;
  } else if (open) {
    duration = 2;
  } else {
    const stemUp = up >= down;
    const tip = stemUp ? Math.round(c.y0) - up + 1 : Math.round(c.y1) + down - 1;
    const stemX = stemUp ? Math.round(c.x1) : Math.round(c.x0);
    const beams = beamCount(work, stemX, tip, stemUp ? -1 : 1, s);
    duration = beams >= 2 ? 0.25 : beams === 1 ? 0.5 : 1;
  }
  return { ...c, duration, open, dot: false };
}

export function readHeads(work: Bitmap, staff: Staff, topLimit: number, bottomLimit: number): Head[] {
  const s = staff.space;
  const found = components(work, staff.x0 - 1, topLimit, staff.x1 + 1, bottomLimit);

  // a clef is a tall, narrow glyph at the start of the staff; its curls slice
  // into head-sized pieces, so everything in its shadow is ignored
  let clefRight = -1;
  for (const c of found) {
    // a notehead plus its stem is about 4.2 spaces tall; a clef is taller and
    // sits in the very first few spaces of the staff
    if (c.x0 < staff.x0 + s * 5 && c.h >= s * 4.6 && c.w <= s * 2.6) {
      clefRight = Math.max(clefRight, c.x1);
    }
  }

  const heads: Head[] = [];
  for (const comp of found) {
    if (comp.w < s * 0.5 || comp.h < s * 0.34) continue;
    for (const head of headsInComponent(comp, work, s)) {
      if (head.cy < staff.top - s * 4.6 || head.cy > staff.bottom + s * 4.6) continue;
      if (head.cx <= clefRight + s * 0.6) continue;
      heads.push(head);
    }
  }
  // the same head found through two components (a chord sharing a stem)
  const out: Head[] = [];
  for (const head of heads) {
    if (out.some((o) => Math.abs(o.cx - head.cx) < s * 0.35 && Math.abs(o.cy - head.cy) < s * 0.3)) continue;
    out.push(head);
  }
  return out;
}

/** A dot just to the right of a head lengthens it by half; skip if a note is there. */
