/** Page to binary ink: grayscale, deskew, threshold, staff lines, and the line-free bitmap. */
import {
  OMR_TUNING,
  clamp,
  median,
  type Bitmap,
  type Gray,
  type Img,
  type LineBand,
  type Staff,
} from './base';

export function toGray(img: Img): Gray {
  const { data, width: w, height: h } = img;
  const out = new Float32Array(w * h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
  }
  return { data: out, w, h };
}

/** Global dark/light split, used only to score candidate rotations. */
function otsu(g: Gray): number {
  const hist = new Float64Array(256);
  for (let i = 0; i < g.data.length; i++) hist[clamp(g.data[i] | 0, 0, 255)]++;
  const total = g.data.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 128;
  let bestVar = -1;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > bestVar) {
      bestVar = v;
      best = t;
    }
  }
  return best;
}

/**
 * How "staff-like" a shear of `tan` looks: staff lines are one pixel thick, so
 * when they line up the dark pixels pile into a few rows and the sum of squared
 * row counts spikes. Cheap and reliable on photos.
 */
function shearScore(g: Gray, tan: number, thr: number, step: number): number {
  const { w, h, data } = g;
  const cx = w / 2;
  const counts = new Int32Array(h);
  for (let x = 0; x < w; x += step) {
    const shift = tan * (x - cx);
    for (let y = 0; y < h; y++) {
      const sy = (y - shift + 0.5) | 0;
      if (sy < 0 || sy >= h) continue;
      if (data[sy * w + x] < thr) counts[y]++;
    }
  }
  let score = 0;
  for (let y = 0; y < h; y++) score += counts[y] * counts[y];
  return score;
}

function shearGray(g: Gray, tan: number): Gray {
  const { w, h, data } = g;
  const out = new Float32Array(w * h);
  const cx = w / 2;
  for (let x = 0; x < w; x++) {
    const shift = tan * (x - cx);
    for (let y = 0; y < h; y++) {
      const src = y - shift;
      if (src < 0 || src > h - 1) {
        out[y * w + x] = 255;
        continue;
      }
      const i0 = Math.floor(src);
      const t = src - i0;
      const a = i0;
      const b = i0 + 1 > h - 1 ? h - 1 : i0 + 1;
      out[y * w + x] = data[a * w + x] * (1 - t) + data[b * w + x] * t;
    }
  }
  return { data: out, w, h };
}

/** Coarse-to-fine shear search; returns the straightened page and its angle. */
export function deskew(g: Gray): { gray: Gray; tan: number } {
  if (!OMR_TUNING.deskew) return { gray: g, tan: 0 };
  const thr = clamp(otsu(g), 40, 215);
  let best = 0;
  let bestScore = -1;
  for (let k = -6; k <= 6; k++) {
    const tan = k * 0.009; // ~0.5° steps, up to ~3°
    const s = shearScore(g, tan, thr, 3);
    if (s > bestScore) {
      bestScore = s;
      best = tan;
    }
  }
  bestScore = -1;
  const center = best;
  for (let k = -6; k <= 6; k++) {
    const tan = center + k * 0.0006; // ~0.03° steps
    const s = shearScore(g, tan, thr, 2);
    if (s > bestScore) {
      bestScore = s;
      best = tan;
    }
  }
  if (Math.abs(best) < 0.0004) return { gray: g, tan: 0 };
  return { gray: shearGray(g, best), tan: best };
}

/** Mean threshold with an integral image, so shadows and warm photos survive. */
export function binarize(g: Gray): Bitmap {
  const { w, h, data } = g;
  const stride = w + 1;
  const integral =
    w * h * 255 > 2_000_000_000 ? new Float64Array(stride * (h + 1)) : new Int32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      rowSum += data[y * w + x] | 0;
      integral[(y + 1) * stride + (x + 1)] = integral[y * stride + (x + 1)] + rowSum;
    }
  }

  const win = clamp(Math.round(w / 22) | 1, 15, 71);
  const r = win >> 1;
  const out = new Uint8Array(w * h);
  const C = 9;

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      const area = (y1 - y0 + 1) * (x1 - x0 + 1);
      const sum =
        integral[(y1 + 1) * stride + (x1 + 1)] -
        integral[y0 * stride + (x1 + 1)] -
        integral[(y1 + 1) * stride + x0] +
        integral[y0 * stride + x0];
      const mean = sum / area;
      out[y * w + x] = data[y * w + x] < mean - C ? 1 : 0;
    }
  }
  return { data: out, w, h };
}

/* ------------------------------------------------------------------ */
/* staff lines                                                         */
/* ------------------------------------------------------------------ */

function longestRunInRow(b: Bitmap, y: number): number {
  let best = 0;
  let cur = 0;
  const off = y * b.w;
  for (let x = 0; x < b.w; x++) {
    if (b.data[off + x]) {
      cur++;
      if (cur > best) best = cur;
    } else cur = 0;
  }
  return best;
}

