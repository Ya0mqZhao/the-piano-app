/** Blobs, runs and barlines: ink components and the bar lines of each staff. */
import {
  type Bitmap,
  type Comp,
  type Staff,
} from './base';
import {
  type Head,
} from './heads';

export function components(mask: Bitmap, x0: number, y0: number, x1: number, y1: number): Comp[] {
  const { w, h, data } = mask;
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
      if (visited[idx] || !data[idx]) continue;
      visited[idx] = 1;
      stack.length = 0;
      stack.push(idx);
      let area = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let sumX = 0;
      let sumY = 0;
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
          if (!visited[q] && data[q]) {
            visited[q] = 1;
            stack.push(q);
          }
        }
        if (px < right) {
          const q = p + 1;
          if (!visited[q] && data[q]) {
            visited[q] = 1;
            stack.push(q);
          }
        }
        if (py > top) {
          const q = p - w;
          if (!visited[q] && data[q]) {
            visited[q] = 1;
            stack.push(q);
          }
        }
        if (py < bottom) {
          const q = p + w;
          if (!visited[q] && data[q]) {
            visited[q] = 1;
            stack.push(q);
          }
        }
      }
      out.push({
        x0: minX,
        y0: minY,
        x1: maxX,
        y1: maxY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        area,
        cx: sumX / area,
        cy: sumY / area,
      });
    }
  }
  return out;
}

export function inkRatio(mask: Bitmap, cx: number, cy: number, halfW: number, halfH: number): number {
  const { w, h, data } = mask;
  let ink = 0;
  let total = 0;
  const x0 = Math.max(0, Math.round(cx - halfW));
  const x1 = Math.min(w - 1, Math.round(cx + halfW));
  const y0 = Math.max(0, Math.round(cy - halfH));
  const y1 = Math.min(h - 1, Math.round(cy + halfH));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      total++;
      if (data[y * w + x]) ink++;
    }
  }
  return total ? ink / total : 0;
}

export function longestColumnRun(mask: Bitmap, x: number, y0: number, y1: number): number {
  let best = 0;
  let cur = 0;
  const top = Math.max(0, y0);
  const bottom = Math.min(mask.h - 1, y1);
  for (let y = top; y <= bottom; y++) {
    if (mask.data[y * mask.w + x]) {
      cur++;
      if (cur > best) best = cur;
    } else cur = 0;
  }
  return best;
}

export function horizontalRunThrough(mask: Bitmap, x: number, y: number): number {
  if (x < 0 || x >= mask.w || y < 0 || y >= mask.h) return 0;
  if (!mask.data[y * mask.w + x]) return 0;
  let left = x;
  let right = x;
  const off = y * mask.w;
  while (left > 0 && mask.data[off + left - 1]) left--;
  while (right < mask.w - 1 && mask.data[off + right + 1]) right++;
  return right - left + 1;
}

/* ------------------------------------------------------------------ */
/* barlines                                                            */
/* ------------------------------------------------------------------ */

export function findBarlines(bin: Bitmap, staff: Staff, heads: Head[]): number[] {
  // A barline joins the top line to the bottom line. A stem is a similar
  // vertical stroke but only ever reaches one end of the staff, so requiring
  // the whole height keeps stems out of the bar list.
  const from = Math.round(staff.top);
  const to = Math.round(staff.bottom);
  const height = to - from + 1;
  if (height <= 0) return [];
  const cols: number[] = [];
  const fromX = Math.round(staff.x0 + staff.space * 6);
  for (let x = Math.max(0, fromX); x <= Math.min(bin.w - 1, staff.x1); x++) {
    let dark = 0;
    let gap = 0;
    let maxGap = 0;
    for (let y = from; y <= to; y++) {
      if (bin.data[y * bin.w + x]) {
        dark++;
        gap = 0;
      } else {
        gap++;
        if (gap > maxGap) maxGap = gap;
      }
    }
    if (dark >= height * 0.88 && maxGap <= Math.max(4, Math.round(staff.space * 0.8))) cols.push(x);
  }

  // a bar line is a stroke on its own: anything within a notehead's width of
  // one is that note's stem, however tall a chord makes it
  const stemReach = staff.space * 0.95;
  const groups: Array<{ start: number; end: number }> = [];
  for (const x of cols) {
    if (heads.some((head) => Math.abs(head.cx - x) < stemReach)) continue;
    const last = groups[groups.length - 1];
    if (last && x - last.end <= 2) last.end = x;
    else groups.push({ start: x, end: x });
  }
  return groups
    .filter((g) => g.end - g.start + 1 <= Math.max(3, staff.space * 0.95))
    .map((g) => (g.start + g.end) / 2);
}

/* ------------------------------------------------------------------ */
/* noteheads                                                           */
/* ------------------------------------------------------------------ */
