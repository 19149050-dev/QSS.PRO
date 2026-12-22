// Vẽ lại một phiếu từ bố cục của Sheet gốc: độ rộng cột, chiều cao dòng, ô gộp, viền, màu nền, font, logo.
// Không dùng hook để có thể render tĩnh (renderToStaticMarkup) khi in.
import React from 'react';
import { colName, displayValue, normalizeMasticWording } from './formEngine';
import LAYOUTS from './formLayouts.json';
import SUNSET_LAYOUTS from './sunsetLayouts.json';

const PX_PER_IN = 96;
const A4_W_IN = 8.2677; // 210mm
const A4_H_IN = 11.693; // 297mm
const IMG_INSET = 2; // logo thụt vào 2px để nền ảnh không che đường viền của ô (nhất là khi thu nhỏ để in)
const pageClass = (id) => `qcf-pg-${String(id).replace('/', '-')}`;

// Trang in không có lề trình duyệt để ẩn header/footer; lề Sheet được giữ bằng padding của phiếu.
const PAGE_CSS = [...Object.values(LAYOUTS), ...Object.values(SUNSET_LAYOUTS)].map((l) => {
  const id = String(l.id).replace('/', '-');
  return `.qcf-pg-${id}{page:qcp-${id}}@page qcp-${id}{size:A4 portrait;margin:0}`;
}).join('');

// overflow-x:clip khi in: chữ tràn mép phải sẽ khiến Chrome tự thu nhỏ cả tài liệu.
export const QC_FORM_CSS = `
.qcf-page{background:#fff;color:#000;position:relative;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.qcf-wrap{position:relative}
.qcf-sheet{border-collapse:collapse;table-layout:fixed}
.qcf-sheet td{padding:0 2px;box-sizing:border-box;line-height:1.2;overflow:visible;word-break:normal}
.qcf-sheet td.qcf-w{overflow-wrap:normal}
.qcf-img{position:absolute;display:block;pointer-events:none}
.qcf-cb{display:inline-block;width:14px;height:14px;border:1.5px solid #555;border-radius:2px;background:#fff;text-align:center;line-height:11px;font-size:13px;font-weight:700;font-family:Arial,sans-serif;vertical-align:middle}
.qcf-cb.on{cursor:pointer}
.qcf-cb.act{cursor:pointer}
.qcf-cb.act:hover{background:#e0e7ff}
@media print{.qcf-cb.act:hover{background:#fff}.qcf-page{overflow-x:clip;min-height:0!important;width:auto!important}.qcf-sheet tr{break-inside:avoid;page-break-inside:avoid}}
${PAGE_CSS}`;

const BORDER = {
  thin: '1px solid', medium: '2px solid', thick: '3px solid', dashed: '1px dashed', dotted: '1px dotted', hair: '1px dotted',
  double: '3px double', mediumDashed: '2px dashed', dashDot: '1px dashed', mediumDashDot: '2px dashed', dashDotDot: '1px dashed', slantDashDot: '2px dashed'
};

const FONT_FALLBACK = {
  'Times New Roman': "'Times New Roman', Times, serif",
  Arial: 'Arial, Helvetica, sans-serif',
  'Trebuchet MS': "'Trebuchet MS', Arial, sans-serif",
  'Noto Sans Symbols': "'Noto Sans Symbols', 'Segoe UI Symbol', Arial, sans-serif"
};

const ptPx = (pt) => `${(pt * 4) / 3}px`;

function fontCss(f = {}) {
  const css = {};
  if (f.n) css.fontFamily = FONT_FALLBACK[f.n] || `'${f.n}', Arial, sans-serif`;
  if (f.z) css.fontSize = ptPx(f.z);
  if (f.b) css.fontWeight = 700;
  if (f.i) css.fontStyle = 'italic';
  const deco = [];
  if (f.u) deco.push('underline');
  if (f.k) deco.push('line-through');
  if (deco.length) css.textDecoration = deco.join(' ');
  if (f.c) css.color = f.c;
  return css;
}

