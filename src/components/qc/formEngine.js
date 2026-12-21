// Bộ tính công thức cho các phiếu QC: chạy đúng công thức lấy từ file Sheet gốc (INDEX / MATCH / IF, nối chuỗi, trừ ngày)
// và định dạng ngày theo định dạng số của từng ô (vd. "TP. Hồ Chí Minh, ngày dd tháng mm năm yyyy").
import LAYOUTS from './formLayouts.json';

// mastic1/mastic2, sonPhu1/sonPhu2 dùng chung mẫu của Sheet, chỉ khác số lớp
export const getLayout = (kind, formId) => LAYOUTS[`${kind}/${String(formId).replace(/[12]$/, '')}`] || null;

const BY_SHEET = Object.fromEntries(Object.values(LAYOUTS).map((l) => [l.sheet, l]));
const CELL_MAPS = new Map();
const cellMapOf = (layout) => {
  if (!CELL_MAPS.has(layout.id)) CELL_MAPS.set(layout.id, new Map(layout.cells.map((e) => [`${e.r},${e.c}`, e])));
  return CELL_MAPS.get(layout.id);
};

export const colName = (c) => {
  let s = '';
  let n = c + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};
const colIndex = (s) => s.toUpperCase().split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;

// ---------- ngày ----------
const EPOCH = Date.UTC(1899, 11, 30);
export const isoToSerial = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - EPOCH) / 86400000);
};
const pad2 = (n) => String(n).padStart(2, '0');

// Định dạng số/ngày kiểu Excel (đủ cho các định dạng có trong phiếu)
function isDateFormat(nf) {
  const bare = String(nf || '').replace(/"[^"]*"/g, '').replace(/\\./g, '');
  return /[yd]/i.test(bare);
}
function formatDate(serial, nf) {
  const dt = new Date(EPOCH + serial * 86400000);
  const y = dt.getUTCFullYear();
  const mo = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  let out = '';
  for (let i = 0; i < nf.length;) {
    const ch = nf[i];
    if (ch === '"') { const j = nf.indexOf('"', i + 1); out += nf.slice(i + 1, j < 0 ? nf.length : j); i = j < 0 ? nf.length : j + 1; continue; }
    if (ch === '\\') { out += nf[i + 1] || ''; i += 2; continue; }
    const rest = nf.slice(i).toLowerCase();
    if (rest.startsWith('yyyy')) { out += y; i += 4; continue; }
    if (rest.startsWith('yy')) { out += String(y).slice(-2); i += 2; continue; }
    if (rest.startsWith('mm')) { out += pad2(mo); i += 2; continue; }
    if (rest[0] === 'm') { out += mo; i += 1; continue; }
    if (rest.startsWith('dd')) { out += pad2(d); i += 2; continue; }
    if (rest[0] === 'd') { out += d; i += 1; continue; }
    if (ch === '@') { i += 1; continue; }
    out += ch; i += 1;
  }
  return out;
}
const fmtNumber = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(10)));

export function displayValue(v, nf) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return '';
  if (typeof v === 'number') {
    if (nf && nf !== '@' && nf !== 'General') {
      if (nf === 'mm-dd-yy' || isDateFormat(nf)) {
        if (v <= 0) return ''; // ngày trống (0, hoặc trừ 1 ngày từ ô trống) để trắng thay vì hiện năm 1899
        return formatDate(v, nf === 'mm-dd-yy' ? 'dd-mm-yyyy' : nf);
      }
    }
    return fmtNumber(v);
  }
  return String(v);
}

// ---------- phân tích công thức ----------
const AST_CACHE = new Map();

