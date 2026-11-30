// Đọc chữ từ ảnh / PDF phiếu (OCR bằng tesseract.js, dữ liệu vie/eng lấy từ /public).
// Kết quả chỉ là đoán — người dùng cần kiểm tra lại các ô đã điền.

const norm = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const DATE_RE = /(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})/g;
const MAX_PDF_PAGES = 3;
// Dòng được coi là vật tư: có tên sản phẩm / mã sản phẩm sơn (dùng khi không nhận ra được cấu trúc bảng)
const PRODUCT_RE = /(dulux|b[ộo]t\s*tr[ée]t|s[ơo]n\s*(?:l[óo]t|n[ộo]i|ngo[ạa]i|ph[ủu]|ch[ốo]ng)|mastic|skimcoat|\b[AE]\d{3,4}\b)/i;

// Chuyển file (ảnh hoặc PDF) thành danh sách canvas để OCR
async function fileToCanvases(file) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (isPdf) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const canvases = [];
    for (let p = 1; p <= Math.min(doc.numPages, MAX_PDF_PAGES); p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      canvases.push(canvas);
    }
    return canvases;
  }
  const bmp = await createImageBitmap(file);
  // Ảnh nhỏ (vd. 716x998) được phóng to để chữ rõ hơn; ảnh lớn thu về tối đa 2200px
  const k = Math.min(3, 2200 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return [canvas];
}

// Đọc file, trả về { text, pages: [{ width, height, words: [{ text, x0, y0, x1, y1 }] }] }
// OCR cả trang khi thì bỏ sót số trong ô Số lượng (chữ đậm sát đường kẻ), khi thì đọc nhầm đường kẻ thành số.
// Với mỗi dòng có ô đơn vị ("Bao/40kg"), cắt riêng ô Số lượng, xoá đường kẻ rồi đọc lại chỉ chữ số.
// Ô trống (không có nét chữ) được bỏ qua nên không sinh số ảo.
async function addQuantityCells(worker, canvas, words) {
  const yc = (w) => (w.y0 + w.y1) / 2;
  const lineH = median(words.map((w) => w.y1 - w.y0)) || 18;
  const units = words.filter((w) => UNIT_RE.test(fold(w.text)));
  if (!units.length) return;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  let configured = false;
  for (const u of units) {
    // Số do OCR cả trang đọc bên phải ô đơn vị không đáng tin (hay là nhiễu từ đường kẻ, vd. "2" cạnh Thùng/18l):
    // bỏ hết, chỉ tin kết quả đọc riêng ô Số lượng bên dưới.
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      if (/^\d{1,6}$/.test(String(w.text).trim()) && w.x0 >= u.x1 - 2 && Math.abs(yc(w) - yc(u)) <= lineH * 0.9) words.splice(i, 1);
    }
    const x0 = Math.min(canvas.width - 2, Math.round(u.x1 + lineH * 0.3));
    const y0 = Math.max(0, Math.round(yc(u) - lineH * 0.9));
    const y1 = Math.min(canvas.height, Math.round(yc(u) + lineH * 0.9));
    const w = canvas.width - x0;
    const h = y1 - y0;
    if (w < 20 || h < 10) continue;
    const src = g.getImageData(x0, y0, w, h).data;
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) dark[i] = (0.299 * src[i * 4] + 0.587 * src[i * 4 + 1] + 0.114 * src[i * 4 + 2]) < 150 ? 1 : 0;
    // bỏ đường kẻ dài: cột / hàng có hơn 70% điểm tối
    const colCnt = new Uint32Array(w);
    const rowCnt = new Uint32Array(h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dark[y * w + x]) { colCnt[x]++; rowCnt[y]++; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (colCnt[x] > 0.7 * h || rowCnt[y] > 0.7 * w) dark[y * w + x] = 0;
    let ink = 0;
    for (let i = 0; i < dark.length; i++) ink += dark[i];
    if (ink < 80) continue; // ô trống
    const out = document.createElement('canvas');
    out.width = w + 40;
    out.height = h + 40;
    const og = out.getContext('2d');
    og.fillStyle = '#ffffff';
    og.fillRect(0, 0, out.width, out.height);
    const img = og.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = dark[i] ? 0 : 255; img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    og.putImageData(img, 20, 20);
    if (!configured) { await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' }); configured = true; }
    const ret = await worker.recognize(out);
    const digits = String(ret?.data?.text || '').replace(/\D/g, '');
    if (digits && digits.length <= 6) words.push({ text: digits, x0, y0, x1: canvas.width, y1 });
  }
  if (configured) await worker.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' });
}

