/**
 * Sheet-music recognition, in the browser, with no model download.
 *
 * Pipeline:
 *   grayscale -> adaptive threshold -> staff lines -> stems removed ->
 *   noteheads as blobs -> pitch from staff position -> rhythm from
 *   stem/beams -> barlines -> bars -> hands (treble = right, bass = left).
 *
 * It is deliberately conservative: when something looks ambiguous it is left
 * out rather than guessed, and the caller shows the result for review.
 */
import {
  accidentalForDiatonic,
  diatonicToMidi,
  newId,
  type Hand,
  type KeyName,
  type Measure,
  type Note,
  type Piece,
} from './model';

type Img = { data: Uint8ClampedArray; width: number; height: number };

type LineBand = { y0: number; y1: number; center: number; thickness: number; minX: number; maxX: number };

type Staff = {
  bands: LineBand[];
  top: number;
  bottom: number;
  space: number;
  x0: number;
  x1: number;
};

type Comp = {
  x0: number; y0: number; x1: number; y1: number;
  w: number; h: number; area: number; cx: number; cy: number;
};

type RawNote = {
  x: number; y: number; staff: number; diatonic: number;
  duration: number; accidental: -1 | 0 | 1; hand: Hand;
};

export type OmrResult = {
  piece: Piece;
  stats: { staffs: number; noteheads: number; bars: number };
  warnings: string[];
  confidence: number;
};

/* ------------------------------------------------------------------ */
/* pixels                                                              */
/* ------------------------------------------------------------------ */

function toGray(img: Img): Uint8Array {
  const { data, width, height } = img;
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    gray[i] = (r * 0.299 + g * 0.587 + b * 0.114) | 0;
  }
  return gray;
}

/** Mean-threshold binarisation with an integral image (handles photos). */
function binarize(gray: Uint8Array, w: number, h: number): Uint8Array {
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      rowSum += gray[y * w + x];
      integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
    }
  }

  const win = Math.max(9, Math.round(w / 18) | 1);
  const r = win >> 1;
  const out = new Uint8Array(w * h);
  const C = 11;

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      const area = (y1 - y0 + 1) * (x1 - x0 + 1);
      const sum =
        integral[(y1 + 1) * (w + 1) + (x1 + 1)] -
        integral[y0 * (w + 1) + (x1 + 1)] -
        integral[(y1 + 1) * (w + 1) + x0] +
        integral[y0 * (w + 1) + x0];
      const mean = sum / area;
      out[y * w + x] = gray[y * w + x] < mean - C ? 1 : 0;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* staff lines                                                         */
/* ------------------------------------------------------------------ */

function longestRunInRow(bin: Uint8Array, w: number, y: number): number {
  let best = 0;
  let cur = 0;
  const off = y * w;
  for (let x = 0; x < w; x++) {
    if (bin[off + x]) {
      cur++;
      if (cur > best) best = cur;
    } else cur = 0;
  }
  return best;
}

function rowExtent(bin: Uint8Array, w: number, y: number, minRun: number): { minX: number; maxX: number } {
  let minX = -1;
  let maxX = -1;
  let runStart = -1;
  const off = y * w;
  for (let x = 0; x <= w; x++) {
    const dark = x < w && !!bin[off + x];
    if (dark && runStart < 0) runStart = x;
    if (!dark && runStart >= 0) {
      if (x - runStart >= minRun) {
        if (minX < 0) minX = runStart;
        maxX = x - 1;
      } else if (maxX >= 0 && runStart - maxX < w * 0.35) {
        maxX = x - 1;
      }
      runStart = -1;
    }
  }
  return { minX: minX < 0 ? 0 : minX, maxX: maxX < 0 ? w - 1 : maxX };
}

