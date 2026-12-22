import { supabase } from '@/lib/supabase';

// Link in trong mã QR khi soạn đề bằng localhost: điện thoại không mở được localhost.
export const LINK_WEB = process.env.NEXT_PUBLIC_SITE_URL || 'https://qssrpo.vercel.app';
export const linkThi = (code) => {
  const o = window.location.origin;
  return `${/\/\/(localhost|127\.)/.test(o) ? LINK_WEB : o}/thi/${code}`;
};

export async function goi(ham, args) {
  const { data, error } = await supabase.rpc(ham, args);
  if (!error) return data;
  if (error.code === 'PGRST202' || error.code === '42883') throw new Error('CHUA_CAI');
  throw new Error(error.message || 'Không kết nối được database');
}

/* ---------- Đọc file ---------- */
// Mỗi dòng là { text, mask }: mask dài bằng text, mỗi ký tự là tổng 1 đậm, 2 gạch chân, 4 màu chữ, 8 tô nền.
const dong = (text) => ({ text, mask: '0'.repeat(text.length) });
const cat = (d, a, b = d.text.length) => {
  while (a < b && /\s/.test(d.text[a])) a++;
  while (b > a && /\s/.test(d.text[b - 1])) b--;
  return { text: d.text.slice(a, b), mask: d.mask.slice(a, b) };
};
const noi = (x, y) => ({ text: `${x.text} ${y.text}`.trim(), mask: x.text ? `${x.mask}0${y.mask}` : y.mask });
export const tuVanBan = (s) => s.split(/\r?\n/).map(dong);

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
async function docDocx(buf) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buf);
  const xml = async (p) => { const f = zip.file(p); return f && new DOMParser().parseFromString(await f.async('string'), 'text/xml'); };
  const doc = await xml('word/document.xml');
  if (!doc) throw new Error('File Word bị hỏng hoặc không đúng định dạng .docx');
  const con = (n, t) => [...(n?.children || [])].find((c) => c.localName === t);
  const val = (n) => n?.getAttributeNS(W, 'val') ?? null;

  // Số thứ tự tự động của Word không nằm trong chữ, phải dựng lại từ numbering.xml.
  const kieu = {};
  const num = await xml('word/numbering.xml');
  if (num) {
    const goc = {};
    for (const a of num.getElementsByTagNameNS(W, 'abstractNum')) {
      goc[a.getAttributeNS(W, 'abstractNumId')] = Object.fromEntries([...a.children].filter((c) => c.localName === 'lvl')
        .map((l) => [l.getAttributeNS(W, 'ilvl'), { fmt: val(con(l, 'numFmt')), mau: val(con(l, 'lvlText')) || '', tu: +(val(con(l, 'start')) || 1) }]));
    }
    for (const n of num.getElementsByTagNameNS(W, 'num')) kieu[n.getAttributeNS(W, 'numId')] = goc[val(con(n, 'abstractNumId'))];
  }
  const dem = {};
  const nhan = (p) => {
    const np = con(con(p, 'pPr'), 'numPr');
    if (!np) return '';
    const id = val(con(np, 'numId')), lv = +(val(con(np, 'ilvl')) || 0), k = kieu[id]?.[lv];
    if (!k || k.fmt === 'bullet' || k.fmt === 'none') return '';
    const d = (dem[id] ||= {});
    d[lv] = (d[lv] ?? k.tu - 1) + 1;
    Object.keys(d).forEach((x) => { if (+x > lv) delete d[x]; });
    if (/Letter/.test(k.fmt)) return `${String.fromCharCode(64 + d[lv])}. `;
    if (k.fmt !== 'decimal') return '';
    return /câu/i.test(k.mau) ? `Câu ${d[lv]}: ` : `${d[lv]}. `;
  };

  const doan = (p) => {
    let text = nhan(p), mask = '0'.repeat(text.length);
    const bat = (n) => n && !['0', 'false', 'none'].includes(val(n));
    for (const r of p.getElementsByTagNameNS(W, 'r')) {
      const pr = con(r, 'rPr'), mau = val(con(pr, 'color')), nen = con(pr, 'shd')?.getAttributeNS(W, 'fill');
      const m = (bat(con(pr, 'b')) ? 1 : 0) + (bat(con(pr, 'u')) ? 2 : 0)
        + (mau && !/^(auto|000000)$/i.test(mau) ? 4 : 0) + (bat(con(pr, 'highlight')) || (nen && !/^(auto|ffffff)$/i.test(nen)) ? 8 : 0);
      for (const c of r.children) {
        const s = c.localName === 't' ? c.textContent : c.localName === 'tab' ? '\t' : c.localName === 'br' ? '\n' : '';
        text += s; mask += m.toString(16).repeat(s.length);
      }
    }
    const ra = []; let i = 0;
    for (const s of text.split('\n')) { ra.push({ text: s, mask: mask.slice(i, i + s.length) }); i += s.length + 1; }
    return ra;
  };
  const ra = [];
  const di = (n) => {
    for (const c of n.children) {
      if (c.localName === 'p') ra.push(...doan(c));
      else if (c.localName === 'tbl') {
        for (const tr of [...c.children].filter((x) => x.localName === 'tr')) {
          const o = [...tr.children].filter((x) => x.localName === 'tc').map((tc) => [...tc.getElementsByTagNameNS(W, 'p')].flatMap(doan));
          if (o.some((x) => x.length > 1)) o.forEach((x) => ra.push(...x));
          else ra.push(o.flat().reduce((x, y) => ({ text: `${x.text}\t${y.text}`, mask: `${x.mask}0${y.mask}` })));
        }
      } else if (c.localName === 'sdt') { const k = con(c, 'sdtContent'); if (k) di(k); }
    }
  };
  di(con(doc.documentElement, 'body'));
  return ra;
}