function cellCss(st = {}, isNumberLike) {
  const css = { ...fontCss(st.f) };
  if (st.bg) css.background = st.bg;
  const h = st.h;
  css.textAlign = h === 'center' || h === 'centerContinuous' ? 'center' : h === 'right' ? 'right' : h === 'justify' ? 'justify' : h === 'left' ? 'left' : (isNumberLike ? 'right' : 'left');
  css.verticalAlign = st.v === 'center' ? 'middle' : st.v === 'top' ? 'top' : 'bottom';
  css.whiteSpace = st.w ? 'pre-wrap' : 'pre';
  if (st.pt) css.paddingTop = st.pt;
  if (st.ind) css.paddingLeft = `${2 + st.ind * 10}px`;
  [['bl', 'borderLeft'], ['br', 'borderRight'], ['bt', 'borderTop'], ['bb', 'borderBottom']].forEach(([k, prop]) => {
    if (st[k]) css[prop] = `${BORDER[st[k][0]] || '1px solid'} ${st[k][1]}`;
  });
  return css;
}

function enlargeMasticChecklist(layout) {
  if (layout.id !== 'quality/mastic') return layout;
  // Thu khoảng trắng từng dòng để tăng cỡ chữ, không tách phần chữ ký ra trang sau.
  const rows=layout.rows.map((h,r)=>r>=12&&r<=29?Math.min(h,26):r===41?Math.min(h,56):h);
  return {...layout,rows,page:{...layout.page,fontScale:.9,margins:{l:.29,r:.29,t:.3,b:.32}}};
}

// PYC và BBNT chất lượng: thu lề và giữ chữ gần cỡ thật để bản in không bị nhỏ (cột co lại cho vừa bề ngang giấy).
const LARGE_PRINT = {
  'quality/pyc': { fontScale: 1.05, margins: { l: .4, r: .2, t: .3, b: .3 }, widen: { 0: 8, 2: 18, 3: -20, 4: -14, 5: -10, 6: -10, 8: 10, 9: 10, 10: -24 } },
  'quality/bbnt': { fontScale: 1, margins: { l: .35, r: .15, t: .25, b: .2 }, widen: { 0: 6, 5: -4, 6: 4, 7: 1, 8: 0, 9: -4, 10: -24 }, maxRow: 19, rowH: { 4: 20, 5: 26, 6: 26, 40: 22, 43: 22, 45: 52 } },
};
const enlargePrint = (layout) => {
  const large = LARGE_PRINT[layout.id];
  if (!large) return layout;
  const { widen = {}, rowH = {}, maxRow, ...page } = large;
  // Bỏ dấu ` thừa của Sheet gốc (nằm sát ngày, co cột thì đè lên chữ).
  const cells = layout.cells.filter((c) => String(c.v ?? '').trim() !== '`');
  // Dòng chữ thường 20px thu còn 19px, bớt khoảng trắng để chữ to mà vẫn đủ 1 trang.
  const rows = layout.rows.map((h, i) => rowH[i] ?? (maxRow && h === 20 ? maxRow : h));
  return { ...layout, cells, rows, cols: layout.cols.map((w, i) => w + (widen[i] || 0)), page: { ...layout.page, ...page } };
};