function findStaffs(bin: Uint8Array, w: number, h: number): Staff[] {
  let maxRun = 0;
  const runs = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    const r = longestRunInRow(bin, w, y);
    runs[y] = r;
    if (r > maxRun) maxRun = r;
  }
  if (maxRun < w * 0.12) return [];

  const threshold = Math.max(30, maxRun * 0.42);
  const bands: LineBand[] = [];
  let start = -1;
  for (let y = 0; y <= h; y++) {
    const isLine = y < h && runs[y] >= threshold;
    if (isLine && start < 0) start = y;
    if (!isLine && start >= 0) {
      const end = y - 1;
      const mid = Math.round((start + end) / 2);
      const ext = rowExtent(bin, w, mid, Math.round(threshold * 0.7));
      bands.push({
        y0: start,
        y1: end,
        center: (start + end) / 2,
        thickness: end - start + 1,
        minX: ext.minX,
        maxX: ext.maxX,
      });
      start = -1;
    }
  }
  if (bands.length < 5) return [];

  const staffs: Staff[] = [];
  let i = 0;
  while (i + 4 < bands.length) {
    const group = bands.slice(i, i + 5);
    const centers = group.map((b) => b.center);
    const gaps: number[] = [];
    for (let k = 0; k < 4; k++) gaps.push(centers[k + 1] - centers[k]);
    const mean = gaps.reduce((a, b) => a + b, 0) / 4;
    const dev = Math.max(...gaps.map((g) => Math.abs(g - mean))) / (mean || 1);
    const widths = group.map((b) => b.maxX - b.minX);
    const widthOk = Math.min(...widths) > mean * 6;

    if (mean >= 3.5 && mean <= 45 && dev < 0.24 && widthOk) {
      staffs.push({
        bands: group,
        top: centers[0],
        bottom: centers[4],
        space: mean,
        x0: Math.max(0, Math.min(...group.map((b) => b.minX))),
        x1: Math.min(w - 1, Math.max(...group.map((b) => b.maxX))),
      });
      i += 5;
    } else {
      i += 1;
    }
  }
  return staffs;
}

/** Erase staff lines but keep anything thicker than a line (noteheads, stems). */
function clearStaffLines(bin: Uint8Array, w: number, h: number, staffs: Staff[]): Uint8Array {
  const work = Uint8Array.from(bin);
  for (const staff of staffs) {
    const gap = Math.max(2, Math.round(staff.space * 0.3));
    for (const band of staff.bands) {
      for (let y = band.y0; y <= band.y1; y++) {
        const up = y - gap;
        const down = y + gap;
        if (up < 0 || down >= h) continue;
        const off = y * w;
        const offUp = up * w;
        const offDown = down * w;
        for (let x = staff.x0; x <= staff.x1; x++) {
          if (!bin[off + x]) continue;
          if (!bin[offUp + x] && !bin[offDown + x]) work[off + x] = 0;
        }
      }
    }
  }
  return work;
}

/**
 * Remove stems so noteheads become clean blobs. Stems are long, thin vertical
 * strokes; an open (half/whole) notehead is also thin, but curved, so we only
 * erase columns that are thin along the whole run.
 */
function removeStems(src: Uint8Array, w: number, h: number, space: number): Uint8Array {
  const out = Uint8Array.from(src);
  const maxThickness = Math.max(2, Math.round(space * 0.24));
  const minLen = Math.round(space * 1.1);
  const maxLen = Math.round(space * 8);
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (!src[y * w + x]) {
        y++;
        continue;
      }
      let end = y;
      while (end + 1 < h && src[(end + 1) * w + x]) end++;
      const len = end - y + 1;
      if (len >= minLen && len <= maxLen) {
        let thin = 0;
        for (let s = 0; s < 5; s++) {
          const yy = Math.round(y + ((len - 1) * (s + 0.5)) / 5);
          let left = x;
          let right = x;
          while (left > 0 && src[yy * w + left - 1]) left--;
          while (right < w - 1 && src[yy * w + right + 1]) right++;
          if (right - left + 1 <= maxThickness) thin++;
        }
        if (thin >= 4) for (let yy = y; yy <= end; yy++) out[yy * w + x] = 0;
      }
      y = end + 1;
    }
  }
  return out;
}