const chiSo = (v, o) => {
  const s = String(v ?? '').trim();
  if (/^[A-H]\.?$/i.test(s)) return s.toUpperCase().charCodeAt(0) - 65;
  const i = o.findIndex((x) => x.toLowerCase() === s.toLowerCase());
  return i >= 0 ? i : /^[1-8]$/.test(s) ? +s - 1 : -1;
};
export function tuBang(rows) {
  const ra = [];
  for (const r of rows) {
    let c = r.map((x) => String(x ?? '').trim());
    while (c.length && !c.at(-1)) c.pop();
    if (/^\d*$/.test(c[0] || '')) c = c.slice(1);
    if (c.length < 4) continue;
    const o = c.slice(1, -1).filter(Boolean), a = chiSo(c.at(-1), o);
    if (!ra.length && (a < 0 || a >= o.length) && /câu hỏi|nội dung|question/i.test(r.join(' '))) continue;
    ra.push({ q: c[0], o, a: a < o.length ? a : -1 });
  }
  return ra;
}

export async function docFile(file) {
  const duoi = file.name.split('.').pop().toLowerCase();
  if (duoi === 'doc') throw new Error('File .doc đời cũ web không đọc được. Mở bằng Word, chọn Save As và lưu thành .docx rồi đưa lại.');
  if (duoi === 'docx') return { lines: await docDocx(await file.arrayBuffer()) };
  if (duoi === 'txt') return { lines: tuVanBan(await file.text()) };
  if (['xlsx', 'xls', 'csv'].includes(duoi)) {
    const X = await import('xlsx-js-style');
    const wb = duoi === 'csv' ? X.read(await file.text(), { type: 'string' }) : X.read(await file.arrayBuffer());
    return { cau: tuBang(X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false })) };
  }
  throw new Error('Chỉ nhận file .docx, .xlsx, .csv hoặc .txt');
}

