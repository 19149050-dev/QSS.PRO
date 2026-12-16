import { scopeSvg } from './scopeGeometry';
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

async function readPages(file) {
  if (!isPdf(file)) {
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('không mở được ảnh')); img.src = file.url; });
    return [{ src: file.url, landscape: img.naturalWidth > img.naturalHeight, W: img.naturalWidth, H: img.naturalHeight, fields: {} }];
  }
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  const res = await fetch(file.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await res.arrayBuffer()) }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const fields = await readFields(page, base);
    const viewport = page.getViewport({ scale: 2400 / Math.max(base.width, base.height) }); // đủ nét khi in A4
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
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
    pages.push({ src: canvas.toDataURL('image/jpeg', 0.9), landscape: canvas.width > canvas.height, W: base.width, H: base.height, fields });
  }
  return pages;
}

export function planPages(file) {
  if (!CACHE.has(file.url)) {
    CACHE.set(file.url, readPages(file).catch((e) => { CACHE.delete(file.url); throw e; }));
  }
  return CACHE.get(file.url);
}

export const PLAN_PRINT_CSS = `
@page qcpplanl{size:297mm 210mm;margin:5mm}
@page qcpplanp{size:210mm 297mm;margin:5mm}
.qcf-plan{display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box}
.qcf-pw{position:relative;container-type:inline-size;flex:none}
.qcf-pw img{width:100%;height:100%;display:block;object-fit:contain}
.qcf-pov{position:absolute;box-sizing:border-box;background:#fff;color:#000;display:flex;align-items:center;white-space:nowrap;font-family:Arial,Helvetica,sans-serif;line-height:1;overflow:hidden}
.qcf-pov b{font-weight:700;margin:0 .3em}
.qcf-zone{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.qcf-plan-l{page:qcpplanl;width:285mm;height:197mm}
.qcf-scope img{filter:grayscale(1);opacity:.72}
.qcf-plan-p{page:qcpplanp;width:198mm;height:284mm}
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

// Nội dung điền lên mặt bằng: { cong: 'Bả bột lớp 1 dầm trần', tang: '05', ngay: '2026-12-02' }
export function planOverlayHtml(pg, info, zones, mono = false) {
  const f = pg.fields || {};
  if (!info || !pg.W || !pg.H) return '';
  let out = info.scope ? scopeSvg(info.scope.block, info.scope, mono) : zonesSvg(pg, zones && zones[info.loai]);
  if (!f.cong && !f.ngay && !f.tvgs && !f.bce) return out;
  const cell = (b, html, widthPt, size = b.h) => {
    return `<span class="qcf-pov" style="left:${pct(b.x - 2, pg.W)};top:${pct(b.y - 1.02 * size, pg.H)};width:${pct(widthPt, pg.W)};height:${pct(1.35 * size, pg.H)};font-size:${((size / pg.W) * 100).toFixed(4)}cqw;padding-left:${pct(2, pg.W)}">${html}</span>`;
  };
  if (f.cong) {
    const text = `Mặt bằng nghiệm thu công tác <b>${esc(info.cong)}</b> Tầng <b>${esc(info.tang)}</b>`;
    const room = Math.max(f.cong.w + 4, f.stopX ? f.stopX - f.cong.x - 12 : f.cong.w + 4);
    const approx = (`Mặt bằng nghiệm thu công tác ${info.cong} Tầng ${info.tang}`).length * 0.6 * f.cong.h + 12; // chữ đậm + khoảng cách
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
    return `<span class="qcf-pov" style="left:${pct(left, pg.W)};top:${pct(base - size, pg.H)};width:${pct(width, pg.W)};height:${pct(1.35 * size, pg.H)};font-size:${((size / pg.W) * 100).toFixed(4)}cqw;justify-content:center;background:transparent"><b>${esc(name)}</b></span>`;
  };
  out += nameCell(f.tvgs, info.tvgs) + nameCell(f.bce, info.bce);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(info.ngay || '');
  if (f.ngay && m) out += cell(f.ngay, `Ngày <b>${m[3]}</b> / <b>${m[2]}</b> / <b>${m[1]}</b>`, f.ngay.w + 4);
  return out;
}

// Một trang mặt bằng để in: ảnh + chữ điền, co vừa khung giấy
export function planPrintHtml(pg, info, brk, zones) {
  // Mọi tờ mặt bằng in trên giấy dọc (trình duyệt khoá cả bộ in theo một hướng); bản vẽ ngang được xoay 90° cho kín tờ
  const ratio = pg.W && pg.H ? pg.W / pg.H : (pg.landscape ? 1.414 : 0.707);
  const box = [198, 284];
  const turn = ratio > 1;
  const vw = turn ? box[1] : box[0]; // chiều ngang của bản vẽ trước khi xoay
  const vh = turn ? box[0] : box[1];
  const w = Math.min(vw, vh * ratio);
  const h = w / ratio;
  const rot = turn ? 'transform:rotate(-90deg);' : '';
  return `<div class="qcf-plan qcf-plan-p${info?.scope ? ' qcf-scope' : ''}${brk ? ' qcf-brk' : ''}"><div class="qcf-pw" style="width:${w.toFixed(2)}mm;height:${h.toFixed(2)}mm;${rot}"><img src="${pg.src}">${planOverlayHtml(pg, info, zones, true)}</div></div>`;
}
