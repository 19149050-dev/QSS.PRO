// Xuất bài thuyết trình ra .pptx. pptxgenjs dựng chữ, hình, bảng, biểu đồ sửa được;
// thư viện này không có hiệu ứng nên phần chuyển cảnh và animation được chèn vào XML sau đó.
import { W, H, danTrang } from './deck';

const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';

function taiAnh(src) {
  return new Promise((ok, hong) => {
    const im = new Image();
    if (!src.startsWith('data:')) im.crossOrigin = 'anonymous';
    im.onload = () => ok(im);
    im.onerror = () => hong(new Error('Không tải được ảnh từ link. Hãy lưu ảnh về máy rồi bấm Chèn ảnh.'));
    im.src = src;
  });
}

// Cắt ảnh cho đầy khung, giống object-fit: cover ở bản xem trước.
async function catAnh(el, nen) {
  const im = await taiAnh(el.src);
  const k = Math.max(el.w / im.naturalWidth, el.h / im.naturalHeight);
  const sw = el.w / k;
  const sh = el.h / k;
  const c = document.createElement('canvas');
  c.width = Math.round(Math.min(1920, Math.max(sw, 600)));
  c.height = Math.round((c.width * el.h) / el.w);
  const ctx = c.getContext('2d');
  ctx.fillStyle = `#${nen}`;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}

async function veKhoi(slide, el, nen) {
  const o = { x: el.x, y: el.y, w: el.w, h: el.h };
  if (el.t === 'shape') {
    slide.addShape({ rect: 'rect', round: 'roundRect', ellipse: 'ellipse' }[el.shape], {
      ...o, fill: { color: el.fill }, ...(el.shape === 'round' ? { rectRadius: 0.12 } : {}),
    });
  } else if (el.t === 'text') {
    slide.addText(el.text, {
      ...o, fontSize: el.size, fontFace: el.font, color: el.color, bold: !!el.bold, align: el.align, valign: el.valign,
      margin: 0, lineSpacingMultiple: el.font === 'Segoe UI' ? 0.9 : 1.02, lang: 'vi-VN',
    });
  } else if (el.t === 'img') {
    slide.addImage({ ...o, data: await catAnh(el, nen), altText: el.alt });
  } else if (el.t === 'table') {
    const { g } = el;
    slide.addTable(el.rows.map((r, i) => r.map((text) => ({
      text,
      options: { bold: i === 0, color: i === 0 ? g.onAccent : g.fg, fill: { color: i === 0 ? g.accent : i % 2 ? g.bg : g.panel } },
    }))), {
      ...o, colW: Array(el.rows[0].length).fill(el.w / el.rows[0].length), rowH: el.rh, fontSize: el.size, fontFace: g.body,
      valign: 'middle', margin: [0, 0.12, 0, 0.12], border: { type: 'solid', pt: 0.75, color: g.line }, autoPage: false,
    });
  } else if (el.t === 'chart') {
    const { g } = el;
    const tatCa = el.chuoi.flatMap((c) => c.gt);
    // Định dạng '#,##0.##' để lại dấu phẩy thừa sau số nguyên, nên chỉ dùng khi thật sự cần.
    const dinhDang = tatCa.every(Number.isInteger) ? '#,##0' : 'General';
    const truc = Math.max(...tatCa.map(Math.abs)) >= 1000 ? '#,##0' : 'General';
    const chung = {
      ...o, chartColors: el.mau, showLegend: el.chuGiai, legendPos: el.kieu === 'tron' ? 'r' : 'b', legendColor: g.fg, legendFontSize: 14, legendFontFace: g.body,
      catAxisLabelColor: g.fg, catAxisLabelFontSize: 13, catAxisLabelFontFace: g.body, valAxisLabelColor: g.muted, valAxisLabelFontSize: 12, valAxisLabelFontFace: g.body,
      valGridLine: { color: g.line, size: 0.5 }, catGridLine: { style: 'none' }, dataLabelFontSize: 13, dataLabelFontFace: g.body,
      dataLabelFormatCode: dinhDang, valAxisLabelFormatCode: truc, altText: `Biểu đồ: ${el.chuoi.map((c) => c.ten).join(', ')}`,
    };
    const data = el.chuoi.map((c) => ({ name: c.ten, labels: el.nhan, values: c.gt }));
    if (el.kieu === 'tron') slide.addChart('doughnut', data, { ...chung, holeSize: 58, showPercent: true, showValue: false, dataLabelColor: g.onAccent, dataLabelFontBold: true, dataLabelFormatCode: '0%', dataBorder: { pt: 1.5, color: g.bg } });
    else if (el.kieu === 'duong') slide.addChart('line', data, { ...chung, lineSize: 3, lineDataSymbolSize: 9, showValue: el.chuoi.length === 1, dataLabelPosition: 't', dataLabelColor: g.fg });
    else {
      // Một chuỗi thì chỉ dùng một màu, nếu không pptxgenjs tô mỗi cột một màu.
      slide.addChart('bar', data, { ...chung, chartColors: el.mau.slice(0, el.chuoi.length), barDir: 'col', barGapWidthPct: 60, showValue: el.nhan.length * el.chuoi.length <= 12, dataLabelPosition: 'outEnd', dataLabelColor: g.fg });
    }
  }
}