/* ---------- Tách câu hỏi có sẵn ---------- */
const CAU = /^\s*(?:câu(?:\s+hỏi)?|question|bài)\s*(\d{1,3})\s*[.:)\-–]?\s*/i;
const SO = /^\s*(\d{1,3})\s*[.):]\s*(?=\S)/;
const CHON = /^\s*(\*?)\s*([A-Ha-h])\s*[.):]\s*/;
const DAP = /^\s*[([]?\s*(?:đáp\s*án(?:\s*đúng)?|đ\/?a|answer|key|trả lời|chọn)\s*(?:là)?\s*[:.\-–]?\s*([A-H])(?![\p{L}\d])/iu;
const BANG = /^(?:\s*(?:câu\s*)?\d{1,3}\s*[.:)\-–]?\s*[A-H](?![\p{L}\d])[\s,;|]*)+$/iu;

export function tachCau(lines) {
  const ds = lines.map((l) => cat(l, 0)).filter((l) => l.text);
  const coCau = ds.filter((l) => CAU.test(l.text)).length >= 2;
  const ra = [], bang = {}, dau = (d) => (d && CHON.exec(d.text)?.[2].toUpperCase()) || '';
  const them = (n, a) => (bang[n] ||= []).push(a.toUpperCase().charCodeAt(0) - 65);
  let c = null, hetDe = false;
  const moi = (n, q) => { c = { n, q, o: [], a: -1 }; ra.push(c); };

  // Tách "A. .. B. .. C. .." nằm chung một dòng.
  const cacChon = (d) => {
    let vt = 0, m;
    while ((m = CHON.exec(d.text.slice(vt)))) {
      const dt = vt + m[0].length, chu = m[2].toUpperCase();
      const sau = String.fromCharCode(chu.charCodeAt(0) + 1);
      const k = new RegExp(`\\s\\*?${sau}\\s*[.)]\\s*(?=\\S)`).exec(d.text.slice(dt));
      const het = k ? dt + k.index : d.text.length;
      if (m[1]) c.a = c.o.length;
      c.o.push(cat(d, dt, het));
      if (!k) break;
      vt = het;
    }
  };

  for (let i = 0; i < ds.length; i++) {
    const d = ds[i], t = d.text; let m;
    if (/^[\s*:]*(?:bảng\s+)?đáp\s*án[\s:.]*$/i.test(t)) { hetDe = ra.length > 0; continue; }
    const cap = [...t.matchAll(/(\d{1,3})\s*[.:)\-–]?\s*([A-H])(?![\p{L}\d])/giu)];
    if (BANG.test(t) && (cap.length > 1 || hetDe)) { cap.forEach((x) => them(+x[1], x[2])); continue; }
    if (/^(?:câu\s*)?[\d\s]+$/i.test(t) && ds[i + 1]) { // bảng 2 hàng: hàng số câu, hàng đáp án
      const s = t.match(/\d+/g), a = ds[i + 1].text.replace(/đáp\s*án|đ\/?a/gi, '').trim().split(/\s+/);
      if (s.length > 1 && a.length === s.length && a.every((x) => /^[A-H]$/i.test(x))) { s.forEach((n, k) => them(+n, a[k])); i++; continue; }
    }
    if (c && c.o.length && (m = DAP.exec(t))) { c.a = m[1].toUpperCase().charCodeAt(0) - 65; c.xong = true; continue; }
    m = CAU.exec(t) || (!coCau && (!c || c.o.length >= 2) && SO.exec(t));
    if (m) {
      hetDe = false;
      const q = cat(d, m[0].length), k = /\s\*?A\s*[.)]\s*(?=\S)/.exec(q.text);
      if (k && /\sB\s*[.)]/.test(q.text.slice(k.index))) { moi(+m[1], cat(q, 0, k.index)); cacChon(cat(q, k.index)); } else moi(+m[1], q);
      continue;
    }
    if (c && CHON.test(t) && dau(d) === String.fromCharCode(65 + c.o.length)) { cacChon(d); continue; }
    if ((!c || c.o.length >= 2) && dau(ds[i + 1]) === 'A') { moi(ra.length + 1, d); continue; }
    if (!c || c.xong || hetDe || /^(chương|phần|bài)\s+[\dIVX]+/i.test(t)) continue;
    if (c.o.length) c.o[c.o.length - 1] = noi(c.o.at(-1), d); else c.q = noi(c.q, d);
  }

  const lan = {};
  return ra.filter((x) => x.q.text && x.o.length >= 2).map((x) => {
    const k = (lan[x.n] = (lan[x.n] ?? -1) + 1);
    let a = x.a;
    if (a < 0 && bang[x.n]) a = bang[x.n][k] ?? -1;
    // Không ghi đáp án thì lấy lựa chọn duy nhất được tô nền, đổi màu, gạch chân hoặc in đậm.
    for (const bit of [8, 4, 2, 1]) {
      if (a >= 0) break;
      const co = x.o.map((o, i) => ([...o.mask].filter((ch) => parseInt(ch, 16) & bit).length > o.text.length / 2 ? i : -1)).filter((i) => i >= 0);
      if (co.length === 1) [a] = co;
    }
    return { q: x.q.text, o: x.o.map((o) => o.text), a: a < x.o.length ? a : -1 };
  });
}

