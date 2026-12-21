import { scopeSvg, scopeZones } from './scopeGeometry';
import { A4_PLAN_MM, coverPrintBounds, planInkBounds, planPrintGeometry } from './planPrintFit';
// Mặt bằng phạm vi kèm hồ sơ chất lượng: khớp theo khối / tầng và đổi file PDF (hoặc ảnh) thành các trang ảnh.
// Mỗi mục: { id, khoi: '' (mọi khối) | 'G8', from: '02', to: '09', files: [{ name, url, path, type }] }

const asNum = (t) => (/^\d+$/.test(String(t || '').trim()) ? Number(t) : null);

function floorInRange(tang, from, to) {
  if (!from && !to) return true; // không chọn tầng = mọi tầng
  const a = from || to;
  const b = to || from;
  const n = asNum(tang);
  if (n !== null && asNum(a) !== null && asNum(b) !== null) {
    return n >= Math.min(asNum(a), asNum(b)) && n <= Math.max(asNum(a), asNum(b));
  }
  return tang === a || tang === b; // tầng chữ (M1, TR, RF...) chỉ khớp đúng mã
}

// Mục ghi đúng khối được ưu tiên; không có thì dùng mục "mọi khối"
export function planFilesFor(plans, row) {
  if (!row) return [];
  const blocks = String(row.khoi || '').split(',').map((s) => s.trim());
  const hit = (plans || []).filter((p) => (!p.khoi || blocks.includes(p.khoi)) && floorInRange(row.tang, p.from, p.to));
  const own = hit.filter((p) => p.khoi);
  return (own.length ? own : hit).flatMap((p) => (p.files || []).map((f) => ({ ...f, zones: p.zones || null })));
}

