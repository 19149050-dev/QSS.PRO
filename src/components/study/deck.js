// Đọc mã bài thuyết trình và dàn thành các khối theo inch (khổ 13,333 x 7,5).
// SlideStage.jsx (xem trước) và pptx.js (xuất file) cùng dùng kết quả này nên hai bên giống nhau.
export const W = 13.333;
export const H = 7.5;

export const GIAO_DIEN = {
  congtruong: { ten: 'công trường', bg: 'FFFFFF', fg: '1B2430', muted: '596573', panel: 'EEF1F4', line: 'CBD2D9', accent: 'C2410C', onAccent: 'FFFFFF', head: 'Segoe UI', body: 'Segoe UI', mau: ['C2410C', '1D4E89', '6B7785', 'E0A030', '3D7A5A'] },
  dem: { ten: 'đêm', bg: '12171D', fg: 'F3F5F7', muted: 'A9B4C0', panel: '1F272F', line: '3A4551', accent: 'FFC533', onAccent: '12171D', head: 'Segoe UI', body: 'Segoe UI', mau: ['FFC533', '5BB0F0', 'F07F5A', '8AD0A8', 'B8C2CC'] },
  hocthuat: { ten: 'học thuật', bg: 'FFFFFF', fg: '172A45', muted: '55647A', panel: 'EDF1F7', line: 'C5CFDD', accent: '1F4B8F', onAccent: 'FFFFFF', head: 'Cambria', body: 'Segoe UI', mau: ['1F4B8F', 'B5482E', '7A8CA5', 'D09A2C', '3B7D74'] },
  xanhreu: { ten: 'xanh rêu', bg: '12352F', fg: 'F1F6F3', muted: 'AFC7BE', panel: '1C473F', line: '3C6A60', accent: 'F0B94A', onAccent: '12352F', head: 'Cambria', body: 'Segoe UI', mau: ['F0B94A', '7FC8B2', 'EF8A66', 'C9DDD5', '6FA3DD'] },
};
export const BO_CUC = { bia: 'bìa', chuong: 'chương', y: 'ý', the: 'thẻ', so: 'số', moc: 'mốc', cot: 'cột', bieudo: 'biểu đồ', bang: 'bảng', trich: 'trích', anh: 'ảnh', ket: 'kết' };
export const CHUYEN = { morph: 'morph', mo: 'mờ', day: 'đẩy', quet: 'quét', khong: 'không' };
export const HIEU_UNG = { bay: 'bay', mo: 'mờ', phong: 'phóng', quet: 'quét', khong: 'không' };
const KIEU = { cot: 'cột', duong: 'đường', tron: 'tròn' };
const BAM = { co: 'có', khong: 'không' };

const KHOA_CHUNG = { ten: null, giaodien: GIAO_DIEN, chuyen: CHUYEN, hieuung: HIEU_UNG, bam: BAM };
const KHOA_SLIDE = { bocuc: BO_CUC, chuyen: CHUYEN, hieuung: HIEU_UNG, bam: BAM, kieu: KIEU, anh: null, nguon: null, nhan: null, ghichu: null };

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const tenGiaTri = (v) => (typeof v === 'string' ? v : v.ten);
const oCuaDong = (s) => s.split('|').map((x) => x.trim());

export function docSo(s) {
  const t = String(s ?? '').replace(/[%\s]/g, '');
  const n = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.');
  return n === '' ? NaN : Number(n);
}