/* ---------- Tạo câu hỏi từ nội dung ---------- */
export const tron = (a, rnd = Math.random) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const thuong = (s) => s.toLowerCase();
const hoa = (s) => s[0].toUpperCase() + s.slice(1);
// Cặp ý trái nhau, dùng để đổi một câu đúng trong bài thành một nhận định sai.
const TRAI = [['cái chung', 'cái riêng'], ['nguyên nhân', 'kết quả'], ['tất nhiên', 'ngẫu nhiên'], ['bản chất', 'hiện tượng'], ['nội dung', 'hình thức'],
  ['vật chất', 'ý thức'], ['tồn tại xã hội', 'ý thức xã hội'], ['lực lượng sản xuất', 'quan hệ sản xuất'], ['cơ sở hạ tầng', 'kiến trúc thượng tầng'],
  ['lý luận', 'thực tiễn'], ['khách quan', 'chủ quan'], ['duy vật', 'duy tâm'], ['biện chứng', 'siêu hình'], ['định tính', 'định lượng'],
  ['trực tiếp', 'gián tiếp'], ['bên trong', 'bên ngoài'], ['giống nhau', 'khác nhau'], ['tăng', 'giảm'], ['trước khi', 'sau khi'], ['tối đa', 'tối thiểu'], ['tích cực', 'tiêu cực']];
const DOI = [['không phụ thuộc vào', 'phụ thuộc vào'], ['phụ thuộc vào', 'không phụ thuộc vào'], ['không thể', 'có thể'], ['chưa đủ', 'đã đủ'], ['chưa', 'đã'], ['có thể', 'không thể'],
  ['quyết định', 'không quyết định'], ['luôn luôn', 'không bao giờ'], ['cần phải', 'không cần'], ['không cần', 'cần'], ['cần', 'không cần']];