function components(mask: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number): Comp[] {
  const visited = new Uint8Array(w * h);
  const out: Comp[] = [];
  const stack: number[] = [];
  const left = Math.max(0, Math.floor(x0));
  const right = Math.min(w - 1, Math.ceil(x1));
  const top = Math.max(0, Math.floor(y0));
  const bottom = Math.min(h - 1, Math.ceil(y1));

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const idx = y * w + x;
      if (visited[idx] || !mask[idx]) continue;
      visited[idx] = 1;
      stack.length = 0;
      stack.push(idx);
      let area = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      let sumX = 0, sumY = 0;
      while (stack.length) {
        const p = stack.pop() as number;
        const py = (p / w) | 0;
        const px = p - py * w;
        area++;
        sumX += px;
        sumY += py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (px > left) {
          const q = p - 1;
          if (!visited[q] && mask[q]) { visited[q] = 1; stack.push(q); }
        }
        if (px < right) {
          const q = p + 1;
          if (!visited[q] && mask[q]) { visited[q] = 1; stack.push(q); }
        }
        if (py > top) {
          const q = p - w;
          if (!visited[q] && mask[q]) { visited[q] = 1; stack.push(q); }
        }
        if (py < bottom) {
          const q = p + w;
          if (!visited[q] && mask[q]) { visited[q] = 1; stack.push(q); }
        }
      }
      out.push({
        x0: minX, y0: minY, x1: maxX, y1: maxY,
        w: maxX - minX + 1, h: maxY - minY + 1,
        area,
        cx: sumX / area,
        cy: sumY / area,
      });
    }
  }
  return out;
}

function inkRatio(mask: Uint8Array, w: number, h: number, cx: number, cy: number, halfW: number, halfH: number): number {
  let ink = 0;
  let total = 0;
  const x0 = Math.max(0, Math.round(cx - halfW));
  const x1 = Math.min(w - 1, Math.round(cx + halfW));
  const y0 = Math.max(0, Math.round(cy - halfH));
  const y1 = Math.min(h - 1, Math.round(cy + halfH));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      total++;
      if (mask[y * w + x]) ink++;
    }
  }
  return total ? ink / total : 0;
}

function verticalRun(mask: Uint8Array, w: number, h: number, x: number, y: number, dir: number): number {
  let n = 0;
  let yy = y;
  while (yy >= 0 && yy < h && mask[yy * w + x]) {
    n++;
    yy += dir;
    if (n > h) break;
  }
  return n;
}

function horizontalRunThrough(mask: Uint8Array, w: number, x: number, y: number): number {
  if (!mask[y * w + x]) return 0;
  let left = x;
  let right = x;
  while (left > 0 && mask[y * w + left - 1]) left--;
  while (right < w - 1 && mask[y * w + right + 1]) right++;
  return right - left + 1;
}

/* ------------------------------------------------------------------ */
/* barlines                                                           */
/* ------------------------------------------------------------------ */

function findBarlines(bin: Uint8Array, w: number, staff: Staff): number[] {
  const from = Math.round(staff.top - staff.space * 0.35);
  const to = Math.round(staff.bottom + staff.space * 0.35);
  const height = to - from + 1;
  if (height <= 0) return [];
  const cols: number[] = [];
  for (let x = Math.max(0, staff.x0); x <= Math.min(w - 1, staff.x1); x++) {
    let dark = 0;
    let gap = 0;
    let maxGap = 0;
    for (let y = from; y <= to; y++) {
      if (bin[y * w + x]) {
        dark++;
        gap = 0;
      } else {
        gap++;
        if (gap > maxGap) maxGap = gap;
      }
    }
    if (dark >= height * 0.72 && maxGap <= Math.max(4, Math.round(staff.space * 0.8))) cols.push(x);
  }

  const groups: Array<{ start: number; end: number }> = [];
  for (const x of cols) {
    const last = groups[groups.length - 1];
    if (last && x - last.end <= 2) last.end = x;
    else groups.push({ start: x, end: x });
  }
  return groups
    .filter((g) => g.end - g.start + 1 <= Math.max(3, staff.space * 0.9))
    .map((g) => (g.start + g.end) / 2);
}

/* ------------------------------------------------------------------ */
/* noteheads                                                          */
/* ------------------------------------------------------------------ */

type Head = Comp & { duration: number; open: boolean; hasStem: boolean };