// ---------- Đọc mã ----------
export function docMa(ma) {
  const loi = [];
  const chung = { ten: 'Bài thuyết trình', giaodien: 'congtruong', chuyen: 'morph', hieuung: 'bay', bam: 'khong' };
  const slides = [];
  let s = null;
  const moi = (dong) => { s = { dong, tieuDe: '', phu: '', y: [], cot: [], bang: [], trich: [], ghichu: [] }; slides.push(s); };

  ma.split(/\r?\n/).forEach((raw, i) => {
    const dong = i + 1;
    const t = raw.trim();
    if (/^-{3,}$/.test(t)) { moi(dong); return; }
    if (!t || t.startsWith('//')) return;

    const kv = t.match(/^([\p{L}\s]{1,12}):\s*(.*)$/u);
    const k = kv && slug(kv[1]);
    const bangKhoa = s ? KHOA_SLIDE : KHOA_CHUNG;
    if (k && Object.hasOwn(bangKhoa, k)) {
      const chon = bangKhoa[k];
      const v = kv[2].trim();
      const dat = s || chung;
      if (k === 'ghichu') s.ghichu.push(v);
      else if (!chon) dat[k] = v;
      else if (Object.hasOwn(chon, slug(v))) dat[k] = slug(v);
      else loi.push({ dong, tin: `"${v}" không có trong ${kv[1].trim()}. Dùng: ${Object.values(chon).map(tenGiaTri).join(', ')}.` });
      return;
    }
    if (!s) { loi.push({ dong, tin: 'Trước dấu --- đầu tiên chỉ đặt: tên, giao diện, chuyển, hiệu ứng, bấm.' }); return; }

    if (t.startsWith('### ')) s.cot.push({ ten: t.slice(4).trim(), y: [] });
    else if (t.startsWith('## ')) s.phu = t.slice(3).trim();
    else if (t.startsWith('# ')) s.tieuDe = t.slice(2).trim();
    else if (t.startsWith('> ')) s.trich.push(t.slice(2).trim());
    else if (t.startsWith('|')) {
      const o = oCuaDong(t.replace(/^\||\|$/g, ''));
      if (!o.every((x) => /^:?-+:?$/.test(x))) s.bang.push(o);
    } else {
      const o = /^[-*]\s+/.test(t) ? oCuaDong(t.replace(/^[-*]\s+/, '')) : null;
      const y = o ? { a: o[0], b: o.slice(1).join(' | '), o } : { a: t, b: '', o: [t], tron: true };
      (s.cot.length ? s.cot[s.cot.length - 1].y : s.y).push(y);
    }
  });

  slides.forEach((x, i) => {
    x.bocuc ||= x.bang.length ? 'bang' : x.trich.length ? 'trich' : x.cot.length ? 'cot' : i === 0 ? 'bia' : 'y';
    x.chuyen ||= chung.chuyen;
    x.hieuung ||= chung.hieuung;
    x.bam ||= chung.bam;
  });
  if (!slides.length) loi.push({ dong: 1, tin: 'Chưa có slide nào. Thêm một dòng --- để bắt đầu slide.' });
  return { chung, slides, loi };
}

// ---------- Đo chữ ----------
const GIAN = 1.2; // khoảng cách dòng, dùng chung với CSS và PPTX
let but;
function rong(text, size, bold, font) {
  if (but === undefined) but = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!but) return (text.length * size * 0.55) / 72;
  but.font = `${bold ? 700 : 400} 100px "${font}", sans-serif`;
  return (but.measureText(text).width / 100) * (size / 72);
}
function soDong(text, w, size, bold, font) {
  const cach = rong(' ', size, bold, font);
  let n = 1;
  let x = 0;
  for (const tu of text.split(/\s+/)) {
    const r = rong(tu, size, bold, font);
    if (x && x + cach + r > w) { n += 1; x = 0; }
    if (r > w) { n += Math.ceil(r / w) - 1; x = r % w; } else x += (x ? cach : 0) + r;
  }
  return n;
}
const cao = (text, w, size, bold, font) => (text ? (soDong(text, w * 0.96, size, bold, font) * size * GIAN) / 72 : 0);