export default function SheetForm({ layout, values, checks = {}, onToggle = null, keyPrefix = null, wrapPage = null, omitMasticAppendix = false }) {
  if (!layout) return null;
  layout=enlargePrint(enlargeMasticChecklist(layout));
  // Hai dòng phụ lục ở cuối mẫu BBNT, sau toàn bộ khu vực chữ ký.
  if (omitMasticAppendix && layout.id === 'quality/bbnt') {
    layout = { ...layout, rows: layout.rows.slice(0, 47) };
  }
  const wording = layout.kind==='quality' || layout.id.startsWith('sunset-') ? normalizeMasticWording : x=>x;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const tableW = layout.cols.reduce((a, b) => a + b, 0);

  const cellMap = new Map(layout.cells.map((e) => [`${e.r},${e.c}`, e]));
  const spans = new Map();
  const covered = new Set();
  layout.merges.forEach(([r0, c0, r1, c1]) => {
    spans.set(`${r0},${c0}`, [r1 - r0 + 1, c1 - c0 + 1]);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r !== r0 || c !== c0) covered.add(`${r},${c}`);
  });

  // Thu nhỏ vừa khổ giấy theo cài đặt in của Sheet (chỉ thu nhỏ, không phóng to)
  const pg = layout.page || {};
  const m = pg.margins || { l: 0.7, r: 0.7, t: 0.75, b: 0.75 };
  const printableW = (A4_W_IN - m.l - m.r) * PX_PER_IN;
  const printableH = (A4_H_IN - m.t - m.b) * PX_PER_IN;
  // NTXD in nhiều tờ: chiều cao cần vừa giấy là của tờ cao nhất, không phải tổng các tờ (tính tổng làm chữ bị thu nhỏ).
  const fitStarts = layout.id === 'sunset-bbnt' ? [0, ...(layout.pageBreakBefore || [])] : [0];
  const tableH = Math.max(...fitStarts.map((start, p) => layout.rows.slice(start, fitStarts[p + 1]).reduce((a, b) => a + b, 0)));
  const fitOnePageTall = layout.id === 'sunset-bbnt' || pg.fitToHeight !== 0;
  // Hệ số an toàn: dòng có chữ dài tự xuống dòng nên thực tế cao hơn chiều cao khai báo; chừa thêm chút để không tràn sang trang sau
  const SAFE_H = pg.fontScale ? 0.975 : 0.94;
  // fontScale: phiếu giữ cỡ chữ gần đúng file gốc, bề ngang vừa giấy bằng cách co cột thay vì thu nhỏ cả trang.
  const zoom = Math.min(Math.max(1, pg.fontScale || 1), pg.fontScale || printableW / tableW, fitOnePageTall ? (printableH * SAFE_H) / tableH : Infinity);

  // Phiếu cao bị giới hạn chiều cao nên còn dư chiều ngang: giãn các cột ra hai bên (tối đa 1,3 lần) cho kín khổ giấy
  const kx = pg.fontScale ? printableW / (tableW * zoom) : zoom < 1 ? Math.max(1, Math.min(1.3, printableW / (tableW * zoom))) : 1;
  const cols = layout.cols.map((w) => w * kx);
  const tableWx = tableW * kx;
  const colX = [0];
  cols.forEach((w, i) => colX.push(colX[i] + w));
  const rowY = [0];
  layout.rows.forEach((h, i) => rowY.push(rowY[i] + h));

  const rows = [];
  for (let r = 0; r < layout.rows.length; r++) {
    const tds = [];
    for (let c = 0; c < layout.cols.length; c++) {
      const key = `${r},${c}`;
      if (covered.has(key)) continue;
      const e = cellMap.get(key);
      const st = e && e.s !== undefined ? layout.styles[e.s] : undefined;
      const sp = spans.get(key);
      const props = {};
      if (sp) { if (sp[0] > 1) props.rowSpan = sp[0]; if (sp[1] > 1) props.colSpan = sp[1]; }
      let content = null;
      let numberLike = false;
      if (e) {
        if (e.b !== undefined) {
          const addrKey = `${keyPrefix || layout.id}!${colName(c)}${r + 1}`;
          const on = checks[addrKey] !== undefined ? !!checks[addrKey] : !!e.b;
          content = (
            <span
              className={`qcf-cb${onToggle ? ' act' : ''}`}
              onClick={onToggle ? () => onToggle(addrKey, !on) : undefined}
            >{on ? '✓' : ''}</span>
          );
          props.style = { ...cellCss(st, false), textAlign: st && st.h ? undefined : 'center' };
          if (st && st.h) props.style.textAlign = cellCss(st).textAlign;
        } else if (e.rt && values[key] === undefined) {
          content = e.rt.map((run, i) => <span key={i} style={fontCss(run)}>{wording(run.t)}</span>);
        } else if (values[key] !== undefined || e.f !== undefined || e.v !== undefined || e.d !== undefined) {
          const raw = values[key];
          numberLike = typeof raw === 'number';
          content = wording(displayValue(layout.id.startsWith('sunset-') ? raw ?? e.v : raw, st && st.nf));
        }
      }
      // Dòng chấm "Các ý kiến khác" của BBNT dài quá mép phải nên cắt bớt.
      if (layout.id === 'quality/bbnt' && r === 39 && typeof content === 'string') content = content.slice(0, -6);
      if (layout.id === 'quality/bbnt' && r === 39 && Array.isArray(content)) content = e.rt.map((run, i) => <span key={i} style={fontCss(run)}>{i === e.rt.length - 1 ? run.t.slice(0, -6) : run.t}</span>);
      // Số xám mờ ở ô K của PYC/BBNT là STT dòng (ô chọn phiếu trong Sheet gốc) — không in ra.
      if (!layout.id.startsWith('sunset-') && st?.f?.c === '#b7b7b7') content = null;
      if (!props.style) props.style = cellCss(st, numberLike);
      if (layout.id === 'quality/mastic' && r === 1 && c === 5) props.style.background = '#fff';
      // Excel lưu viền phải ở ô cuối của vùng gộp. Giữ viền khi vẽ ô neo.
      const endCol = c + (sp?.[1] || 1) - 1;
      const borderedArea = layout.id === 'sunset-pyc' ? (r >= 10 && r <= 21) || (r >= 23 && r <= 27)
        : layout.id === 'sunset-catalog' ? r >= 2
        : /^sunset-(?:mastic1|sonLot)$/.test(layout.id) ? r <= 35
        : false;
      if (borderedArea && endCol === layout.cols.length - 1) {
        props.style.borderRight = '1px solid #000';
      }
      if (/^sunset-(?:mastic1|sonLot)$/.test(layout.id) && borderedArea && c === 0) {
        props.style.borderLeft = '1px solid #000';
      }
      if (!borderedArea && /^sunset-/.test(layout.id) && endCol === layout.cols.length - 1) {
        props.style.borderRight = 'none';
      }
      if (/^sunset-(?:mastic1|sonLot)$/.test(layout.id) && r === 32 && c === 0) {
        props.style.verticalAlign = 'middle';
        props.style.textAlign = 'center';
        props.style.borderBottom = '1px solid #000';
      }
      if (/^sunset-(?:mastic1|sonLot)$/.test(layout.id) && r === 35 && borderedArea) {
        props.style.borderBottom = '1px solid #000';
      }
      if (/^sunset-(?:mastic1|sonLot)$/.test(layout.id) && r === layout.rows.length - 1) {
        props.style.borderBottom = 'none';
      }
      if (st && st.w) props.className = 'qcf-w';
      tds.push(<td key={key} {...props}>{content}</td>);
    }
    rows.push(<tr key={r} style={{ height: layout.rows[r] }}>{tds}</tr>);
  }

  // Mỗi đoạn dòng giữa hai điểm ngắt trang là một tờ giấy riêng (cả khi xem lẫn khi in)
  const starts = [0, ...(layout.pageBreakBefore || [])];
  const pages = starts.map((start, p) => {
    const end = starts[p + 1] ?? layout.rows.length;
    return (
    <div
      key={p}
      className={`qcf-page ${pageClass(layout.id)}`}
      style={{
        ...(p > 0 ? { breakBefore: 'page', pageBreakBefore: 'always' } : {}),
        width: `${A4_W_IN}in`,
        minHeight: `${A4_H_IN}in`,
        display: 'flex',
        justifyContent: pg.hcenter ? 'center' : 'flex-start',
        alignItems: 'flex-start',
        padding: `${m.t}in ${m.r}in ${m.b}in ${m.l}in`,
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: ptPx(10)
      }}
    >
      <div style={{ zoom }}>
        <div className="qcf-wrap" style={{ width: tableWx }}>
          <table className="qcf-sheet" style={{ width: tableWx }}>
            <colgroup>{cols.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
            <tbody>{rows.slice(start, end)}</tbody>
          </table>
          {layout.images.map((im, i) => {
            if (im.row < start || im.row >= end) return null;
            // Trong Sheet logo là ảnh trong ô: ảnh vừa khít cả ô gộp (giữ tỉ lệ, căn giữa). Không có ô gộp thì dùng kích thước gốc.
            const sp = spans.get(`${im.row},${im.col}`);
            const box = sp
              ? { left: colX[im.col] + IMG_INSET, top: rowY[im.row] - rowY[start] + IMG_INSET, width: colX[im.col + sp[1]] - colX[im.col] - 2 * IMG_INSET, height: rowY[im.row + sp[0]] - rowY[im.row] - 2 * IMG_INSET, objectFit: 'contain' }
              : { left: colX[im.col] + im.dx, top: rowY[im.row] - rowY[start] + im.dy, width: im.w, height: im.h };
            return <img key={i} className="qcf-img" alt="" src={`${origin}/qc-logos/${im.img}.png`} style={box} />;
          })}
        </div>
      </div>
    </div>
    );
  });

  return <>{wrapPage ? pages.map((page, p) => wrapPage(page, p)) : pages}</>;
}