export async function readFileDoc(file, onProgress, opts = {}) {
  const { createWorker } = await import('tesseract.js');
  const canvases = await fileToCanvases(file);
  const worker = await createWorker('vie+eng', 1, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract',
    langPath: '/tessdata',
    logger: (m) => {
      if (onProgress && m.status === 'recognizing text') onProgress(Math.round((m.progress || 0) * 100));
    }
  });
  try {
    let text = '';
    const pages = [];
    for (const c of canvases) {
      const ret = await worker.recognize(c, {}, { text: true, blocks: true });
      text += (ret?.data?.text || '') + '\n';
      const words = [];
      const push = (w) => { if (w?.bbox && String(w.text || '').trim()) words.push({ text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }); };
      if (Array.isArray(ret?.data?.words)) ret.data.words.forEach(push);
      else (ret?.data?.blocks || []).forEach((b) => (b.paragraphs || []).forEach((p) => (p.lines || []).forEach((l) => (l.words || []).forEach(push))));
      if (opts.quantityCells) await addQuantityCells(worker, c, words);
      pages.push({ width: c.width, height: c.height, words });
    }
    return { text, pages };
  } finally {
    await worker.terminate();
  }
}

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// OCR hay làm mất dấu ở các từ thường gặp trong tên sản phẩm
const VI_WORDS = { bot: 'bột', tret: 'trét', tuong: 'tường', noi: 'nội', ngoai: 'ngoại', that: 'thất', son: 'sơn', lot: 'lót', phu: 'phủ', mau: 'màu' };

const fixOcrName = (s) => String(s || '')
  .replace(/\bPulux\b/gi, 'Dulux')
  .split(/\s+/)
  .filter((tok) => !/^[\W_]{1,3}$/.test(tok))                              // bỏ "|", "_", "—" lẻ loi
  .filter((tok, i, arr) => !(i === 0 && /^\d{1,2}$/.test(tok) && arr.length > 1)) // số thứ tự đầu dòng
  .map((tok) => {
    const t = tok.replace(/^[_|]+/, '').replace(/^[JIl](?=[AE]\d{3,4}$)/, ''); // "JA500" -> "A500"
    const key = fold(t).replace(/[^a-z]/g, '');
    return VI_WORDS[key] && fold(t) === key ? (/^[A-ZĐ]/.test(t) ? VI_WORDS[key].charAt(0).toUpperCase() + VI_WORDS[key].slice(1) : VI_WORDS[key]) : t;
  })
  .join(' ')
  .replace(/\s{2,}/g, ' ')
  .trim();

// "Bao/40kg" + 200 → "200 bao";  "Thùng/18l" + 10 → "10 thùng"
const fmtQty = (qty, unit) => {
  const u = String(unit || '').replace(/\s+/g, '').split('/')[0].toLowerCase();
  return u ? `${qty} ${u}` : String(qty);
};

// Tên ngắn gọn: bỏ hãng, bỏ "trét tường"; "Dulux Professional Bột Trét Tường Nội Thất A500" → "Bột nội thất A500"
const LOWER_WORDS = new Set(['trét', 'tường', 'nội', 'ngoại', 'thất', 'lót', 'sơn', 'bột', 'mã', 'màu', 'phủ', 'chống', 'thấm']);
const shortName = (s) => {
  let t = String(s || '').replace(/dulux\s*professional/gi, ' ').replace(/\s+/g, ' ').trim();
  if (/b[ộo]t/i.test(norm(t).startsWith('bot') ? 'bột' : '')) t = t.replace(/\btr[ée]t\b/gi, ' ').replace(/\bt[ưu][ờo]ng\b/gi, ' ');
  return t.split(/\s+/).filter(Boolean).map((w, i) => {
    const lw = w.toLowerCase();
    const word = LOWER_WORDS.has(lw) ? lw : w;
    return i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  }).join(' ');
};

const UNIT_RE = /^(bao|thung|thune|thumg|cuon|bo|tam|chai|lon|xo|kg|lit)\s*\/\s*\S+/;

/**
 * Đọc bảng đặt hàng theo vị trí chữ. Không cần dòng tiêu đề (OCR thường không đọc ra tiêu đề):
 * cột ĐVT nhận ra qua các ô dạng "Bao/40kg", "Thùng/18l"; số lượng là số nằm bên phải ô đơn vị cùng dòng.
 * Chỉ trả về các dòng CÓ số lượng đặt; dòng để trống số lượng bị bỏ.
 */