// ---------- XML hiệu ứng ----------
const MORPH = '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159"><p:transition xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" spd="slow" p14:dur="1200"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>';
const XML_CHUYEN = {
  morph: MORPH,
  mo: '<p:transition spd="med"><p:fade/></p:transition>',
  day: '<p:transition spd="med"><p:push dir="l"/></p:transition>',
  quet: '<p:transition spd="med"><p:wipe dir="l"/></p:transition>',
  khong: '',
};

function xmlHieuUng(muc, kieu, bam) {
  let id = 2;
  const moi = () => { id += 1; return id; };
  const dich = (sp) => `<p:tgtEl><p:spTgt spid="${sp}"/></p:tgtEl>`;
  const mo = (sp, loc, dur) => `<p:animEffect transition="in" filter="${loc}"><p:cBhvr><p:cTn id="${moi()}" dur="${dur}"/>${dich(sp)}</p:cBhvr></p:animEffect>`;
  const chay = (sp, ten, tu, den, dur) => `<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="${moi()}" dur="${dur}" fill="hold"/>${dich(sp)}<p:attrNameLst><p:attrName>${ten}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val>${tu}</p:val></p:tav><p:tav tm="100000"><p:val>${den}</p:val></p:tav></p:tavLst></p:anim>`;
  const str = (v) => `<p:strVal val="${v}"/>`;
  const KIEU = {
    mo: ['10', '0', (sp) => mo(sp, 'fade', 600)],
    quet: ['22', '8', (sp) => mo(sp, 'wipe(left)', 600)],
    phong: ['53', '16', (sp) => chay(sp, 'ppt_w', '<p:fltVal val="0"/>', str('#ppt_w'), 500) + chay(sp, 'ppt_h', '<p:fltVal val="0"/>', str('#ppt_h'), 500) + mo(sp, 'fade', 500)],
    bay: ['42', '0', (sp) => mo(sp, 'fade', 700) + chay(sp, 'ppt_x', str('#ppt_x'), str('#ppt_x'), 700) + chay(sp, 'ppt_y', str('#ppt_y+.1'), str('#ppt_y'), 700)],
  };
  const [pid, sub, ve] = KIEU[kieu];
  const motMuc = (m, node, tre) => `<p:par><p:cTn id="${moi()}" presetID="${pid}" presetClass="entr" presetSubtype="${sub}" fill="hold"${m.sp ? ' grpId="0"' : ''} nodeType="${node}"><p:stCondLst><p:cond delay="${tre}"/></p:stCondLst><p:childTnLst><p:set><p:cBhvr><p:cTn id="${moi()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${dich(m.id)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>${ve(m.id)}</p:childTnLst></p:cTn></p:par>`;
  const luot = (ds, tuDong) => `<p:par><p:cTn id="${moi()}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>${tuDong ? '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>' : ''}</p:stCondLst><p:childTnLst><p:par><p:cTn id="${moi()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${ds.map((m, i) => motMuc(m, i ? 'withEffect' : tuDong ? 'afterEffect' : 'clickEffect', tuDong ? (m.b - 1) * 250 : 0)).join('')}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  const buoc = [...new Set(muc.map((m) => m.b))].sort((a, b) => a - b);
  const than = bam ? buoc.map((b) => luot(muc.filter((m) => m.b === b), false)).join('') : luot([...muc].sort((a, b) => a.b - b.b), true);
  const dung = muc.filter((m) => m.sp).map((m) => `<p:bldP spid="${m.id}" grpId="0"${m.nen ? ' animBg="1"' : ''}/>`).join('');
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${than}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${dung ? `<p:bldLst>${dung}</p:bldLst>` : ''}</p:timing>`;
}