function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch === '"') {
      let j = i + 1;
      let s = '';
      while (j < src.length) {
        if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; }
        s += src[j++];
      }
      out.push({ t: 'str', v: s });
      i = j + 1;
      continue;
    }
    const rest = src.slice(i);
    let m = rest.match(/^(?:'((?:[^']|'')+)'|([A-Za-z0-9_]+))!(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/);
    if (m) { out.push({ t: 'ref', sheet: (m[1] || m[2]).replace(/''/g, "'"), a: m[3], b: m[4] || null }); i += m[0].length; continue; }
    m = rest.match(/^(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?(?![A-Za-z0-9_(])/);
    if (m) { out.push({ t: 'ref', sheet: null, a: m[1], b: m[2] || null }); i += m[0].length; continue; }
    m = rest.match(/^\d+(?:\.\d+)?/);
    if (m) { out.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    m = rest.match(/^[A-Za-z_][A-Za-z0-9_.]*(?=\()/);
    if (m) { out.push({ t: 'fn', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    m = rest.match(/^(<>|<=|>=|[&+\-*/=<>(),])/);
    if (m) { out.push({ t: 'op', v: m[0] }); i += m[0].length; continue; }
    throw new Error(`Không hiểu ký tự "${ch}" trong công thức`);
  }
  return out;
}

function parse(src) {
  if (AST_CACHE.has(src)) return AST_CACHE.get(src);
  const toks = tokenize(src.replace(/^=/, ''));
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
  const bin = (next, ops) => () => {
    let left = next();
    while (peek() && peek().t === 'op' && ops.includes(peek().v)) { const op = toks[p++].v; left = { k: 'bin', op, l: left, r: next() }; }
    return left;
  };
  const primary = () => {
    const t = toks[p++];
    if (!t) throw new Error('Công thức bị thiếu');
    if (t.t === 'num') return { k: 'num', v: t.v };
    if (t.t === 'str') return { k: 'str', v: t.v };
    if (t.t === 'ref') return { k: 'ref', sheet: t.sheet, a: t.a, b: t.b };
    if (t.t === 'fn') {
      p += 1; // "("
      const args = [];
      if (!isOp(')')) { args.push(expr()); while (isOp(',')) { p += 1; args.push(expr()); } }
      p += 1; // ")"
      return { k: 'call', name: t.v, args };
    }
    if (t.t === 'op' && t.v === '(') { const e = expr(); p += 1; return e; }
    throw new Error(`Không hiểu "${t.v}" trong công thức`);
  };
  const unary = () => {
    if (isOp('+') || isOp('-')) { const op = toks[p++].v; return { k: 'un', op, e: unary() }; }
    return primary();
  };
  const mul = bin(unary, ['*', '/']);
  const add = bin(mul, ['+', '-']);
  const concat = bin(add, ['&']);
  const expr = bin(concat, ['=', '<>', '<', '>', '<=', '>=']);
  const ast = expr();
  AST_CACHE.set(src, ast);
  return ast;
}

// ---------- tính giá trị ----------
const toNum = (x) => {
  if (x === null || x === undefined || x === '') return 0;
  if (typeof x === 'boolean') return x ? 1 : 0;
  if (typeof x === 'number') return x;
  const n = parseFloat(x);
  return Number.isFinite(n) ? n : 0;
};
const toStr = (x) => (x === null || x === undefined ? '' : typeof x === 'number' ? fmtNumber(x) : String(x));
const truthy = (x) => (typeof x === 'string' ? x !== '' : !!x);

function compare(op, a, b) {
  // ô trống bằng 0 và bằng chuỗi rỗng, giống Excel
  if (a === null || a === undefined) a = typeof b === 'string' ? '' : 0;
  if (b === null || b === undefined) b = typeof a === 'string' ? '' : 0;
  if (typeof a === 'string' && typeof b === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); }
  switch (op) {
    case '=': return a === b;
    case '<>': return a !== b;
    case '<': return a < b;
    case '>': return a > b;
    case '<=': return a <= b;
    default: return a >= b;
  }
}

const MATCH_SCAN = 24; // dữ liệu chỉ có vài dòng đầu, không cần quét hết vùng 1000 dòng

function cellValue(ctx, sheet, c, r) {
  const prov = ctx.provider[sheet];
  if (prov) return prov(c, r);
  const layout = BY_SHEET[sheet];
  if (!layout) return null;
  const key = `${sheet}|${r},${c}`;
  if (ctx.memo.has(key)) return ctx.memo.get(key);
  ctx.memo.set(key, null); // chặn vòng lặp
  let val = null;
  const ov = ctx.override[sheet];
  if (ov && ov[`${r},${c}`] !== undefined) val = ov[`${r},${c}`];
  else {
    const e = cellMapOf(layout).get(`${r},${c}`);
    if (e) {
      if (e.f !== undefined) val = evalFormula(ctx, e.f, sheet);
      else if (e.b !== undefined) val = e.b;
      else if (e.d !== undefined) val = isoToSerial(e.d);
      else if (e.v !== undefined) val = e.v;
    }
  }
  ctx.memo.set(key, val);
  return val;
}

function rangeOf(node, cur) {
  const m1 = node.a.replace(/\$/g, '').match(/^([A-Za-z]+)(\d+)$/);
  const m2 = (node.b || node.a).replace(/\$/g, '').match(/^([A-Za-z]+)(\d+)$/);
  return { sheet: node.sheet || cur, c0: colIndex(m1[1]), r0: +m1[2] - 1, c1: colIndex(m2[1]), r1: +m2[2] - 1, single: !node.b };
}

function evalNode(ctx, n, cur) {
  switch (n.k) {
    case 'num': case 'str': return n.v;
    case 'ref': {
      const rg = rangeOf(n, cur);
      return rg.single ? cellValue(ctx, rg.sheet, rg.c0, rg.r0) : rg;
    }
    case 'un': {
      const v = evalNode(ctx, n.e, cur);
      if (n.op === '+') return v; // dấu + đứng trước giữ nguyên giá trị (chữ vẫn là chữ), giống Excel
      return -toNum(v);
    }
    case 'bin': {
      const a = evalNode(ctx, n.l, cur);
      const b = evalNode(ctx, n.r, cur);
      if (n.op === '&') return toStr(a) + toStr(b);
      if (n.op === '+') return toNum(a) + toNum(b);
      if (n.op === '-') return toNum(a) - toNum(b);
      if (n.op === '*') return toNum(a) * toNum(b);
      if (n.op === '/') return toNum(b) === 0 ? null : toNum(a) / toNum(b);
      return compare(n.op, a, b);
    }
    case 'call': {
      const args = n.args;
      if (n.name === 'IF') {
        const cond = evalNode(ctx, args[0], cur);
        if (truthy(cond)) return args[1] ? evalNode(ctx, args[1], cur) : true;
        return args[2] ? evalNode(ctx, args[2], cur) : false;
      }
      if (n.name === 'INDEX') {
        const rg = evalNode(ctx, args[0], cur);
        const row = toNum(evalNode(ctx, args[1], cur));
        if (!rg || typeof rg !== 'object' || row < 1) return null;
        return cellValue(ctx, rg.sheet, rg.c0, rg.r0 + row - 1);
      }
      if (n.name === 'MATCH') {
        const look = evalNode(ctx, args[0], cur);
        const rg = evalNode(ctx, args[1], cur);
        if (!rg || typeof rg !== 'object' || typeof look !== 'number') return null;
        const len = Math.min(rg.r1 - rg.r0 + 1, MATCH_SCAN);
        let pos = null;
        for (let i = 0; i < len; i++) {
          const v = cellValue(ctx, rg.sheet, rg.c0, rg.r0 + i);
          if (typeof v === 'number' && v <= look) pos = i + 1; // so khớp gần đúng (mặc định của MATCH)
        }
        return pos;
      }
      return null;
    }
    default: return null;
  }
}

function evalFormula(ctx, f, cur) {
  try {
    let v = evalNode(ctx, parse(f), cur);
    if (v && typeof v === 'object') v = cellValue(ctx, v.sheet, v.c0, v.r0); // công thức chỉ là một vùng → lấy ô đầu
    return v === undefined ? null : v;
  } catch (e) {
    return null;
  }
}

// ---------- dữ liệu đầu vào (tab "Đầu vào Vật liệu" / "Đầu vào") ----------
const MATERIAL_COLS = {
  B: 'soPhieu', C: 'bbnt', D: 'checklist', E: 'khoi', F: 'tang', G: 'boMon', H: 'tenVatLieu', I: 'maVatLieu', J: 'soBB', K: 'dot',
  L: 'kichThuocSoLuong', M: 'nhaCungCap', N: 'ngayGiaoHang', O: 'ngayNghiemThu', P: 'batDau', Q: 'ketThuc', R: 'soKQTN', S: 'ngayKQTN',
  T: 'bce', U: 'tvgs', V: 'ipc', W: 'giaoHoSo', X: 'ghiChu', Y: 'hangMucRow'
};
const QUALITY_COLS = {
  B: 'soPhieu', C: 'bbnt', D: 'checklist', E: 'khoi', F: 'tang', G: 'boMon', H: 'tenCongViec', I: 'maCongTac', J: 'soBB', K: 'cauKien', L: 'truc',
  M: 'ngayKiemTra', N: 'ngayNghiemThu', O: 'batDau', P: 'ketThuc', Q: 'soKQTN', R: 'ngayKQTN', S: 'bce', T: 'tvgs', U: 'ipc',
  V: 'ngayGiaoBCE', W: 'tinhTrang', X: 'ngayGiaoIDCo', Y: 'hangMucRow', Z: 'ghiChu', AB: 'nhatKy'
};
const DATE_KEYS = new Set(['ngayGiaoHang', 'ngayNghiemThu', 'ngayKQTN', 'ngayKiemTra', 'ngayGiaoBCE', 'ngayGiaoIDCo']);

function makeProvider(kind, row, sttNum) {
  const map = kind === 'material' ? MATERIAL_COLS : QUALITY_COLS;
  const byIdx = {};
  Object.entries(map).forEach(([col, key]) => { byIdx[colIndex(col)] = key; });
  return (c, r) => {
    if (r === 10) return c === 0 ? 'STT' : null;      // dòng tiêu đề (hàng 11)
    if (r !== 11) return null;                          // chỉ có đúng một dòng dữ liệu (hàng 12)
    if (c === 0) return sttNum;
    const key = byIdx[c];
    if (!key) return null;
    const v = row[key];
    if (v === undefined || v === null || v === '') return null;
    if (DATE_KEYS.has(key)) return isoToSerial(v);
    if ((key === 'soBB' || key === 'dot') && /^\d+$/.test(String(v))) return parseInt(v, 10);
    return v;
  };
}

export const layerText = (text, lop) => String(text).normalize('NFC').replace(/(l[ớo]p\s*)\d(?:\s*(?:[-–,&+]|và)\s*\d)*/i, `$1${lop}`);

/**
 * Tính giá trị mọi ô của phiếu cho một dòng dữ liệu.
 * Trả về { layout, values } với values["r,c"] là giá trị ô (chữ / số / null).
 */
export function normalizeMasticWording(value) {
  if(typeof value!=='string') return value;
  return value.normalize('NFC').replace(/(?<![\p{L}\p{N}])(?:b[ảã]\s+(?:bột|mastic)|ba\s+bot)(?![\p{L}\p{N}])/giu,word=>{
    if(word===word.toLocaleUpperCase('vi')) return 'BẢ MASTIC';
    return word[0]==='B' ? 'Bả mastic' : 'bả mastic';
  });
}

export const QC_TIME_PLACEHOLDER = '.....';
export const hasQcInspectionDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === value;
};

export function evaluateForm(kind, formId, row, { hideUnconfirmedTime = true } = {}) {
  const layout = getLayout(kind, formId);
  if (!layout) return null;
  // Biên bản theo lớp: hạng mục chỉ ghi lớp đó ("Bả bột lớp 1-2 tường" → "Bả bột lớp 1 tường")
  const lop = (String(formId).match(/[12]$/) || [])[0];
  if (lop && row.cauKien) row = { ...row, cauKien: layerText(row.cauKien, lop) };
  const sttNum = parseInt(row.stt, 10) || 1;
  const ctx = {
    provider: { [kind === 'material' ? 'Đầu vào Vật liệu' : 'Đầu vào']: makeProvider(kind, row, sttNum) },
    // ô K3 của phiếu PYC giữ số thứ tự dòng đang chọn (các phiếu khác tham chiếu tới ô này)
    override: { [kind === 'material' ? '1. PYC vật liệu' : '1. PYC']: { '2,10': sttNum } },
    memo: new Map()
  };
  const values = {};
  layout.cells.forEach((e) => {
    if (e.b !== undefined) return;
    if (e.f !== undefined || e.v !== undefined || e.d !== undefined) {
      const value=cellValue(ctx,layout.sheet,e.c,e.r);
      values[`${e.r},${e.c}`]=kind==='quality'?normalizeMasticWording(value):value;
    }
  });
  // Chỉ thêm dòng điền tay trên phiếu, không thay đổi ngày nguồn.
  if (kind === 'quality' && (formId === 'pyc' || formId === 'bbnt')) {
    if (hideUnconfirmedTime && !hasQcInspectionDate(row.ngayKiemTra)) {
      if (formId === 'pyc') values['19,1'] = QC_TIME_PLACEHOLDER;
      else values['22,2'] = values['23,2'] = QC_TIME_PLACEHOLDER;
    }
    const main = formId === 'pyc' ? '19,2' : '22,3';
    if (!displayValue(values[main], 'dd-mm-yyyy')) {
      const blank = 'ngày ...... tháng ..... năm .......';
      values[main] = ', ' + blank;
      if (formId === 'pyc') values['3,7'] = 'TP. Hồ Chí Minh, ' + blank;
      else {
        values['4,6'] = 'TP. Hồ Chí Minh, ' + blank;
        values['23,3'] = ', ' + blank;
        const number = String(values['33,6'] || '').replace(/,\s*ngày\s*$/iu,'');
        values['33,6'] = [number,blank].filter(Boolean).join(', ');
        values['33,9'] = '';
        const anchor=layout.cells.find(c=>c.r===33 && c.c===6);
        const style=layout.styles[anchor.s];
        const styles=[...layout.styles,{...style,f:{...style.f,z:10}}];
        const cells=layout.cells.map(c=>c===anchor?{...c,s:styles.length-1}:c);
        return { layout:{...layout,cells,styles,merges:[...layout.merges,[33,6,33,9]]}, values };
      }
    }
  }
  return { layout, values };
}