function rowExtent(b: Bitmap, y: number, minRun: number): { minX: number; maxX: number } {
  let minX = -1;
  let maxX = -1;
  let runStart = -1;
  const off = y * b.w;
  for (let x = 0; x <= b.w; x++) {
    const dark = x < b.w && !!b.data[off + x];
    if (dark && runStart < 0) runStart = x;
    if (!dark && runStart >= 0) {
      if (x - runStart >= minRun) {
        if (minX < 0) minX = runStart;
        maxX = x - 1;
      }
      runStart = -1;
    }
  }
  return { minX: minX < 0 ? 0 : minX, maxX: maxX < 0 ? b.w - 1 : maxX };
}

export function staffBands(b: Bitmap): LineBand[] {
  const { w, h } = b;
  const runs = new Int32Array(h);
  let maxRun = 0;
  for (let y = 0; y < h; y++) {
    runs[y] = longestRunInRow(b, y);
    if (runs[y] > maxRun) maxRun = runs[y];
  }
  // A staff line runs through most of the page. Long runs from a dark page
  // edge are filtered out later by thickness, not here.
  const minRun = Math.max(24, Math.round(min(maxRun, w * 0.45) * 0.35));
  const bands: LineBand[] = [];
  let start = -1;
  for (let y = 0; y <= h; y++) {
    const isLine = y < h && runs[y] >= minRun;
    if (isLine && start < 0) start = y;
    if (!isLine && start >= 0) {
      const end = y - 1;
      const mid = Math.round((start + end) / 2);
      const ext = rowExtent(b, mid, Math.round(minRun * 0.6));
      bands.push({
        y0: start,
        y1: end,
        center: (start + end) / 2,
        minX: ext.minX,
        maxX: ext.maxX,
      });
      start = -1;
    }
  }
  return bands;
}

export function min(a: number, b: number): number {
  return a < b ? a : b;
}

export function buildStaffs(bands: LineBand[], w: number): Staff[] {
  if (bands.length < 5) return [];
  const gaps: number[] = [];
  for (let i = 1; i < bands.length; i++) gaps.push(bands[i].center - bands[i - 1].center);
  const medGap = median(gaps.filter((g) => g > 0));
  if (!(medGap > 0)) return [];

  // Drop page edges / thick shadow bands and short strokes before grouping.
  const clean = bands.filter(
    (b) => b.y1 - b.y0 + 1 <= Math.max(3, medGap * 0.6) && b.maxX - b.minX >= medGap * 6,
  );

  const out: Staff[] = [];
  let i = 0;
  while (i + 4 < clean.length) {
    const group = clean.slice(i, i + 5);
    const centers = group.map((b) => b.center);
    const gs: number[] = [];
    for (let k = 0; k < 4; k++) gs.push(centers[k + 1] - centers[k]);
    const mean = gs.reduce((a, b) => a + b, 0) / 4;
    const dev = Math.max(...gs.map((g) => Math.abs(g - mean))) / (mean || 1);
    const widths = group.map((b) => b.maxX - b.minX);
    const widthOk = Math.min(...widths) > mean * 5;

    if (mean >= 3.2 && mean <= 64 && dev < 0.3 && widthOk) {
      const minXs = group.map((b) => b.minX).sort((a, b) => a - b);
      const maxXs = group.map((b) => b.maxX).sort((a, b) => a - b);
      out.push({
        bands: group,
        top: centers[0],
        bottom: centers[4],
        space: mean,
        x0: Math.max(0, minXs[2]),
        x1: Math.min(w - 1, maxXs[2]),
      });
      i += 5;
    } else {
      i += 1;
    }
  }
  return out;
}

/**
 * Erase staff lines. A line pixel is one whose vertical stroke is no thicker
 * than the line itself — inside a notehead (or a stem crossing the line) the
 * stroke is long, so the head is left intact.
 */
export function clearStaffLines(bin: Bitmap, staffs: Staff[]): Bitmap {
  const out: Bitmap = { data: Uint8Array.from(bin.data), w: bin.w, h: bin.h };
  const { w, h } = bin;
  for (const staff of staffs) {
    for (const band of staff.bands) {
      const limit = band.y1 - band.y0 + 3;
      const minRun = Math.max(3, Math.round(staff.space * 2));
      for (let y = band.y0; y <= band.y1; y++) {
        const off = y * w;
        let x = Math.max(0, Math.round(staff.x0));
        const last = Math.min(w - 1, Math.round(staff.x1));
        while (x <= last) {
          if (!bin.data[off + x]) {
            x++;
            continue;
          }
          let end = x;
          while (end + 1 <= last && bin.data[off + end + 1]) end++;
          if (end - x + 1 >= minRun) {
            for (let xx = x; xx <= end; xx++) {
              let up = 0;
              while (up < limit && y - up - 1 >= 0 && bin.data[(y - up - 1) * w + xx]) up++;
              let down = 0;
              while (down < limit && y + down + 1 < h && bin.data[(y + down + 1) * w + xx]) down++;
              if (up + down + 1 <= limit) out.data[off + xx] = 0;
            }
          }
          x = end + 1;
        }
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* components                                                          */
/* ------------------------------------------------------------------ */
