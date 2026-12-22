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
const HU = new Set(('và là của các những một có được không trong cho với để từ này đó khi thì mà ở về theo đã đang sẽ cũng như hay hoặc bởi vì nên nếu do tại trên dưới sau trước ra vào lên xuống đến tới rất nhiều ít hơn nhất mọi mỗi cả chỉ vẫn còn lại nữa rằng gì nào đây kia ấy nó họ ta chúng tôi mình phải cần thể bị qua giữa bằng nhau khác cùng tức ví dụ vậy thế việc sự cái con người điều nhưng tuy song đều hai ba bốn năm số thứ nhằm thông gồm làm luôn khi').split(' '));
const thuong = (s) => s.toLowerCase();
const XAU = /^(đây|đó|điều|nó|họ|đấy|này|tuy|nếu|khi|vì|do|nhưng|như|theo|trong|với|để|từ|và|hay|hoặc|tức|có|không|chúng|ta|cũng|mà|bởi|còn|song|ở|đồng thời|ngoài|mặt|vậy|cho|đến|trên|bên|thứ|một là|hai là|ba là|ông|bà|thực chất|kết quả|sở dĩ|\d)/i;

export function taoCau(van, soCau, soChon) {
  // "C. Mác", "V.I. Lênin": dấu chấm viết tắt không phải hết câu.
  const cau = [...new Set(van.replace(/(?<!\p{L})(\p{Lu}|Ph|TS|PGS|GS|Tr|Nxb)\.\s*(?=\p{Lu})/gu, '$1.').split(/\n+|(?<=[.!?…])\s+(?=[\p{Lu}“"])/u).map((s) => s.replace(/\s+/g, ' ').replace(/^[\s\-–•+*.\d)]+/, '').trim())
    .filter((s) => s.length >= 45 && s.length <= 280 && /[.;…]$/.test(s) && !/[?]/.test(s) && /^\p{Lu}/u.test(s)))];
  const viTri = new Map(cau.map((s, i) => [s, i]));

  // Thuật ngữ: cụm 2-4 tiếng lặp lại, hai bên thay đổi (để không cắt giữa từ).
  const cum = new Map();
  for (const s of cau) {
    for (const v of s.split(/[,;:.()“”"!?…–\-\/]+/)) {
      const t = v.trim().split(/\s+/).filter(Boolean);
      for (let n = 2; n <= 4; n++) for (let i = 0; i + n <= t.length; i++) {
        const w = t.slice(i, i + n), k = thuong(w.join(' '));
        if (HU.has(thuong(w[0])) || HU.has(thuong(w[n - 1])) || w.some((x) => !/^\p{L}+$/u.test(x) || x.length < 2)) continue;
        const e = cum.get(k) || { k, n, d: 0, tr: {}, ph: {}, mat: {} };
        const cong = (o, x) => { o[x] = (o[x] || 0) + 1; };
        e.d++; cong(e.tr, i ? thuong(t[i - 1]) : `^${e.d}`); cong(e.ph, i + n < t.length ? thuong(t[i + n]) : `$${e.d}`);
        if (i) cong(e.mat, w.join(' '));
        cum.set(k, e);
      }
    }
  }
  const nguong = cau.length > 150 ? 4 : 2;
  // Một tiếng đứng cạnh chiếm quá 40% số lần thì cụm này đang bị cắt giữa chừng.
  const tron2 = (o, d) => Math.max(...Object.values(o)) <= Math.max(1, d * 0.4);
  const thuat = [...cum.values()].filter((e) => e.d >= nguong && tron2(e.tr, e.d) && tron2(e.ph, e.d));
  const mat = (e) => Object.entries(e.mat).sort((a, b) => b[1] - a[1])[0]?.[0] || e.k; // giữ chữ hoa của tên riêng
  const laThuat = new Set(thuat.map((e) => e.k));
  const dung = [];

  // Dạng 1: "X là ..." hỏi đúng định nghĩa.
  const dn = [];
  for (const s of cau) {
    const m = /^(.{4,70}?)\s+(là|được hiểu là|bao gồm|gồm có)\s+(.{25,170})[.;…]$/u.exec(s);
    if (!m || XAU.test(m[1]) || /[,:;(]/.test(m[1]) || m[1].split(' ').length > 9 || /^(không|do|vì|rất|đã|sẽ|ở|nhờ|để)\b/i.test(m[3])) continue;
    const x = thuong(m[1]);
    if (/(^|\s)(đã|đang|sẽ|còn|không|chỉ|cũng|được|bị|phải|vẫn|mà|coi|xem|đây|đó|này|ấy|và|chính)(\s|$)/.test(x)) continue;
    if (!laThuat.has(x) && !(/^(sự|mối|bản chất|nguồn gốc|vai trò|đặc trưng|đặc điểm|quy luật|phép|chủ nghĩa|phạm trù|khái niệm|phương pháp|học thuyết|mục đích|mục tiêu|nguyên tắc|chức năng|nội dung|đối tượng) /.test(x) && x.split(' ').length <= 8)) continue;
    dn.push({ s, x: m[1].replace(/[“”"]/g, ''), v: m[2], y: m[3] });
  }
  for (const d of dn) {
    const gom = /gồm/.test(d.v);
    const nhieu = dn.filter((e) => e !== d && /gồm/.test(e.v) === gom && thuong(e.x) !== thuong(d.x) && e.y !== d.y)
      .sort((a, b) => Math.abs(a.y.length - d.y.length) - Math.abs(b.y.length - d.y.length)).slice(0, (soChon - 1) * 2);
    if (nhieu.length >= soChon - 1) dung.push({ vt: viTri.get(d.s), khoa: thuong(d.x), uu: 0, q: `Theo tài liệu, “${d.x}” ${gom ? 'gồm' : 'là'}:`, d: d.y, n: tron(nhieu).slice(0, soChon - 1).map((e) => e.y) });
  }
  // Dạng 2: điền vào chỗ trống.
  for (const s of cau) {
    const l = thuong(s);
    const e = thuat.filter((x) => new RegExp(`(?<!\\p{L})${x.k}(?!\\p{L})`, 'u').test(l)).sort((a, b) => b.n - a.n || b.d - a.d)[0];
    if (!e || s.length < 60) continue;
    const nhieu = thuat.filter((x) => x.k !== e.k && x.n === e.n && !l.includes(x.k) && !x.k.split(' ').every((w) => e.k.includes(w)))
      .sort((a, b) => Math.abs(a.d - e.d) - Math.abs(b.d - e.d)).slice(0, soChon * 4);
    if (nhieu.length < soChon - 1) continue;
    dung.push({ vt: viTri.get(s), khoa: e.k, uu: e.n >= 3 ? 1 : 2, q: `Điền vào chỗ trống: ${s.replace(new RegExp(`(?<!\\p{L})${e.k}(?!\\p{L})`, 'giu'), '……')}`, d: mat(e), n: tron(nhieu).slice(0, soChon - 1).map(mat) });
  }

  // Rải đều khắp tài liệu, mỗi câu gốc một lần, một thuật ngữ không hỏi quá hai lần.
  const chon = [], dem = {}, daVt = new Set();
  const nhom = Array.from({ length: soCau }, () => []);
  dung.forEach((x) => nhom[Math.min(soCau - 1, Math.floor((x.vt / cau.length) * soCau))].push(x));
  const lay = (x) => {
    if (!x || chon.length >= soCau || daVt.has(x.vt) || (dem[x.khoa] || 0) >= 2) return false;
    daVt.add(x.vt); dem[x.khoa] = (dem[x.khoa] || 0) + 1; chon.push(x); return true;
  };
  for (const g of nhom) tron(g).sort((a, b) => a.uu - b.uu).some(lay);
  for (const x of tron(dung).sort((a, b) => a.uu - b.uu)) lay(x);
  return chon.sort((a, b) => a.vt - b.vt).map((x) => {
    const o = tron([x.d, ...x.n]);
    return { q: x.q, o: o.map((s) => s[0].toUpperCase() + s.slice(1)), a: o.indexOf(x.d) };
  });
}

export const cauLenhAI = (soCau, soChon) => `Dựa hoàn toàn vào file Word tôi đính kèm, hãy soạn ${soCau} câu hỏi trắc nghiệm tiếng Việt, mỗi câu ${soChon} đáp án và chỉ 1 đáp án đúng.
Yêu cầu: hỏi vào ý chính, rải đều cả tài liệu; đáp án sai phải hợp lý, dài gần bằng đáp án đúng; vị trí đáp án đúng thay đổi; không hỏi điều không có trong tài liệu.
Chỉ trả về đúng mẫu sau, không thêm chữ nào khác:

Câu 1: Nội dung câu hỏi
${'ABCDEFGH'.slice(0, soChon).split('').map((c) => `${c}. Nội dung`).join('\n')}
Đáp án: B`;