// ---------- Dàn trang ----------
export function danTrang(deck, i, anhCuaBai = {}) {
  const s = deck.slides[i];
  const g = GIAO_DIEN[deck.chung.giaodien];
  const n = deck.slides.length;
  const els = [];
  const canh = [];
  const bao = (tin) => { if (!canh.includes(tin)) canh.push(tin); };
  const them = (t, x, y, w, h, o = {}) => els.push({ t, x, y, w, h, b: 0, ...o });
  const hinh = (x, y, w, h, fill, o) => them('shape', x, y, w, h, { fill, shape: 'rect', ...o });
  const chu = (text, x, y, w, h, o) => { if (text) them('text', x, y, w, h, { text, size: 18, color: g.fg, align: 'left', valign: 'top', font: g.body, ...o }); };
  // Cỡ chữ lớn nhất để mọi đoạn trong ds đều vừa ô w x h.
  const vua = (ds, w, h, max, min, bold = false, font = g.body) => {
    let size = max;
    while (size > min && ds.some((x) => cao(x, w, size, bold, font) > h || x.split(/\s+/).some((tu) => rong(tu, size, bold, font) > w * 0.96))) size -= 1;
    if (ds.some((x) => cao(x, w, size, bold, font) > h * 1.02)) bao('Slide có quá nhiều chữ, nên tách thành 2 slide.');
    return size;
  };
  const anh = (x, y, w, h, o) => {
    const src = /^https?:\/\//i.test(s.anh) ? s.anh : anhCuaBai[s.anh];
    if (src) them('img', x, y, w, h, { src, alt: s.tieuDe || 'Ảnh minh họa', ...o });
    else {
      bao(`Chưa có ảnh "${s.anh}". Bấm Chèn ảnh để thêm.`);
      hinh(x, y, w, h, g.panel);
      chu('Chưa có ảnh', x, y, w, h, { align: 'center', valign: 'middle', color: g.muted });
    }
  };
  const khungMau = (x, y, w, h) => hinh(x, y, w, h, g.accent, { ten: '!!khung' });
  const gioiHan = (ds, max) => { if (ds.length > max) bao(`Bố cục "${BO_CUC[s.bocuc]}" chỉ hiện tối đa ${max} mục.`); return ds.slice(0, max); };

  const L = 0.95;
  const bc = s.bocuc;
  const noiDung = !['bia', 'chuong', 'trich', 'ket'].includes(bc);
  const coAnhPhai = bc === 'y' && s.anh;
  const R = coAnhPhai ? 7.7 : W - 0.95;
  const w = R - L;
  let top = 1.95;
  const day = 6.45;

  if (noiDung) {
    khungMau(0, 0, 0.28, H);
    const size = vua([s.tieuDe], w, 1.15, 34, 20, true, g.head);
    chu(s.tieuDe, L, 0.5, w, 1.15, { size, bold: true, valign: 'middle', font: g.head });
    if (s.phu) { chu(s.phu, L, 1.62, w, 0.45, { size: vua([s.phu], w, 0.45, 17, 12), color: g.muted }); top = 2.35; }
  }
  const caoVung = day - top;
  if (!['y', 'anh'].includes(bc) && s.y.some((x) => x.tron)) bao('Dòng chữ thường chỉ hiện ở bố cục "ý". Ở bố cục này hãy bắt đầu dòng bằng dấu -.');
  const y = s.y.filter((x) => !x.tron);

  if (bc === 'bia') {
    khungMau(9, 0, W - 9, H);
    if (s.anh) anh(9.35, 0, W - 9.35, H, { b: 1 });
    const size = vua([s.tieuDe], 7.4, 2.9, 50, 26, true, g.head);
    chu(s.tieuDe, L, 1.4, 7.4, 2.9, { size, bold: true, valign: 'bottom', font: g.head, b: 1 });
    chu(s.phu, L, 4.5, 7.4, 0.95, { size: vua([s.phu], 7.4, 0.95, 22, 14), color: g.muted, b: 2 });
    y.slice(0, 3).forEach((x, k) => chu([x.a, x.b].filter(Boolean).join(': '), L, 5.65 + k * 0.38, 7.4, 0.38, { size: 15, b: 3 }));
  } else if (bc === 'chuong') {
    khungMau(0, 0, W, H);
    const size = vua([s.tieuDe], 10.6, 2.6, 58, 28, true, g.head);
    chu(s.tieuDe, L, 1.9, 10.6, 2.6, { size, bold: true, valign: 'bottom', color: g.onAccent, font: g.head, b: 1 });
    chu(s.phu, L, 4.7, 10.6, 1.1, { size: vua([s.phu], 10.6, 1.1, 22, 14), color: g.onAccent, b: 2 });
  } else if (bc === 'trich') {
    khungMau(0, 0, 3.4, H);
    chu('“', 0, 1.7, 3.4, 3.6, { size: 200, bold: true, color: g.onAccent, align: 'center', font: 'Georgia' });
    const q = s.trich.join(' ');
    if (!q) bao('Thêm câu trích bằng dòng bắt đầu bằng dấu >.');
    chu(q, 4.3, 1.1, 8, 4.1, { size: vua([q], 8, 4.1, 36, 18, false, g.head), valign: 'middle', font: g.head, b: 1 });
    chu(s.nguon, 4.3, 5.5, 8, 0.8, { size: vua([s.nguon || ''], 8, 0.8, 17, 12), color: g.muted, b: 2 });
  } else if (bc === 'ket') {
    khungMau(0, 5.2, W, H - 5.2);
    const size = vua([s.tieuDe], 11.4, 2.4, 54, 26, true, g.head);
    chu(s.tieuDe, L, 1, 11.4, 2.4, { size, bold: true, valign: 'bottom', font: g.head, b: 1 });
    chu(s.phu, L, 3.6, 11.4, 1, { size: vua([s.phu], 11.4, 1, 22, 14), color: g.muted, b: 2 });
    y.slice(0, 3).forEach((x, k) => chu([x.a, x.b].filter(Boolean).join(': '), L, 5.65 + k * 0.42, 11.4, 0.42, { size: 16, color: g.onAccent, b: 3 }));
  } else if (bc === 'y') {
    if (s.anh) anh(8.3, 0, W - 8.3, H, { b: 1 });
    const ds = gioiHan(s.y, 8);
    const hang = Math.min(ds.some((x) => x.b) ? 1.25 : 0.95, caoVung / Math.max(1, ds.length));
    const cw = w - 0.45;
    let a = 24;
    let b = 17;
    const caoY = (x) => cao(x.a, x.tron ? w : cw, a, !!x.b, g.body) + (x.b ? cao(x.b, cw, b, false, g.body) + 0.04 : 0);
    while (a > 13 && ds.some((x) => caoY(x) > hang - 0.1)) { a -= 1; b = Math.max(12, Math.round(a * 0.72)); }
    if (ds.some((x) => caoY(x) > hang)) bao('Slide có quá nhiều chữ, nên tách thành 2 slide.');
    ds.forEach((x, k) => {
      const yy = top + k * hang;
      const ha = cao(x.a, x.tron ? w : cw, a, !!x.b, g.body);
      if (!x.tron) hinh(L, yy + (a * GIAN) / 144 - 0.07, 0.14, 0.14, g.accent, { b: k + 1 });
      chu(x.a, x.tron ? L : L + 0.45, yy, x.tron ? w : cw, ha, { size: a, bold: !!x.b, b: k + 1 });
      chu(x.b, L + 0.45, yy + ha + 0.04, cw, Math.max(0.2, hang - ha - 0.04), { size: b, color: g.muted, b: k + 1 });
    });
  } else if (bc === 'the') {
    const ds = gioiHan(y, 6);
    const cot = ds.length === 4 ? 2 : Math.min(3, ds.length || 1);
    const hg = Math.ceil(ds.length / cot) || 1;
    const k = 0.3;
    const cw = (w - k * (cot - 1)) / cot;
    const ch = Math.min(hg === 1 ? 3.6 : 9, (caoVung - k * (hg - 1)) / hg);
    const tw = cw - 0.7;
    const a = vua(ds.map((x) => x.a), tw, Math.min(1.2, ch * 0.4), 22, 13, true);
    const ha = Math.max(0, ...ds.map((x) => cao(x.a, tw, a, true, g.body)));
    const hb = ch - 0.6 - ha - 0.12;
    const b = vua(ds.map((x) => x.b), tw, hb, 19, 11);
    ds.forEach((x, j) => {
      const xx = L + (j % cot) * (cw + k);
      const yy = top + Math.floor(j / cot) * (ch + k);
      hinh(xx, yy, cw, ch, g.panel, { shape: 'round', b: j + 1 });
      chu(x.a, xx + 0.35, yy + 0.3, tw, ha, { size: a, bold: true, b: j + 1 });
      chu(x.b, xx + 0.35, yy + 0.42 + ha, tw, hb, { size: b, color: g.muted, b: j + 1 });
    });
  } else if (bc === 'so') {
    const ds = gioiHan(y, 4);
    const cw = w / (ds.length || 1);
    const tw = cw - 0.5;
    const a = vua(ds.map((x) => x.a), tw, 1.5, 88, 28, true, g.head);
    const b = vua(ds.map((x) => x.b), tw, 1.7, 20, 13);
    ds.forEach((x, j) => {
      const xx = L + j * cw;
      if (j) hinh(xx - 0.27, top + 0.45, 0.02, 3.1, g.line);
      chu(x.a, xx, top + 0.3, tw, 1.55, { size: a, bold: true, color: g.accent, valign: 'bottom', font: g.head, b: j + 1 });
      chu(x.b, xx, top + 2, tw, 1.7, { size: b, b: j + 1 });
    });
  } else if (bc === 'moc') {
    const ds = gioiHan(y, 6);
    const cw = w / (ds.length || 1);
    const tw = cw - 0.25;
    const truc = top + 1.35;
    const a = vua(ds.map((x) => x.a), tw, 0.9, 28, 13, true, g.head);
    const b = vua(ds.map((x) => x.b), tw, day - truc - 0.4, 17, 11);
    hinh(L, truc - 0.02, w, 0.04, g.line);
    ds.forEach((x, j) => {
      const xx = L + j * cw;
      hinh(xx, truc - 0.13, 0.26, 0.26, g.accent, { shape: 'ellipse', b: j + 1 });
      chu(x.a, xx, truc - 1.2, tw, 0.95, { size: a, bold: true, valign: 'bottom', font: g.head, b: j + 1 });
      chu(x.b, xx, truc + 0.35, tw, day - truc - 0.4, { size: b, color: g.muted, b: j + 1 });
    });
  } else if (bc === 'cot') {
    const ds = gioiHan(s.cot, 3);
    if (!ds.length) bao('Bố cục "cột" cần các dòng ### Tên cột.');
    const k = 0.6;
    const cw = (w - k * (ds.length - 1)) / (ds.length || 1);
    const a = vua(ds.map((x) => x.ten), cw, 0.8, 22, 14, true);
    let b = 19;
    const caoCot = (c) => c.y.reduce((t, x) => t + cao([x.a, x.b].filter(Boolean).join(': '), cw - 0.3, b, false, g.body) + 0.14, 0);
    while (b > 12 && ds.some((c) => caoCot(c) > caoVung - 1.05)) b -= 1;
    if (ds.some((c) => caoCot(c) > caoVung - 1)) bao('Slide có quá nhiều chữ, nên tách thành 2 slide.');
    ds.forEach((c, j) => {
      const xx = L + j * (cw + k);
      chu(c.ten, xx, top, cw, 0.8, { size: a, bold: true, valign: 'bottom', b: j + 1 });
      hinh(xx, top + 0.88, cw, 0.04, j ? g.line : g.accent, { b: j + 1 });
      let yy = top + 1.1;
      c.y.forEach((x) => {
        const t = [x.a, x.b].filter(Boolean).join(': ');
        const h = cao(t, cw - 0.3, b, false, g.body);
        hinh(xx, yy + (b * GIAN) / 144 - 0.05, 0.1, 0.1, g.muted, { shape: 'ellipse', b: j + 1 });
        chu(t, xx + 0.3, yy, cw - 0.3, h, { size: b, b: j + 1 });
        yy += h + 0.14;
      });
    });
  } else if (bc === 'bieudo') {
    const kieu = s.kieu || 'cot';
    const ds = gioiHan(y, 12);
    const soChuoi = kieu === 'tron' ? 1 : Math.min(g.mau.length, Math.max(1, ...ds.map((x) => x.o.length - 1)));
    const ten = s.nhan ? oCuaDong(s.nhan) : [];
    const chuoi = Array.from({ length: soChuoi }, (_, c) => ({ ten: ten[c] || (soChuoi > 1 ? `Chuỗi ${c + 1}` : s.tieuDe || 'Giá trị'), gt: ds.map((x) => docSo(x.o[c + 1])) }));
    if (!ds.length || chuoi.some((c) => c.gt.some((v) => !Number.isFinite(v)))) {
      bao('Biểu đồ cần mỗi dòng dạng: - Nhãn | số.');
      chu('Chưa đủ số liệu cho biểu đồ', L, top, w, 1, { color: g.muted });
    } else if (kieu === 'tron' && (chuoi[0].gt.some((v) => v < 0) || !chuoi[0].gt.some((v) => v > 0))) {
      bao('Biểu đồ tròn cần các số không âm và có ít nhất một số lớn hơn 0.');
    } else them('chart', L, top, w, caoVung, { kieu, nhan: ds.map((x) => x.a), chuoi, mau: g.mau, g, chuGiai: soChuoi > 1 || kieu === 'tron', b: 1 });
  } else if (bc === 'bang') {
    const hg = gioiHan(s.bang, 10);
    if (!hg.length) bao('Bố cục "bảng" cần các dòng dạng: | ô 1 | ô 2 |.');
    else {
      const c = Math.max(...hg.map((r) => r.length));
      const rows = hg.map((r) => Array.from({ length: c }, (_, k) => r[k] || ''));
      const rh = Math.min(0.72, caoVung / rows.length);
      const size = vua(rows.flat(), w / c - 0.3, rh - 0.12, 18, 11, true);
      them('table', L, top, w, rh * rows.length, { rows, rh, size, g, b: 1 });
    }
  } else if (bc === 'anh') {
    if (s.anh) anh(L, top, w, caoVung, { b: 1 });
    else bao('Bố cục "ảnh" cần dòng ảnh: tên-file.');
  }

  if (noiDung) {
    if (s.nguon) chu(s.nguon, L, 6.62, w - 1.4, 0.4, { size: vua([s.nguon], w - 1.4, 0.4, 12, 9), color: g.muted, valign: 'middle' });
    if (!coAnhPhai) chu(`${i + 1}`, W - 1.95, 6.62, 1, 0.4, { size: 12, color: g.muted, align: 'right', valign: 'middle' });
    hinh(0, H - 0.09, (W * (i + 1)) / n, 0.09, g.accent, { ten: '!!tiendo' });
  }
  return { els, canh, bg: g.bg, soBuoc: Math.max(0, ...els.map((e) => e.b)) };
}