function readHeads(
  bin: Uint8Array,
  work: Uint8Array,
  heads: Uint8Array,
  w: number,
  h: number,
  staff: Staff,
): Head[] {
  const s = staff.space;
  const regionTop = staff.top - s * 4.6;
  const regionBottom = staff.bottom + s * 4.6;
  const found = components(heads, w, h, staff.x0 - 1, regionTop, staff.x1 + 1, regionBottom);

  // staff-line removal can chop one notehead in half, so gather loosely,
  // merge nearby fragments, and only then apply the strict shape test
  const loose: Comp[] = [];
  for (const c of found) {
    if (c.area < 8) continue;
    if (c.w < s * 0.45 || c.w > s * 2.6) continue;
    if (c.h < s * 0.2 || c.h > s * 1.5) continue;
    loose.push(c);
  }

  // merge fragments that are one notehead split by staff-line removal
  const merged: Comp[] = [];
  for (const c of loose) {
    let hit = -1;
    for (let i = 0; i < merged.length; i++) {
      const m = merged[i];
      const dx = Math.abs(m.cx - c.cx);
      const dy = Math.abs(m.cy - c.cy);
      if (dx < s * 0.75 && dy < s * 0.6) {
        hit = i;
        break;
      }
    }
    if (hit < 0) {
      merged.push({ ...c });
    } else {
      const m = merged[hit];
      const area = m.area + c.area;
      merged[hit] = {
        x0: Math.min(m.x0, c.x0), y0: Math.min(m.y0, c.y0),
        x1: Math.max(m.x1, c.x1), y1: Math.max(m.y1, c.y1),
        w: Math.max(m.x1, c.x1) - Math.min(m.x0, c.x0) + 1,
        h: Math.max(m.y1, c.y1) - Math.min(m.y0, c.y0) + 1,
        area,
        cx: (m.cx * m.area + c.cx * c.area) / area,
        cy: (m.cy * m.area + c.cy * c.area) / area,
      };
    }
  }

  const candidates = merged.filter((c) => {
    const aspect = c.w / c.h;
    return (
      c.w >= s * 0.7 &&
      c.w <= s * 2.3 &&
      c.h >= s * 0.45 &&
      c.h <= s * 1.5 &&
      aspect >= 0.9 &&
      aspect <= 3 &&
      c.area >= 0.3 * c.w * c.h &&
      c.cy >= staff.top - s * 4.3 &&
      c.cy <= staff.bottom + s * 4.3
    );
  });

  const out: Head[] = [];
  for (const c of candidates) {
    // stems: vertical ink beside/through the head
    let up = 0;
    let down = 0;
    const leftCol = Math.round(c.x0);
    const rightCol = Math.round(c.x1);
    const cols = [leftCol, rightCol, Math.round(c.cx)];
    for (const x of cols) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= w) continue;
        up = Math.max(up, verticalRun(bin, w, h, xx, Math.round(c.y0), -1));
        down = Math.max(down, verticalRun(bin, w, h, xx, Math.round(c.y1), 1));
      }
    }
    const hasStem = Math.max(up, down) >= s * 1.45;

    const interior = inkRatio(work, w, h, c.cx, c.cy, Math.max(1, c.w * 0.26), Math.max(1, c.h * 0.24));
    const open = interior < 0.5;

    let duration = 4;
    if (hasStem) {
      duration = open ? 2 : 1;
      if (!open) {
        // a beam at the end of the stem means eighths
        const stemTop = Math.round(c.y0) - up + 1;
        const stemBottom = Math.round(c.y1) + down - 1;
        const rows = up >= down ? [stemTop, stemTop + 1] : [stemBottom, stemBottom - 1];
        for (const row of rows) {
          if (row < 0 || row >= h) continue;
          const run = horizontalRunThrough(bin, w, Math.round(c.cx), row);
          if (run >= s * 1.1) {
            duration = 0.5;
            break;
          }
        }
      }
    }
    out.push({ ...c, duration, open, hasStem });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* main                                                               */
/* ------------------------------------------------------------------ */

