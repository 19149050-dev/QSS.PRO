import layouts from './sunsetLayouts.json';
import defaults from './sunsetConfig.json';
import { fmtDMY, fmtNgayThangNam, addDays } from './qcConfig';

function catalog(rows) {
  const template = layouts.catalog;
  const cells = template.cells.filter(cell => cell.r < 3);
  const heights = template.rows.slice(0, 3);
  const merges = [...template.merges.filter(([, , end]) => end < 3), [0,0,0,template.cols.length-1]];
  const styles = template.styles.slice();
  const heading = cells.find(cell => cell.r === 0 && cell.c === 0);
  heading.s = styles.push({...styles[heading.s], f:{...styles[heading.s]?.f, n:'Times New Roman', z:20, b:true}, h:'center', v:'middle'}) - 1;
  const append = (sourceRow, data) => {
    const r = heights.length;
    heights.push(sourceRow === 22 || sourceRow === 23 ? 26 : Math.max(template.rows[sourceRow] || 0, 18));
    for (const cell of template.cells.filter(cell => cell.r === sourceRow)) {
      let s = cell.s;
      if (r >= 5) {
        const base = styles[s] || {};
        s = styles.push({...base, bb:['dotted','#000000']}) - 1;
      }
      cells.push({...cell, r, s, v: data[cell.c] ?? ''});
    }
    for (const [start, left, end, right] of template.merges) {
      if (start === sourceRow && end === sourceRow) merges.push([r,left,r,right]);
    }
  };
  append(22, ['B','BIÊN BẢN NGHIỆM THU']);
  for (const row of rows) {
    const no = Number(row.stt);
    const date = fmtDMY(row.ngayNghiemThu);
    append(23, [no,row.tenCongViec]);
    append(24, ['', 'Phiếu yêu cầu nghiệm thu',fmtDMY(row.ngayKiemTra || addDays(row.ngayNghiemThu,-1)),no+'/YCNT/PK',row.ghiChu]);
    append(25, ['', 'Biên bản nghiệm thu công việc xây dựng',date,no+'/NTCVXD',row.ghiChu]);
    const text = String(row.tenCongViec || '').toLowerCase();
    const checks = [];
    if (/(?:bả|bã|ba\s*bột|mastic)/.test(text)) {
      if (/lớp\s*1/.test(text)) checks.push('Bả lớp 1');
      if (/lớp\s*2/.test(text)) checks.push('Bả lớp 2');
      if (!checks.length) checks.push('Bả lớp 1', 'Bả lớp 2');
    }
    if (/(?:sơn\s*)?lót|son\s*lot/.test(text)) checks.push('Sơn lót');
    if (/(?:sơn\s*)?phủ|son\s*phu/.test(text)) {
      if (/phủ\s*(?:lớp\s*)?1|phu\s*(?:lop\s*)?1/.test(text)) checks.push('Sơn phủ lớp 1');
      if (/phủ\s*(?:lớp\s*)?2|phu\s*(?:lop\s*)?2/.test(text)) checks.push('Sơn phủ lớp 2');
      if (!checks.some(name => name.startsWith('Sơn phủ'))) checks.push('Sơn phủ lớp 1', 'Sơn phủ lớp 2');
    }
    for (const name of checks) append(27, ['', 'Biên bản kiểm tra '+name,date,no+(name.startsWith('Bả')?'/BBKT-B':'/BBKT-S'),row.ghiChu]);
  }
  return {layout:{...template,styles,cells,rows:heights,merges},values:{}};
}

