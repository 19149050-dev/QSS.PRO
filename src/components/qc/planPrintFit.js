// Print only: do not change editor coordinates or the PDF export from ScopeWorkspace.
export const A4_PLAN_MM = { width: 209.8, height: 296.8, edge: 1.6 };
const FULL = [0, 0, 1, 1];
const clamp = (v) => Math.max(0, Math.min(1, v));

export function coverPrintBounds(current, extra) {
  if (!Array.isArray(extra) || extra.length !== 4 || !extra.every(Number.isFinite) || extra[2] <= extra[0] || extra[3] <= extra[1]) return current;
  return [Math.min(current[0], extra[0]), Math.min(current[1], extra[1]), Math.max(current[2], extra[2]), Math.max(current[3], extra[3])].map(clamp);
}

// Scan raster ink so white PDF margins do not take part in the print scale.
// Known CAD templates have a thin paper outline at the edge, in addition to the
// framed drawing and title block. Drop it only when four interior frame lines
// are found and no substantive content outside those lines would be clipped.
export function planInkBounds(data, width, height, detectPaperOutline = false) {
  if (width < 32 || height < 32 || data.length !== width * height * 4) return FULL;
  const rows = new Uint32Array(height), cols = new Uint32Array(width);
  const ink = i => data[i + 3] >= 24 && Math.min(data[i], data[i + 1], data[i + 2]) <= 242;
  const find = (omitX, omitY, histogram) => {
    let l = width, t = height, r = -1, b = -1;
    for (let y = 0; y < height; y++) {
      if (omitY?.[y]) continue;
      for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
        if (omitX?.[x] || !ink(i)) continue;
        l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y);
        if (histogram) { rows[y]++; cols[x]++; }
      }
    }
    return r < l ? null : [l, t, r + 1, b + 1];
  };
  let box = find(null, null, detectPaperOutline);
  if (!box) return FULL;
  if (detectPaperOutline) {
    const edge = (axis, span) => {
      const n = axis.length, band = Math.ceil(n * .014), mark = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if ((i < band || i >= n - band) && axis[i] >= span * .75) {
          for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) mark[j] = 1;
        }
      }
      return mark;
    };
    const outlineX = edge(cols, height), outlineY = edge(rows, width);
    if (outlineX.some(Boolean) && outlineY.some(Boolean)) {
      const inner = find(outlineX, outlineY, false);
      if (inner) {
        const [l,t,r,b] = inner;
        const near = (axis, at, minimum) => {
          const radius = Math.max(3, Math.ceil(axis.length * .003));
          for (let i = Math.max(0, at - radius); i <= Math.min(axis.length - 1, at + radius); i++) {
            if (axis[i] >= minimum) return true;
          }
          return false;
        };
        if (l >= width * .015 && r <= width * .985 && t >= height * .015 && b <= height * .985 &&
            (r-l) >= width * .72 && (b-t) >= height * .72 &&
            near(cols, l, (b-t)*.92) && near(cols,r-1,(b-t)*.92) &&
            near(rows, t, (r-l)*.92) && near(rows,b-1,(r-l)*.92)) box = inner;
      }
    }
  }
  // Keep a small raster allowance as well as the physical paper allowance.
  const padX = Math.max(2, width * .0014), padY = Math.max(2, height * .0014);
  const [l,t,r,b] = box;
  // Do not blow up empty/sparsely populated scans into full-sheet artefacts.
  if ((r-l)*4 < width || (b-t)*4 < height) return FULL;
  return [(l-padX)/width,(t-padY)/height,(r+padX)/width,(b+padY)/height].map(clamp);
}

export function planPrintGeometry(W, H, candidate) {
  const [l,t,r,b] = Array.isArray(candidate) && candidate.length === 4 &&
    candidate.every(v => Number.isFinite(v) && v >= 0 && v <= 1) &&
    candidate[2]-candidate[0] >= .25 && candidate[3]-candidate[1] >= .25 ? candidate : FULL;
  const turn = W > H;
  const paperW = A4_PLAN_MM.width - 2 * A4_PLAN_MM.edge, paperH = A4_PLAN_MM.height - 2 * A4_PLAN_MM.edge;
  const cropW = (r-l)*W, cropH = (b-t)*H;
  const scale = Math.min((turn ? paperH : paperW)/cropW,(turn ? paperW : paperH)/cropH);
  return {
    turn, width:cropW*scale, height:cropH*scale,
    sourceWidth:W*scale, sourceHeight:H*scale, left:-l*W*scale, top:-t*H*scale,
  };
}