const rx = (t, co = 'iu') => new RegExp(`(?<!\\p{L})${t}(?!\\p{L})`, co);
const thay = (s, a, b) => s.replace(rx(a), (m) => (m[0] === m[0].toLowerCase() ? b : hoa(b)));
function lamSai(s) {
  const ra = [];
  if ((s.match(rx('(không|chưa)', 'giu')) || []).length > 1) return ra; // phủ định hai lần, đổi nữa thì rối nghĩa
  for (const [a, b] of TRAI) {
    const x = rx(a).test(s), y = rx(b).test(s);
    // Câu có cả hai vế thì đổi chỗ có thể vẫn đúng ("lý luận và thực tiễn"), nên bỏ qua.
    if (x !== y && s.match(rx(x ? a : b, 'giu')).length === 1) ra.push(thay(s, x ? a : b, x ? b : a));
  }
  for (const [a, b] of DOI) {
    if (!rx(a).test(s)) continue;
    if (a === 'quyết định' && !/(?<!\p{L})quyết định (sự|đến|tới|khả năng|\p{L}+ thức|bản chất|xu hướng)/iu.test(s)) continue;
    if (/(có|không|chưa|đã|góp phần|điều kiện để|trước khi|chỉ)$/iu.test(s.slice(0, s.search(rx(a))).trim())) continue;
    ra.push(thay(s, a, b)); break;
  }
  return ra;
}
// Câu phải tự đứng được khi tách khỏi bài: không trỏ về câu trước, không phải lời dẫn hay lời thoại.
const PHU = /^(đây|đó|điều (này|đó|ấy)|nó|họ|cậu|hắn|nàng|đấy|này|tuy|nhưng|và|hay|hoặc|tức|cũng|mà|còn|song|vậy|như vậy|kết luận|tuy nhiên|do đó|vì vậy|vì thế|bởi vậy|ngược lại|ngoài ra|đồng thời|ví dụ|chẳng hạn|sau đó|khi đó|lúc này|ở đây|đến đây|một là|hai là|ba là|thứ (nhất|hai|ba|tư)|lần thứ|giả sử|mời|hãy|xem|ta bắt đầu|hôm nay|bây giờ)(?!\p{L})/iu;
const TRO = /(?<!\p{L})(ấy|này|đó|kia|nói trên|vừa nêu|dưới đây|sau đây|anh chị|chúng tôi|chúng ta|các bạn|kính thưa|trên sơ đồ|cậu|hắn|nàng|tôi|đề tài|slide|hình \d|bảng \d|nhà xuất bản|nxb|chương \d)(?!\p{L})/iu;
const tuDung = (s) => !PHU.test(s) && !/^(có thể|không|cần|phải|xem|kiểm tra|kiểm soát|đối chiếu|xác định)\s/i.test(s) && !/, (nó|họ) /.test(s) && !TRO.test(s) && !/(?<!\p{L})trên(,|$)/iu.test(s) && (s.match(/“/g) || []).length === (s.match(/”/g) || []).length;