export function sunsetExcelForm(id, row, settings) {
  if (id==='catalog') return catalog(row.catalogRows || []);
  const isB = id === 'mastic1' || id === 'mastic2';
  let layout = layouts[isB ? 'mastic1' : ['sonPhu1','sonPhu2'].includes(id) ? 'sonLot' : id];
  if (!layout) return null;
  if (isB || ['sonLot','sonPhu1','sonPhu2'].includes(id)) {
    const rows = layout.rows.slice();
    rows[rows.length - 1] = Math.max(105, rows[rows.length - 1] - 35);
    rows[36] = Math.max(24, rows[36] - 40);
    const cols = layout.cols.slice();
    cols[0] += 24;
    cols[1] -= 24;
    cols[cols.length - 1] += 18;
    layout = {...layout, rows, cols};
  }
  if (id === 'bbnt') {
    // Các dòng tài liệu và đánh giá trải hết chiều rộng trang để chữ không bị dồn vào cột D.
    const fullRows = [29,30,31,32,33,35,36,37,38];
    const signatureRows = [51,52,59];
    const styles = layout.styles.slice();
    let cells = layout.cells.map(cell => {
      if (!(cell.addr === 'C53' || (cell.c === 1 && fullRows.includes(cell.r)))) return cell;
      const style = {...styles[cell.s], h:'left', v:'top', w:true};
      return {...cell, s:styles.push(style)-1};
    });
    const signatureCols = [0,10,21];
    const signatureText = {
      51:['Đại diện ban QLDA','Đại diện bên giao thầu','Đại diện bên nhận thầu'],
      52:Array(3).fill('(Ký, ghi rõ họ tên, chức vụ)'),
      59:['','','']
    };
    cells = cells.filter(cell => !signatureRows.includes(cell.r));
    for (const r of signatureRows) signatureCols.forEach((c,i) => {
      const style = {f:{n:'Times New Roman',z:12,b:r!==52,i:r===52},h:'center',v:'middle',w:true};
      cells.push({r,c,addr:`signature-${r}-${i}`,s:styles.push(style)-1,v:signatureText[r][i]});
    });
    const merges = layout.merges.filter(([r]) => !signatureRows.includes(r) && !fullRows.includes(r));
    const rows = layout.rows.slice();
    const subjectLines = ('* Nghiệm thu:\n'+(row.tenCongViec || '')).split('\n')
      .reduce((n,line) => n + Math.max(1,Math.ceil(line.length / 95)),0);
    rows[12] = Math.max(30, subjectLines * 20 + 4);
    layout = {...layout, rows, styles, cells, merges:[...merges, ...fullRows.map(r => [r,1,r,layout.cols.length-1]),
      ...signatureRows.flatMap(r => signatureCols.map((c,i) => [r,c,r,(signatureCols[i+1] ?? layout.cols.length)-1]))]};
  }
  const s = settings || {};
  const no = Number(row.stt) || row.no || '';
  // Ngày đầu phiếu PYC lấy trực tiếp từ cột Ngày kiểm tra ở Đầu vào.
  const request = row.ngayKiemTra || '';
  const day = fmtNgayThangNam(row.ngayNghiemThu);
  const project = s.duAn || defaults['Dự án'];
  const work = s.hangMuc || defaults['Hạng mục'];
  const location = s.diaDiem || defaults['Địa điểm'];
  const owner = defaults['Chủ đầu tư'];
  const manager = s.tvgsCongTy || defaults['Ban QLDA'];
  const client = s.benGiaoThau || defaults['Bên giao thầu'];
  const contractor = s.nhaThauCongTy || defaults['Đơn vị thi công'];
  const contract = s.hopDongThiCong || defaults['Hợp đồng'];
  const supervisor = row.daiDienQLDA || s.daiDienQLDA || defaults['Đại diện QLDA'];
  const representative = row.daiDienGiaoThau || s.daiDienGiaoThau || defaults['Đại diện giao thầu'];
  const chief = row.bce && !/công ty|phúc khang/i.test(row.bce) ? row.bce : s.daiDienNhaThau || defaults['Đại diện thi công'];
  const subject = row.tenCongViec || '';
  const positionStart = subject.search(/\b(?:mặt\s+(?:ngoài|trong)|tầng|trục|khu vực)\b/iu);
  const inspectionWork = positionStart >= 0 ? subject.slice(0, positionStart).trim() : subject;
  const inspectionPosition = positionStart >= 0 ? subject.slice(positionStart).trim() : '';
  const checklist = {
    A1: isB ? 'BIÊN BẢN KIỂM TRA CÔNG TÁC BẢ TƯỜNG' : 'BIÊN BẢN KIỂM TRA CÔNG TÁC '+(id==='sonLot'?'SƠN LÓT':'SƠN PHỦ LỚP '+(id==='sonPhu1'?'1':'2')),
    F1: 'MÃ HIỆU BB: '+no+(isB?'/BBKT-B':'/BBKT-S'),
    B2: project, B3: work, B4: location,
    G2: [row.batDau,day].filter(Boolean).join(' '), G3: [row.ketThuc,day].filter(Boolean).join(' '),
    A6: inspectionWork, D6: inspectionPosition ? inspectionPosition.charAt(0).toLocaleUpperCase('vi') + inspectionPosition.slice(1) : '', C11: id==='sonLot'?(s.tieuChuanDuAn || defaults['Tiêu chuẩn sơn']):(s.tieuChuanDuAn || defaults['Tiêu chuẩn nghiệm thu']),
    C12: 'HĐ số: '+contract,
    ...(isB ? {A39:supervisor,C39:representative,F39:chief} : {}),
    A40: supervisor, C40: representative, F40: chief,
    C34: '', C35: '', C36: '', ...(isB ? {} : {C37: ''})
  };
  const byAddress = id==='pyc' ? {
    X6: 'Phú Quốc, '+fmtNgayThangNam(request), H7: project, H8: work, H9: location,
    C12: 'Số : '+no+'/YCNT/PK', J14: '- '+client, J15: '- '+manager+' - '+project,
    E19: subject, R19: row.batDau, R21: row.ketThuc, Q20: fmtDMY(row.ngayNghiemThu),
    Q22: fmtDMY(row.ngayNghiemThu), V19: chief, Z19: representative, AD19: supervisor, Q28: chief
  } : id==='bbnt' ? {
    C42: owner, I43: manager, C44: project, X44: 'Phú Quốc, '+day,
    C46: 'BIÊN BẢN SỐ: '+no+'/NTCVXD', I48: project, I49: work, I50: location, C53: '* Nghiệm thu:\n'+subject,
    E55: 'Đại diện ban QLDA: '+manager, E58: 'Đại diện bên giao thầu: '+client,
    D61: 'c.', E61: 'Đại diện đơn vị thi công: '+contractor,
    E57: '- Ông: '+supervisor, E60: '- Ông: '+representative, E62: '- Ông: '+chief,
    H65: [row.batDau,day].join(' '), H66: [row.ketThuc,day].join(' '),
    G67: s.congTrinh || defaults['Công trình'], D70: '- Hợp đồng xây dựng số: '+contract,
    D73: '- Phiếu yêu cầu nghiệm thu số '+no+'/YCNT/PK, ngày '+fmtDMY(request),
    D74: '- Tiêu chuẩn áp dụng: '+(s.tieuChuanDuAn || defaults['Tiêu chuẩn nghiệm thu']),
    K81: '', 'signature-59-0': supervisor, 'signature-59-1': representative, 'signature-59-2': chief
  } : checklist;
  const values = {};
  for (const cell of layout.cells) {
    if (Object.hasOwn(byAddress, cell.addr)) values[`${cell.r},${cell.c}`] = byAddress[cell.addr] ?? '';
  }
  if (id==='pyc') {
    const styles = layout.styles.slice();
    const cells = layout.cells.map(cell => {
      if (!['N19','R19','N20','Q20','N21','R21','N22','Q22'].includes(cell.addr)) return cell;
      const style = {...styles[cell.s], h: ['N19','N20','N21','N22'].includes(cell.addr) ? 'left' : 'right'};
      return {...cell,s:styles.push(style)-1};
    });
    return {layout:{...layout,styles,cells},values};
  }
  if (id==='bbnt') return finishBbnt(layout, values);
  return {layout, values};
}