function chenHieuUng(xml, slide, els) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const cay = doc.getElementsByTagNameNS(P, 'spTree')[0];
  const nut = cay ? [...cay.children].filter((c) => ['sp', 'pic', 'graphicFrame', 'cxnSp'].includes(c.localName)) : [];
  if (nut.length !== els.length) throw new Error('Số khối trong file PPTX không khớp với slide.');
  // Đánh lại id cho duy nhất và đặt tên. Hai slide có cùng tên "!!..." thì Morph nối chúng với nhau.
  nut.forEach((c, i) => {
    const pr = c.getElementsByTagNameNS(P, 'cNvPr')[0];
    pr.setAttribute('id', String(i + 2));
    pr.setAttribute('name', els[i].ten || `${{ shape: 'Hình', text: 'Chữ', img: 'Ảnh', chart: 'Biểu đồ', table: 'Bảng' }[els[i].t]} ${i + 1}`);
  });
  const muc = els.map((e, i) => ({ id: i + 2, b: e.b, sp: nut[i].localName === 'sp', nen: e.t === 'shape' })).filter((m) => m.b > 0);
  const them = XML_CHUYEN[slide.chuyen] + (slide.hieuung !== 'khong' && muc.length ? xmlHieuUng(muc, slide.hieuung, slide.bam === 'co') : '');
  const ra = new XMLSerializer().serializeToString(doc).replace('</p:sld>', `${them}</p:sld>`);
  if (new DOMParser().parseFromString(ra, 'application/xml').getElementsByTagName('parsererror').length) throw new Error('Không tạo được hiệu ứng cho file PPTX.');
  return ra.startsWith('<?xml') ? ra : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${ra}`;
}

export async function taoPptx(deck, anhCuaBai) {
  const [{ default: PptxGenJS }, { default: JSZip }] = await Promise.all([import('pptxgenjs'), import('jszip')]);
  const p = new PptxGenJS();
  p.defineLayout({ name: 'QSS', width: W, height: H });
  p.layout = 'QSS';
  p.title = deck.chung.ten;
  const trang = deck.slides.map((_, i) => danTrang(deck, i, anhCuaBai));
  for (let i = 0; i < trang.length; i += 1) {
    const s = p.addSlide();
    s.background = { color: trang[i].bg };
    for (const el of trang[i].els) await veKhoi(s, el, trang[i].bg);
    if (deck.slides[i].ghichu.length) s.addNotes(deck.slides[i].ghichu.join('\n'));
  }
  const zip = await JSZip.loadAsync(await p.write({ outputType: 'arraybuffer' }));
  for (let i = 0; i < trang.length; i += 1) {
    const f = `ppt/slides/slide${i + 1}.xml`;
    zip.file(f, chenHieuUng(await zip.file(f).async('string'), deck.slides[i], trang[i].els));
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}