export function recognizeSheet(img: Img): OmrResult {
  const { width: w, height: h } = img;
  const warnings: string[] = [];
  const gray = toGray(img);
  const bin = binarize(gray, w, h);
  const staffs = findStaffs(bin, w, h);

  const emptyPiece = (title: string): Piece => ({
    title,
    source: 'photo',
    key: 'C',
    beatsPerBar: 4,
    measures: Array.from({ length: 4 }, () => ({ notes: [] as Note[] })),
  });

  if (staffs.length === 0) {
    warnings.push("We couldn't find a music staff in this photo — fill in the bars by hand below.");
    return {
      piece: emptyPiece('Untitled sheet'),
      stats: { staffs: 0, noteheads: 0, bars: 4 },
      warnings,
      confidence: 0,
    };
  }

  const work = clearStaffLines(bin, w, h, staffs);
  const medianSpace = [...staffs].sort((a, b) => a.space - b.space)[Math.floor(staffs.length / 2)].space;
  const stemless = removeStems(work, w, h, medianSpace);
  const staffBarlines = staffs.map((staff) => findBarlines(bin, w, staff));

  // pair staffs into systems: upper = right hand, lower = left hand.
  // Two staffs belong together when they sit close, or when their bar lines
  // line up (a grand staff always shares bar lines).
  const systems: number[][] = [];
  for (let i = 0; i < staffs.length; ) {
    const a = staffs[i];
    const b = staffs[i + 1];
    let paired = false;
    if (b && b.top > a.bottom) {
      const gap = b.top - a.bottom;
      const barA = staffBarlines[i];
      const barB = staffBarlines[i + 1];
      let matches = 0;
      for (const x of barA) if (barB.some((y) => Math.abs(y - x) < a.space * 1.5)) matches++;
      const align = barA.length >= 2 ? matches / barA.length : 0;
      const overlap =
        Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > Math.min(a.x1 - a.x0, b.x1 - b.x0) * 0.5;
      paired = overlap && (gap < a.space * 8 || (align >= 0.6 && gap < b.space * 26));
    }
    if (b && paired) {
      systems.push([i, i + 1]);
      i += 2;
    } else {
      systems.push([i]);
      i += 1;
    }
  }
  if (staffs.length === 1) {
    warnings.push('Only one staff found, so every note is given to the right hand. Move notes to the left hand below.');
  }

  const raw: RawNote[] = [];
  let headCount = 0;

  for (const system of systems) {
    for (let withinSystem = 0; withinSystem < system.length; withinSystem++) {
      const staffIndex = system[withinSystem];
      const staff = staffs[staffIndex];
      const hand: Hand = system.length === 2 ? (withinSystem === 0 ? 'R' : 'L') : 'R';
      const isBass = system.length === 2 && withinSystem === 1;
      // top line of treble = F5 (d=38); top line of bass = A3 (d=26)
      const anchorTopDiatonic = isBass ? 26 : 38;

      const detected = readHeads(bin, work, stemless, w, h, staff);
      headCount += detected.length;

      const accidentals: Array<{ cx: number; cy: number; kind: -1 | 1 }> = [];
      const small = components(work, w, h, staff.x0, staff.top - staff.space * 3, staff.x1, staff.bottom + staff.space * 3);
      for (const c of small) {
        if (c.h < staff.space * 1.05 || c.h > staff.space * 2.6) continue;
        if (c.w < staff.space * 0.28 || c.w > staff.space * 0.95) continue;
        if (c.area < 0.16 * c.w * c.h) continue;
        // sharp has two vertical strokes, flat has one
        let strokes = 0;
        let inStroke = false;
        for (let x = c.x0; x <= c.x1; x++) {
          let dark = 0;
          for (let y = c.y0; y <= c.y1; y++) if (work[y * w + x]) dark++;
          const isStroke = dark >= c.h * 0.62;
          if (isStroke && !inStroke) strokes++;
          inStroke = isStroke;
        }
        if (strokes >= 2) accidentals.push({ cx: c.cx, cy: c.cy, kind: 1 });
        else if (strokes === 1) accidentals.push({ cx: c.cx, cy: c.cy, kind: -1 });
      }

      for (const head of detected) {
        const steps = (head.cy - staff.top) / (staff.space / 2);
        const diatonic = anchorTopDiatonic - Math.round(steps);
        if (diatonic < 8 || diatonic > 76) continue;

        let accidental: -1 | 0 | 1 = 0;
        let bestDist = staff.space * 2.4;
        for (const acc of accidentals) {
          if (acc.cx > head.cx) continue;
          if (Math.abs(acc.cy - head.cy) > staff.space * 0.9) continue;
          const dist = head.cx - acc.cx;
          if (dist < bestDist) {
            bestDist = dist;
            accidental = acc.kind;
          }
        }

        raw.push({
          x: head.cx,
          y: head.cy,
          staff: staffIndex,
          diatonic,
          duration: head.duration,
          accidental,
          hand,
        });
      }
    }
  }

  if (raw.length === 0) {
    warnings.push("We found a staff but couldn't pick out any notes — the photo may be too soft or tilted.");
    return {
      piece: emptyPiece('Untitled sheet'),
      stats: { staffs: staffs.length, noteheads: 0, bars: 4 },
      warnings,
      confidence: 0.1,
    };
  }

  // bar boundaries per staff, normalised so bars line up across a system
  const staffBounds: number[][] = staffs.map((staff, i) => {
    const detected = staffBarlines[i].filter(
      (x) => x > staff.x0 + staff.space * 1.5 && x < staff.x1 - staff.space * 0.2,
    );
    const inner = detected.length
      ? detected
      : (() => {
          // no barlines readable: split into four equal bars
          const step = (staff.x1 - staff.x0) / 4;
          return [1, 2, 3].map((k) => staff.x0 + step * k);
        })();
    return [staff.x0, ...inner, staff.x1];
  });

  const measureNotes: RawNote[][] = [];
  for (const system of systems) {
    const count = Math.max(...system.map((i) => staffBounds[i].length - 1));
    for (let b = 0; b < count; b++) {
      const notes: RawNote[] = [];
      for (const staffIndex of system) {
        const bounds = staffBounds[staffIndex];
        const lo = bounds[b] ?? bounds[bounds.length - 1];
        const hi = bounds[b + 1] ?? bounds[bounds.length - 1];
        for (const n of raw) {
          if (n.staff !== staffIndex) continue;
          if (n.x >= lo && n.x < hi + 0.001) notes.push(n);
        }
      }
      measureNotes.push(notes);
    }
  }

  // trim leading / trailing empty bars (clef-only first bar, blank page edges)
  while (measureNotes.length && measureNotes[0].length === 0) measureNotes.shift();
  while (measureNotes.length && measureNotes[measureNotes.length - 1].length === 0) measureNotes.pop();
  if (measureNotes.length === 0) {
    warnings.push('Bars came out empty — fill them in by hand below.');
    measureNotes.push([]);
  }

  const beatsPerBar = 4;
  const key: KeyName = 'C';

  const measures: Measure[] = measureNotes.map((barNotes) => {
    const sorted = [...barNotes].sort((a, b) => a.x - b.x);
    const groups: RawNote[][] = [];
    let lastX = Number.NEGATIVE_INFINITY;
    for (const n of sorted) {
      if (n.x - lastX <= medianSpace * 0.65 && groups.length) groups[groups.length - 1].push(n);
      else groups.push([n]);
      lastX = n.x;
    }

    let beat = 0;
    const notes: Note[] = [];
    for (const group of groups) {
      const duration = Math.max(...group.map((n) => n.duration));
      for (const n of group) {
        if (beat >= beatsPerBar) continue;
        const acc = (n.accidental || accidentalForDiatonic(n.diatonic, key)) as -1 | 0 | 1;
        notes.push({
          id: newId(),
          diatonic: n.diatonic,
          accidental: acc,
          accidentalLocked: n.accidental !== 0,
          midi: diatonicToMidi(n.diatonic, acc),
          duration: Math.min(duration, beatsPerBar - beat) || 1,
          beat,
          hand: n.hand,
        });
      }
      beat += duration;
      if (beat > beatsPerBar) beat = beatsPerBar;
    }
    return { notes };
  });

  const filledBars = measures.filter((m) => m.notes.length > 0).length;
  const confidence = Math.max(0, Math.min(1, (filledBars / measures.length) * 0.7 + Math.min(0.3, headCount / 120)));

  if (measures.length > 12) {
    warnings.push(`Read ${measures.length} bars. Flip through them below — tap a note to fix its pitch or length.`);
  } else {
    warnings.push('Check each bar below. Tap a note to change its pitch, length, accidental or hand.');
  }
  if (staffs.length === 2) {
    warnings.push('Top staff became the right hand, bottom staff the left hand.');
  }
  warnings.push('Note lengths are read from note shapes (filled, open, beamed) — the most likely thing to need a tweak.');

  return {
    piece: {
      title: 'Your photo',
      source: 'photo',
      key,
      beatsPerBar,
      measures,
    },
    stats: { staffs: staffs.length, noteheads: headCount, bars: measures.length },
    warnings,
    confidence,
  };
}