const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
const CACHE = new Map();
const builtInPlan = (url) => /^\/qc-plans\/(G8|G9|H9-H12)\.pdf(?:[?#].*)?$/i.test(url);
function measuredBounds(ctx, w, h, detect = false) {
  try { return planInkBounds(ctx.getImageData(0, 0, w, h).data, w, h, detect); }
  catch { return [0, 0, 1, 1]; } // A remote image may be displayable but not readable via canvas.
}

// Tìm dòng "Mặt bằng nghiệm thu công tác ..... Tầng ....." và "Ngày ..../..../...." trong mẫu để điền đè lên
async function readFields(page, base) {
  try {
    const tc = await page.getTextContent();
    const items = tc.items.filter((it) => it.str && it.str.trim());
    const box = (it) => ({ x: it.transform[4], y: base.height - it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || it.height });
    const cong = items.find((it) => /Mặt bằng nghiệm thu/i.test(it.str) && /\.{3,}/.test(it.str));
    const ngay = items.find((it) => /^\s*Ngày\s*\.{3,}/i.test(it.str));
    const tvgs = items.find((it) => /Xác nhận đơn vị TVGS/i.test(it.str));
    const bce = items.find((it) => /Xác nhận đơn vị BCE/i.test(it.str));
    return { cong: cong ? box(cong) : null, ngay: ngay ? box(ngay) : null, stopX: tvgs ? tvgs.transform[4] : null, tvgs: tvgs ? box(tvgs) : null, bce: bce ? box(bce) : null };
  } catch (e) { return {}; }
}

// Ảnh dựng sẵn (2400px, cùng cỡ pdf.js vẫn dựng) và thông số đo từ chính pdf.js cho 3 mặt bằng có sẵn:
// in khỏi phải dựng PDF, chỉ tải một ảnh JPEG. Đổi file PDF trong public/qc-plans thì phải xuất lại ảnh và thông số.
const BUILT_IN_PAGES = {
  G8: { fields: { cong: { x: 104.52, y: 69.8, w: 409.8515, h: 15.4235 }, ngay: { x: 104.52, y: 89.96, w: 220.3707, h: 15.4235 }, stopX: 596.16, tvgs: { x: 596.16, y: 66.08, w: 158.43, h: 15.4235 }, bce: { x: 824.64, y: 67.28, w: 148.1425, h: 15.4235 }, drawTop: 259.0425 }, printBounds: [0.0636, 0.0239388332351208, 0.9834833333333334, 0.9760611667648792] },
  G9: { fields: { cong: { x: 102.48, y: 47.36, w: 409.9778, h: 15.424 }, ngay: { x: 102.48, y: 67.4, w: 220.3775, h: 15.424 }, stopX: 542.88, tvgs: { x: 542.88, y: 44.84, w: 158.4349, h: 15.424 }, bce: { x: 822.6, y: 44.84, w: 148.1471, h: 15.424 }, drawTop: 195.02625 }, printBounds: [0.0636, 0.0239388332351208, 0.9834833333333334, 0.9760611667648792] },
  'H9-H12': { fields: { cong: { x: 103.08, y: 53, w: 405.3215, h: 15.252 }, ngay: { x: 103.08, y: 72.8, w: 217.9206, h: 15.252 }, stopX: 538.56, tvgs: { x: 538.56, y: 50.48, w: 156.6685, h: 15.252 }, bce: { x: 815.28, y: 50.48, w: 146.4955, h: 15.252 }, drawTop: 223.3125 }, printBounds: [0.06818333333333333, 0.023349558043606364, 0.9780666666666668, 0.9648649381261049] },
};
// Bản tải lên trong Cài đặt trùng từng byte với file có sẵn (đã so SHA-1) nên dùng chung ảnh.
// Chỉ khớp đúng đường dẫn này: tải file khác lên sẽ có đường dẫn mới và vẫn được dựng từ PDF.
const UPLOADED_SAME_AS = {
  'qc-docs/KHU_5_DINH_HOA/plans/1797316221389-q737ov.pdf': 'G8',
  'qc-docs/KHU_5_DINH_HOA/plans/1797316361991-24v4wu.pdf': 'G9',
  'qc-docs/KHU_5_DINH_HOA/plans/1797316364587-kur2r7.pdf': 'H9-H12',
  'qc-docs/KHU_5_DINH_HOA/plans/1797316367496-svl27w.pdf': 'H9-H12',
};
function builtInPages(url) {
  const uploaded = Object.keys(UPLOADED_SAME_AS).find((p) => String(url).endsWith('/project-notes/' + p));
  const name = uploaded ? UPLOADED_SAME_AS[uploaded] : (String(url).match(/^\/qc-plans\/(G8|G9|H9-H12)\.pdf(?:[?#].*)?$/i) || [])[1]?.toUpperCase();
  const meta = name && BUILT_IN_PAGES[name];
  if (!meta) return null;
  const origin = typeof location !== 'undefined' ? location.origin : '';
  return [{ src: origin + '/qc-plans/' + name + '.jpg', landscape: true, W: 1191, H: 842, fields: { ...meta.fields }, printBounds: [...meta.printBounds] }];
}

async function readPages(file) {
  const ready = builtInPages(file.url);
  if (ready) {
    // Tải trước ảnh để trình duyệt có sẵn trong bộ nhớ đệm khi mở cửa sổ in
    await new Promise((ok) => { const img = new Image(); img.onload = img.onerror = ok; img.src = ready[0].src; });
    return ready;
  }
  if (!isPdf(file)) {
    const img = new Image();
    await new Promise((ok, fail) => {
      const timer = setTimeout(() => { img.onload = img.onerror = null; fail(new Error('Hết thời gian tải ảnh')); }, 60000);
      img.onload = () => { clearTimeout(timer); ok(); };
      img.onerror = () => { clearTimeout(timer); fail(new Error('không mở được ảnh')); };
      img.src = file.url;
    });
    const W = img.naturalWidth, H = img.naturalHeight;
    let printBounds;
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1800 / Math.max(W, H));
      canvas.width = Math.max(1, Math.round(W * scale));
      canvas.height = Math.max(1, Math.round(H * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      printBounds = measuredBounds(ctx, canvas.width, canvas.height);
    } catch { /* keep full image when measurement is unavailable */ }
    return [{ src: file.url, landscape: W > H, W, H, fields: {}, printBounds }];
  }
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  const abort = new AbortController();
  let loading;
  const timer = setTimeout(() => {
    abort.abort();
    if (loading) void loading.destroy().catch(() => {});
  }, 60000); // tab nền (đang mở cửa sổ in) bị Chrome hạ ưu tiên nên dựng PDF chậm hơn nhiều
  try {
    const res = await fetch(file.url, { signal: abort.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    loading = pdfjs.getDocument({ data: new Uint8Array(await res.arrayBuffer()) });
    const doc = await loading.promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const fields = await readFields(page, base);
      const viewport = page.getViewport({ scale: 2400 / Math.max(base.width, base.height) }); // đủ nét khi in A4
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      // Tìm mép trên của bản vẽ phía dưới hai dòng xác nhận để đặt tên không đè lên bản vẽ
      try {
        const a = fields.tvgs, b = fields.bce;
        if (a && b) {
          const k = canvas.width / base.width;
          const x0 = Math.max(0, Math.floor((a.x - 10) * k)), x1 = Math.min(canvas.width, Math.ceil((b.x + b.w + 10) * k));
          const y0 = Math.floor((a.y + 1.6 * a.h) * k);
          const img = ctx.getImageData(x0, y0, x1 - x0, canvas.height - y0).data;
          const w = x1 - x0;
          for (let y = 0; y * 4 * w < img.length; y++) {
            let dark = 0;
            for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (img[o] + img[o + 1] + img[o + 2] < 330) dark++; }
            if (dark >= 3) { fields.drawTop = (y0 + y) / k; break; }
          }
        }
      } catch (e) { /* bỏ qua: dùng vị trí mặc định */ }
      const printBounds = measuredBounds(ctx, canvas.width, canvas.height, builtInPlan(file.url));
      pages.push({ src: canvas.toDataURL('image/jpeg', 0.9), landscape: canvas.width > canvas.height, W: base.width, H: base.height, fields, printBounds });
    }
    return pages;
  } finally {
    clearTimeout(timer);
    if (loading && !loading.destroyed) void loading.destroy().catch(() => {});
  }
}

export function planPages(file) {
  if (!CACHE.has(file.url)) {
    CACHE.set(file.url, readPages(file).catch((e) => { CACHE.delete(file.url); throw e; }));
  }
  return CACHE.get(file.url);
}

// Dựng sẵn mặt bằng có sẵn (G8, G9, H9-H12) khi tab còn đang hiện: lúc bấm in, cửa sổ in che tab này
// nên trình duyệt hạ ưu tiên và dựng PDF rất chậm. Đọc lần lượt từng file để không làm đơ trang.
export function preloadBuiltInPlans(names) {
  let stop = false;
  const queue = [...new Set(names)].filter(Boolean);
  const next = () => {
    const name = queue.shift();
    if (stop || !name) return;
    planPages({ name: name + '.pdf', url: '/qc-plans/' + name + '.pdf', type: 'application/pdf' })
      .catch(() => {}).finally(() => { if (!stop) setTimeout(next, 300); });
  };
  const start = setTimeout(next, 1500);
  return () => { stop = true; clearTimeout(start); };
}

export const PLAN_PRINT_CSS = `
@page qcpplanl{size:297mm 210mm;margin:5mm}
@page qcpplanp{size:A4 portrait;margin:0}
.qcf-plan{display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box}
.qcf-pw{position:relative;container-type:inline-size;flex:none}
.qcf-pw img{width:100%;height:100%;display:block;object-fit:contain}
.qcf-pov{position:absolute;box-sizing:border-box;background:#fff;color:#000;display:flex;align-items:center;white-space:nowrap;font-family:Arial,Helvetica,sans-serif;line-height:1;overflow:hidden}
.qcf-pov b{font-weight:700;margin:0 .3em}
.qcf-zone{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.qcf-plan-l{page:qcpplanl;width:285mm;height:197mm}
.qcf-scope img{filter:grayscale(1);opacity:.72}
.qcf-plan-p{page:qcpplanp;position:relative;width:${A4_PLAN_MM.width}mm;height:${A4_PLAN_MM.height}mm;break-inside:avoid;page-break-inside:avoid}
.qcf-plan-svg{display:block;flex:none}
`;

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v, total) => `${((v / total) * 100).toFixed(3)}%`;

// Vùng phạm vi tô nét chéo đỏ: polys = [[[x, y], ...], ...] với x, y là tỉ lệ 0..1 trên trang
let zoneSeq = 0;
export function zonesSvg(pg, polys) {
  if (!pg.W || !pg.H || !polys || !polys.length) return '';
  const id = `qcz${++zoneSeq}`;
  const pts = (poly) => poly.map(([x, y]) => `${(x * pg.W).toFixed(1)},${(y * pg.H).toFixed(1)}`).join(' ');
  return `<svg class="qcf-zone" viewBox="0 0 ${pg.W} ${pg.H}" preserveAspectRatio="none"><defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="20" stroke="#ff0000" stroke-width="2.6"/></pattern></defs>${polys.filter((q) => q.length > 2).map((q) => `<polygon points="${pts(q)}" fill="url(#${id})" stroke="#ff0000" stroke-width="3" stroke-linejoin="round"/>`).join('')}</svg>`;
}

// Cùng một tiêu đề cho Preview, bản in HSQC và PDF Light xuất riêng.
export function planCaption(info) {
  const work = String(info?.cong || '').trim();
  const component = String(info?.cauKien || '').trim();
  const floor = String(info?.tang || '').trim();
  const hasFloor = /(?:^|[\s,;(/])tầng[\s:/-]+[\p{L}\p{N}]/iu.test(component);
  const partStartsWithWork = work && component.toLocaleLowerCase('vi').startsWith(work.toLocaleLowerCase('vi')+' ');
  const body = [partStartsWithWork ? '' : work,component].filter(Boolean).join(' - ');
  return [body, floor && !hasFloor ? 'Tầng '+floor : ''].filter(Boolean).join(' ');
}
export function planOverlayHtml(pg, info, zones, mono = false, keep) {
  const f = pg.fields || {};
  if (!info || !pg.W || !pg.H) return '';
  const polys = zones && zones[info.loai];
  let out = info.scope ? scopeSvg(info.scope.block, info.scope, mono) : zonesSvg(pg, polys);
  if (keep) {
    const shapes = info.scope ? scopeZones(info.scope.block, info.scope).map((z) => z.points) : (polys || []);
    // Keep the scope legend and faded highlight area as well as strokes.
    if (info.scope && shapes.length) keep([.072, .15, .94, .887]);
    for (const points of shapes) for (const [x, y] of points) keep([x - .005, y - .006, x + .005, y + .006]);
  }
  if (!f.cong && !f.ngay && !f.tvgs && !f.bce) return out;
  const cell = (b, html, widthPt, size = b.h) => {
    keep?.([(b.x - 2) / pg.W, (b.y - 1.02 * size) / pg.H, (b.x - 2 + widthPt) / pg.W, (b.y + .33 * size) / pg.H]);
    return `<span class="qcf-pov" style="left:${pct(b.x - 2, pg.W)};top:${pct(b.y - 1.02 * size, pg.H)};width:${pct(widthPt, pg.W)};height:${pct(1.35 * size, pg.H)};font-size:${((size / pg.W) * 100).toFixed(4)}cqw;padding-left:${pct(2, pg.W)}">${html}</span>`;
  };
  if (f.cong) {
    const caption = planCaption(info);
    const text = `Mặt bằng nghiệm thu công tác <b>${esc(caption)}</b>`;
    const room = Math.max(f.cong.w + 4, f.stopX ? f.stopX - f.cong.x - 12 : f.cong.w + 4);
    const approx = (`Mặt bằng nghiệm thu công tác ${caption}`).length * 0.6 * f.cong.h + 12; // chữ đậm + khoảng cách
    out += cell(f.cong, text, room, f.cong.h * Math.min(1, room / approx)); // dài quá thì thu chữ cho vừa, không đè lên "Xác nhận đơn vị TVGS"
  }
  // Tên người xác nhận của TVGS và BCE, đặt dưới tiêu đề tương ứng (chừa chỗ ký ở giữa)
  const nameCell = (b, name) => {
    if (!b || !name) return '';
    const size = b.h * 1.1;
    // Mặc định cách tiêu đề 11 dòng chữ; nếu bản vẽ nằm cao hơn thì đặt ngay phía trên bản vẽ
    let base = b.y + 11 * b.h;
    if (f.drawTop) base = Math.min(base, f.drawTop - 0.45 * size);
    base = Math.max(base, b.y + 2.6 * b.h);
    const width = Math.max(b.w + 40, String(name).length * 0.62 * size + 12);
    const left = b.x + b.w / 2 - width / 2;
    keep?.([left / pg.W, (base - size) / pg.H, (left + width) / pg.W, (base + .35 * size) / pg.H]);
    return `<span class="qcf-pov" style="left:${pct(left, pg.W)};top:${pct(base - size, pg.H)};width:${pct(width, pg.W)};height:${pct(1.35 * size, pg.H)};font-size:${((size / pg.W) * 100).toFixed(4)}cqw;justify-content:center;background:transparent"><b>${esc(name)}</b></span>`;
  };
  out += nameCell(f.tvgs, info.tvgs) + nameCell(f.bce, info.bce);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(info.ngay || '');
  if (f.ngay && m) out += cell(f.ngay, `Ngày <b>${m[3]}</b> / <b>${m[2]}</b> / <b>${m[1]}</b>`, f.ngay.w + 4);
  return out;
}

// Keep the whole print set in A4 portrait. Landscape images rotate together
// with their scope, labels and signatures; all use a single uniform scale.
export function planPrintHtml(pg, info, brk, zones) {
  const validDimensions = Number.isFinite(pg.W) && Number.isFinite(pg.H) && pg.W > 0 && pg.H > 0;
  const W = validDimensions ? pg.W : (pg.landscape ? 297 : 210);
  const H = validDimensions ? pg.H : (pg.landscape ? 210 : 297);
  let bounds = pg.printBounds || [0, 0, 1, 1];
  const overlay = planOverlayHtml(pg, info, zones, true, (rect) => { bounds = coverPrintBounds(bounds, rect); });
  const fit = planPrintGeometry(W, H, bounds);
  const viewportW = fit.turn ? fit.height : fit.width;
  const viewportH = fit.turn ? fit.width : fit.height;
  const mm = (v) => v.toFixed(3) + 'mm';
  const value = (v) => v.toFixed(3);
  const rotate = fit.turn ? ' transform="translate(0 ' + value(fit.width) + ') rotate(-90)"' : '';
  // The SVG viewport is already A4-sized. A CSS-rotated wide div can make
  // Chromium shrink every other sheet when it measures the unrotated width.
  return `<div class="qcf-plan qcf-plan-p${info?.scope ? ' qcf-scope' : ''}${brk ? ' qcf-brk' : ''}"><svg class="qcf-plan-svg" xmlns="http://www.w3.org/2000/svg" width="${mm(viewportW)}" height="${mm(viewportH)}" viewBox="0 0 ${value(viewportW)} ${value(viewportH)}"><g${rotate}><svg width="${value(fit.width)}" height="${value(fit.height)}" overflow="hidden"><foreignObject x="${value(fit.left)}" y="${value(fit.top)}" width="${value(fit.sourceWidth)}" height="${value(fit.sourceHeight)}"><div xmlns="http://www.w3.org/1999/xhtml" class="qcf-pw" style="width:100%;height:100%"><img src="${esc(pg.src)}" alt="">${overlay}</div></foreignObject></svg></g></svg></div>`;
}