export function taoCau(van, soCau, soChon) {
  // Tách bài thành câu, nhớ câu nằm dưới đề mục nào. "C. Mác", "V.I. Lênin": dấu chấm viết tắt không phải hết câu.
  const cau = [], nhan = [];
  let muc = '', dongTruoc = '';
  for (const [tho, cot] of van.split(/\n+/).flatMap((l) => l.split(/\t+/).map((x, i) => [x, i]))) { // cot > 0: ô bảng, cùng hàng với nhãn bên trái
    const d = tho.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').replace(/^[\s\-–•+*]+/, '').trim();
    if (!d) continue;
    if (/^tài liệu tham khảo/i.test(d)) break;
    const hetCau = /[.;…:]$/.test(d);
    if (!hetCau) {
      const t = d.replace(/^([\dIVX]+[.)]\s*)+/, '');
      if (t.length >= 6 && t.length <= 110) muc = t;
      dongTruoc = t; continue;
    }
    const cs = d.replace(/(?<!\p{L})(\p{Lu}|Ph|TS|PGS|GS|Tr|Nxb|TP)\.\s*(?=\p{Lu})/gu, '$1.').split(/(?<=[.!?…;])\s+(?=[\p{Lu}“"])/u).map((s) => s.replace(/^[\d.)\s]+(?=\p{L})/u, '').trim());
    // Ô bảng hoặc mục nhỏ: một nhãn ngắn, ngay dưới là lời giải thích.
    if (dongTruoc && dongTruoc.length <= 60 && cs[0].length >= 30 && cs[0].length <= 190 && !/[?]$/.test(cs[0]) && !TRO.test(cs[0])) nhan.push({ x: dongTruoc, y: cs[0], vt: cau.length, muc, bang: cot > 0 });
    dongTruoc = '';
    for (const s of cs) if (s.length >= 25 && s.length <= 260 && /^[\p{Lu}“"]/u.test(s) && !/[?!:]$/.test(s) && !cau.some((c) => c.s === s)) cau.push({ s, muc, vt: cau.length });
  }
  const gon = (s) => s.replace(/[.;…\s]+$/, '');
  const dung = [];
  const them = (loai, c, khoa, q, d, n) => { if (n.length >= soChon - 1) dung.push({ loai, vt: c.vt, khoa: thuong(khoa), q, d, n: n.slice(0, soChon - 1) }); };
  // Đáp án nhiễu: dài gần bằng đáp án đúng, không trùng ý.
  const tu = (s) => new Set(thuong(s).match(/\p{L}{2,}/gu) || []);
  const trung = (a, b) => { const x = tu(a), y = tu(b); let k = 0; x.forEach((w) => { if (y.has(w)) k++; }); return k / Math.max(1, Math.min(x.size, y.size)); };
  const nhieu = (d, ds) => {
    const ra = [];
    for (const s of tron(ds.filter((y) => trung(y, d) < 0.6).sort((a, b) => Math.abs(a.length - d.length) - Math.abs(b.length - d.length)).slice(0, soChon * 3))) if (!ra.some((r) => trung(r, s) > 0.7)) ra.push(s);
    return ra;
  };

  // Thêm một đáp án là chính ý đúng bị đổi nghĩa, để phải đọc kỹ mới phân biệt được.
  const kem = (d, ds) => [...tron(lamSai(d)).slice(0, 1), ...nhieu(d, ds)];

  // 1. Định nghĩa: hỏi xuôi "X là gì?" và hỏi ngược "Khái niệm nào...?"
  const dn = [];
  for (const c of cau) {
    const m = /^(?:Trong [^,]{4,60}, )?(.{3,60}?)\s+(là|được hiểu là|bao gồm|gồm)\s+(.{18,190})$/u.exec(gon(c.s));
    if (!m || PHU.test(m[1]) || TRO.test(m[1] + ' ' + m[3]) || /[,:;(“"]/.test(m[1]) || m[1].split(' ').length > 6) continue;
    if (/(^|\s)(đã|đang|sẽ|còn|không|chỉ|cũng|được|bị|phải|vẫn|mà|mang|vừa|coi|xem|và|chính|có|thấy|cho|khi|nếu|muốn|vì|do|ô|cả|câu hỏi|số liệu|mỗi|một|hai|ba|những|các|tại|ở|theo|với|từ)(\s|$)/iu.test(m[1]) || /^(không|do|vì|rất|đã|sẽ|ở|nhờ|để|một trong)(\s|$)|như thế nào|vì sao/i.test(m[3])) continue;
    dn.push({ c, x: m[1], gom: /gồm/.test(m[2]), y: m[3] });
  }
  for (const d of dn) {
    const khac = dn.filter((e) => e.gom === d.gom && thuong(e.x) !== thuong(d.x));
    them('dn', d.c, d.x, d.gom ? `${hoa(d.x)} gồm những gì?` : `Theo tài liệu, “${d.x}” là gì?`, d.y, kem(d.y, khac.map((e) => e.y)));
    if (!d.gom && !thuong(d.y).includes(thuong(d.x))) them('kn', d.c, d.x, `Khái niệm nào được mô tả như sau: “${hoa(d.y)}”?`, d.x, tron([...new Set(khac.filter((e) => !e.gom).map((e) => e.x))]));
  }
  // 2. Nhãn và lời giải thích trong bảng.
  const vanThuong = thuong(van);
  for (const c of nhan) {
    const hoi = /^(vì sao|tại sao|làm thế nào|thế nào).*\?$/iu.test(c.x), x = thuong(c.x);
    // Chỉ hỏi nhãn là khái niệm của bài (được nhắc nhiều lần), không hỏi tên đề mục.
    if (hoi ? !c.bang : (x.split(' ').length > 4 || /[\d.:?]/.test(x) || vanThuong.split(x).length < 4 || thuong(c.y).includes(x))) continue;
    const khac = nhan.filter((e) => thuong(e.x) !== x);
    them('nh', c, c.x, hoi ? `Để trả lời câu hỏi “${c.x}”, tài liệu hướng dẫn điều gì?` : `Đâu là ví dụ hoặc mô tả đúng về “${c.x}”?`, gon(c.y), nhieu(gon(c.y), khac.map((e) => gon(e.y))));
  }
  // 3. Điều kiện và mục đích: "Nếu X, Y", "Muốn X, cần Y", "Sau khi X, Y".
  const dk = [];
  for (const c of cau) {
    const m = /^(Nếu|Muốn|Để|Khi|Sau khi|Trước khi)\s+([^,]{12,120}),\s+(?:thì\s+)?(.{18,170})$/u.exec(gon(c.s));
    if (m && !TRO.test(`${m[2]} ${m[3]}`) && !PHU.test(m[3]) && !rx('(cần|phải)').test(m[2]) && !/^(còn là|còn)\s/.test(m[2]) && !/(vì sao|thế nào|hay không|chưa)$/i.test(m[3])) dk.push({ c, k: m[1], x: m[2], y: m[3], can: /^(ta |chúng ta |người \p{L}+ |kỹ sư )?(cần|phải|nên)\s/iu.test(m[3]) });
  }
  for (const d of dk) {
    const cung = dk.filter((e) => e !== d && e.can === d.can).map((e) => e.y), ds = nhieu(d.y, cung);
    if (ds.length < soChon - 1) ds.push(...nhieu(d.y, dk.filter((e) => e.can !== d.can).map((e) => e.y)));
    them('dk', d.c, d.x, `Theo tài liệu, ${thuong(d.k)} ${d.x} thì ${d.can ? 'cần làm gì' : 'nhận định nào đúng'}?`, d.y, [...tron(lamSai(d.y)).slice(0, 1), ...ds]);
  }
  // 4. Nhận định đúng, nhận định sai: đáp án sai là câu trong bài đã bị đổi ý.
  const nd = cau.filter((c) => c.s.length >= 45 && c.s.length <= 210 && tuDung(c.s) && !/^\p{Lu}\p{L}*\s(\p{Lu}\p{L}*\s)+/u.test(c.s)).map((c) => ({ ...c, sai: lamSai(gon(c.s)) }));
  const doi = nd.filter((c) => c.sai.length);
  const gan = (c, ds) => tron(ds.filter((e) => e !== c && e.s !== c.s && trung(e.s, c.s) < 0.7)).sort((a, b) => Math.floor(Math.abs(a.vt - c.vt) / 8) - Math.floor(Math.abs(b.vt - c.vt) / 8)).slice(0, soChon - 1);
  const ve = (c, g) => (c.muc && !/\?$/.test(c.muc) && g.every((e) => e.muc === c.muc) ? `Về “${c.muc}”, nhận định nào sau đây` : 'Nhận định nào sau đây');
  for (const c of nd) { const g = gan(c, doi); them('dung', c, `d${c.vt}`, `${ve(c, g)} đúng với tài liệu?`, gon(c.s), g.map((e) => tron(e.sai)[0])); }
  for (const c of doi) { const g = gan(c, nd); them('sai', c, `s${c.vt}`, `${ve(c, g)} KHÔNG đúng với tài liệu?`, tron(c.sai)[0], g.map((e) => gon(e.s))); }

  // Mỗi câu văn hỏi một lần, mỗi khái niệm tối đa hai lần, câu nhận định không quá nửa đề, rải đều cả bài.
  const chon = [], dem = {}, daVt = new Set(), soLoai = {}, daDung = new Set();
  const MUC = { dk: 0, dn: 0, kn: 0, nh: 0, dung: 2, sai: 2 }, HAN = { dung: Math.ceil(soCau * 0.3), sai: Math.ceil(soCau * 0.25) };
  const lay = (x, noi) => {
    if (chon.length >= soCau || daVt.has(x.vt) || (dem[x.khoa] || 0) >= 2 || daDung.has(x.d) || (!noi && (soLoai[x.loai] || 0) >= (HAN[x.loai] ?? soCau))) return false;
    daVt.add(x.vt); daDung.add(x.d); dem[x.khoa] = (dem[x.khoa] || 0) + 1; soLoai[x.loai] = (soLoai[x.loai] || 0) + 1; chon.push(x); return true;
  };
  const tong = Math.max(1, cau.length), nhom = Array.from({ length: soCau }, () => []);
  dung.forEach((x) => nhom[Math.min(soCau - 1, Math.floor((x.vt / tong) * soCau))].push(x));
  for (const g of nhom) tron(g).sort((a, b) => MUC[a.loai] - MUC[b.loai]).some((x) => lay(x));
  const con = tron(dung).sort((a, b) => MUC[a.loai] - MUC[b.loai]);
  for (const x of con) lay(x);
  for (const x of con) lay(x, true);
  return chon.sort((a, b) => a.vt - b.vt).map((x) => {
    const o = tron([x.d, ...x.n]);
    return { q: x.q, o: o.map(hoa), a: o.indexOf(x.d) };
  });
}

// Bài ngắn thì kèm luôn nội dung vào câu lệnh, chỉ cần dán một lần.
export const kemNoiDung = (van) => van.length <= 60000;
export const cauLenhAI = (soCau, soChon, van = '') => `Bạn là giảng viên ra đề. Dựa hoàn toàn vào ${kemNoiDung(van) ? 'NỘI DUNG BÀI ở cuối tin nhắn này' : 'file tôi đính kèm'}, hãy soạn ${soCau} câu hỏi trắc nghiệm tiếng Việt, mỗi câu ${soChon} đáp án và chỉ 1 đáp án đúng.
Yêu cầu:
- KHÔNG ra dạng điền vào chỗ trống, không hỏi học thuộc câu chữ.
- Khoảng 30% câu hiểu khái niệm, 40% câu tình huống thực tế ngắn (nêu sự việc rồi hỏi nên hiểu hoặc xử lý thế nào), 30% câu so sánh, tìm nguyên nhân hoặc phát hiện lập luận sai.
- Câu hỏi đọc riêng vẫn hiểu, không viết "theo đoạn trên".
- Đáp án sai phải là lỗi hiểu nhầm hay gặp, cùng kiểu câu và dài gần bằng đáp án đúng. Không dùng "Tất cả đều đúng", "Cả A và B".
- Rải đều cả bài, không lặp ý, vị trí đáp án đúng thay đổi, không hỏi điều không có trong bài.
Chỉ trả về đúng mẫu sau, không thêm chữ nào khác:

Câu 1: Nội dung câu hỏi
${'ABCDEFGH'.slice(0, soChon).split('').map((c) => `${c}. Nội dung`).join('\n')}
Đáp án: B${van && kemNoiDung(van) ? `\n\nNỘI DUNG BÀI:\n${van}` : ''}`;

// Tên lấy từ tên file hay có gạch dưới: Bai_giang_Triet -> Bai giang Triet.
export const tenDe = (s) => String(s || '').replace(/_+/g, ' ').trim();

// Thời gian làm bài chia đều cho số câu.
export const giayMoiCau = (phut, soCau) => (phut * 60) / soCau;
export const chuMoiCau = (phut, soCau) => {
  const g = Math.floor(giayMoiCau(phut, soCau)), m = Math.floor(g / 60), d = g % 60;
  return [m && `${m} phút`, (d || !m) && `${d} giây`].filter(Boolean).join(' ');
};