// Tên dự án ở góc trái chia 2 hàng cân nhau, nằm ngay dưới "Ban quản lí".
function twoLines(text) {
  const t = String(text || '').trim();
  if (t.length < 30 || t.includes('\n')) return t;
  let best = -1, bestLen = Infinity;
  for (let i = t.indexOf(' '); i !== -1; i = t.indexOf(' ', i + 1)) {
    const len = Math.max(i, t.length - i - 1);
    if (len < bestLen) { bestLen = len; best = i; }
  }
  return best < 0 ? t : t.slice(0, best) + '\n' + t.slice(best + 1);
}

// Mục "c. Các ý kiến khác" bắt đầu trang sau, có 2 dòng chấm để viết tay.
function finishBbnt(layout, values) {
  const cStart = layout.cells.find(cell => cell.addr === 'E80').r;
  const line = layout.cells.find(cell => cell.addr === 'D81').r;
  const shift = r => (r > line ? r + 1 : r);
  const styles = layout.styles.slice();
  const cells = [];
  for (const cell of layout.cells) {
    let s = cell.s;
    if (cell.addr === 'C44') s = styles.push({...styles[s], v:'top', pt:27, w:true}) - 1;
    cells.push({...cell, s, r:shift(cell.r)});
    if (cell.r === line) cells.push({r:line + 1, c:cell.c, s, addr:`extra-${cell.addr}`});
  }
  // Ô tên dự án rộng bằng ô "Ban quản lí" để cùng tâm; phần còn lại của dòng vẫn giữ nét gạch dưới.
  const head = layout.cells.find(cell => cell.addr === 'C43');
  const headEnd = 10; // rộng bằng dòng tên công ty ở cỡ chữ 12
  const nameCell = layout.cells.find(cell => cell.addr === 'C44');
  const nameEnd = layout.merges.find(([r0, c0]) => r0 === nameCell.r && c0 === nameCell.c)?.[3] ?? headEnd;
  const under = styles.push({bb:styles[nameCell.s].bb}) - 1;
  for (let c = headEnd + 1; c <= nameEnd; c++) {
    const at = cells.findIndex(cell => cell.r === nameCell.r && cell.c === c);
    const filler = {r:nameCell.r, c, s:under, addr:`name-line-${c}`};
    if (at < 0) cells.push(filler); else cells[at] = filler;
  }
  const merges = layout.merges.map(([r0, c0, r1, c1]) => [shift(r0), c0, shift(r1), c0 === 0 && (r0 === nameCell.r || r0 === head.r) ? headEnd : c1]);
  const rows = layout.rows.slice();
  rows[line] = Math.max(30, rows[line]);
  rows.splice(line + 1, 0, rows[line]);
  const shifted = {};
  for (const [key, value] of Object.entries(values)) {
    const [r, c] = key.split(',').map(Number);
    shifted[`${shift(r)},${c}`] = value;
  }
  const name = layout.cells.find(cell => cell.addr === 'C44');
  const nameKey = `${shift(name.r)},${name.c}`;
  if (shifted[nameKey]) shifted[nameKey] = twoLines(shifted[nameKey]);
  return {layout:{...layout, styles, cells, merges, rows, pageBreakBefore:[cStart], page:{...layout.page, fontScale:0.965, margins:{...layout.page.margins, l:0.5, r:0.25}}}, values:shifted};
}