export function extractOrderItems(pages) {
  const items = [];
  for (const pg of pages || []) {
    const words = (pg.words || []).filter((w) => String(w.text || '').trim());
    if (words.length < 6) continue;
    const yc = (w) => (w.y0 + w.y1) / 2;
    const xc = (w) => (w.x0 + w.x1) / 2;
    const lineH = median(words.map((w) => w.y1 - w.y0)) || 18;

    const unitWords = words.filter((w) => UNIT_RE.test(fold(w.text))).sort((a, b) => yc(a) - yc(b));
    if (!unitWords.length) continue;
    const unitLeft = Math.min(...unitWords.map((w) => w.x0));
    const nums = words.filter((w) => /^\d{1,6}$/.test(String(w.text).trim()));

    // Gom chữ bên trái cột ĐVT (cột Chủng loại vật tư) thành các dòng
    const nameWords = words.filter((w) => xc(w) < unitLeft - lineH * 0.3).sort((a, b) => yc(a) - yc(b) || a.x0 - b.x0);
    const lines = [];
    nameWords.forEach((w) => {
      const last = lines[lines.length - 1];
      if (last && Math.abs(yc(w) - last.y) <= lineH * 0.6) { last.words.push(w); last.y = (last.y * (last.words.length - 1) + yc(w)) / last.words.length; }
      else lines.push({ y: yc(w), words: [w] });
    });

    unitWords.forEach((u) => {
      const yq = yc(u);
      // số lượng: số nằm bên phải ô đơn vị, cùng dòng
      const q = nums.filter((w) => w.x0 >= u.x1 - 2 && Math.abs(yc(w) - yq) <= lineH * 0.9).sort((a, b) => a.x0 - b.x0)[0];
      if (!q) return;
      // tên: các dòng chữ ở cột Chủng loại gần dòng này (tên có thể xuống 2 dòng)
      const ls = lines
        .filter((l) => Math.abs(l.y - yq) <= lineH * 1.3 && l.words.some((w) => /[A-Za-zÀ-ỹ]{2,}|[A-Za-z]\d{3,4}/.test(w.text))) // bỏ dòng chỉ có số thứ tự, giữ dòng chỉ có mã (A500)
        .sort((a, b) => a.y - b.y);
      if (!ls.length) return;
      const name = fixOcrName(ls.map((l) => l.words.sort((a, b) => a.x0 - b.x0).map((w) => w.text).join(' ')).join(' '));
      if (norm(name).length < 4) return;
      items.push(`- ${shortName(name)} - ${fmtQty(String(q.text).trim(), u.text)}`);
    });
  }
  return items;
}

const isoOf = (m) => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;

// Tìm ngày trong phiếu: "26/08/2026", "26-08-2026" hoặc "ngày 26 tháng 08 năm 2026"
function findDates(T) {
  const low = T.toLowerCase();
  const out = [];
  const add = (m) => out.push({ iso: isoOf(m), idx: m.index, ctx: low.slice(Math.max(0, m.index - 40), m.index) });
  for (const m of T.matchAll(DATE_RE)) add(m);
  for (const m of T.matchAll(/ng[àa]y\s*(\d{1,2})\s*th[áa]ng\s*(\d{1,2})\s*n[ăa]m\s*(\d{4})/gi)) add(m);
  return out.sort((a, b) => a.idx - b.idx);
}

/**
 * Phân tích phiếu theo loại người dùng chọn: 'dat' (đặt hàng) | 'nhan' (nhận hàng) | 'tn' (thí nghiệm)
 * Trả về { kind, fields } — fields chỉ gồm các ô tìm thấy:
 *  - dat : kichThuocSoLuong = các loại hàng CÓ số lượng đặt
 *  - nhan: ngayGiaoHang
 *  - tn  : soKQTN, ngayKQTN
 * Không truyền kind (hoặc 'auto') thì tự đoán loại phiếu.
 */
export function analyzeSlip(text, lists, pages = [], kind = 'auto') {
  const T = String(text || '');
  const nt = ` ${norm(T)} `;
  const fields = {};

  let k = kind;
  if (k === 'auto') {
    if (extractOrderItems(pages).length || nt.includes(' dat hang ')) k = 'dat';
    else if (nt.includes(' thi nghiem ') || /KQTN/i.test(T)) k = 'tn';
    else k = 'nhan';
  }

  if (k === 'dat') {
    // Không có phương án dự phòng: nếu không nhận ra bảng thì để trống (tốt hơn ghi sai), người dùng nhập tay
    const items = extractOrderItems(pages);
    if (items.length) fields.kichThuocSoLuong = items.join('\n');
  } else if (k === 'nhan') {
    const dates = findDates(T);
    const giao = dates.find((d) => /giao|nh[ạa]n h[àa]ng|nh[ậa]p kho/.test(d.ctx)) || dates[0];
    if (giao) fields.ngayGiaoHang = giao.iso;
  } else {
    const kq = T.match(/(?:KQTN|KQ\s*TN|k[ếe]t\s*qu[ảa]\s*th[íi]\s*nghi[ệe]m|s[ốo]\s*(?:phi[ếe]u|KQ)[^\n]{0,20}?)\s*[:\-#.]?\s*([A-Za-z0-9][A-Za-z0-9\/\-._]{2,})/i);
    if (kq) fields.soKQTN = kq[1];
    const dates = findDates(T);
    const kqd = dates.find((d) => /th[íi]\s*nghi[ệe]m|kqtn|k[ếe]t qu[ảa]/.test(d.ctx)) || dates[0];
    if (kqd) fields.ngayKQTN = kqd.iso;
  }
  return { kind: k, fields };
}

export const parseDocumentFields = (text, lists, pages, kind) => analyzeSlip(text, lists, pages, kind).fields;
