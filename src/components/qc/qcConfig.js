// Cấu hình Hồ sơ QC: danh mục mặc định (tab "Dữ liệu"), công thức mã số, checklist biểu mẫu.
// Mô phỏng file Google Sheet "Nghiệm thu Sơn nước".

export const DEFAULT_SETTINGS = {
  codePrefix: 'K5DH-BCE',
  thanhPho: 'TP. Hồ Chí Minh',
  duAn: 'Nhà Ở An Sinh Xã Hội - Khu 5 Định Hòa.',
  congTrinh: 'Chung Cư Cao Tầng - Khu 5 Định Hòa.',
  diaDiem: 'Phường Chánh Hiệp, Thành Phố Hồ Chí Minh.',
  hangMuc: 'Thi công xây dựng và cung cấp lắp đặt thiết bị',
  tvgsCongTy: 'Công ty Cổ phần Tư vấn Thiết kế Công nghiệp và Dân dụng (IDCo)',
  nhaThauCongTy: 'Công ty Cổ phần Xây dựng & Giao Thông Bình Dương (BCE)',
  chiHuyTruong: 'Trương Công Bình',
  chiHuyPho: 'Võ Trường Hưng',
  truongQAQC: 'Nguyễn Trí Hiển',
  giamSatTruong: 'Đặng Quang Lệ',
  hopDongTVGS: '10/09/2025/HĐVT/HĐ',
  hopDongThiCong: '40/08/2025/HĐVT/HĐ',
  tieuChuanDuAn: '156/2024/QĐ-B.I.M-IDC, ngày 10/06/2024',
  defaultVatLieu: 'Sơn',
  defaultNhaCungCap: 'AkzoNobel'
};

// Chỉ các cài đặt còn tác dụng. Nội dung cố định của phiếu (tên công ty, người ký, số hợp đồng...) lấy đúng như file Sheet gốc.
export const SETTINGS_FIELDS = [
  { key: 'codePrefix', label: 'Tiền tố mã hồ sơ' },
  { key: 'defaultVatLieu', label: 'Vật liệu mặc định (hồ sơ vật liệu)' },
  { key: 'defaultNhaCungCap', label: 'Nhà cung cấp mặc định (hồ sơ vật liệu)' }
];

// Danh mục (tab "Dữ liệu")
export const DEFAULT_LISTS = {
  khoi: [
    { name: 'Khối G8', code: 'G8' }, { name: 'Khối G9', code: 'G9' }, { name: 'Khối H9', code: 'H9' },
    { name: 'Khối H10', code: 'H10' }, { name: 'Khối H11', code: 'H11' }, { name: 'Khối H12', code: 'H12' },
    { name: 'Khối Nhà Xe P1', code: 'P1' }, { name: 'Khối Nhà Xe P2', code: 'P2' }, { name: 'Khối Nhà Xe P3', code: 'P3' },
    { name: 'Khối Nhà Xe P4', code: 'P4' }, { name: 'Toàn khu', code: 'ZZ' }
  ],
  tang: [
    { code: 'ZZ', name: 'Nhiều tầng' }, { code: 'XX', name: 'Không áp dụng cho Tầng' }, { code: 'PF', name: 'Cọc & Móng' },
    { code: '01', name: 'Tầng 1' }, { code: 'M1', name: 'Tầng lửng của tầng 1' }, { code: 'M2', name: 'Tầng lửng của tầng 2' },
    ...Array.from({ length: 19 }, (_, i) => ({ code: String(i + 2).padStart(2, '0'), name: `Tầng ${i + 2}` })),
    { code: 'TR', name: 'Tầng sân thượng' }, { code: 'RF', name: 'Tầng mái' }, { code: 'SB', name: 'Tầng bán hầm' }
  ],
  boMon: [
    { name: 'Kiến trúc', code: 'AR' }, { name: 'Kết cấu', code: 'ST' }, { name: 'Điều hòa thông gió', code: 'AC' },
    { name: 'Cấp thoát nước', code: 'PS' }, { name: 'Hệ thống điện', code: 'ES' }, { name: 'Hệ thống điện nhẹ', code: 'EL' },
    { name: 'Phòng cháy chữa cháy', code: 'FF' }, { name: 'Cơ điện', code: 'MEP' }, { name: 'Hạ tầng', code: 'IS' },
    { name: 'Thang máy', code: 'ELV' }, { name: 'Phần chung', code: 'GE' }
  ],
  congTac: [
    { name: 'Công tác lắp dựng tấm tường bê tông đúc sẵn Acotec', code: '16' },
    { name: 'Công tác thi công sơn (trong nhà)', code: '21' },
    { name: 'Công tác thi công sơn (ngoài nhà)', code: '22' }
  ],
  vatLieu: [
    { name: 'Thép', code: 'REB' }, { name: 'Băng cản nước', code: 'WST' }, { name: 'Chống thấm', code: 'WPR' },
    { name: 'Tấm tường bê tông bê tông đúc sẵn Acotec', code: 'LCP' }, { name: 'Hệ trần thạch cao', code: 'GSC' },
    { name: 'Hệ vách thạch cao', code: 'GSW' }, { name: 'Hệ cửa sổ nhôm kính', code: 'ALW' }, { name: 'Sơn', code: 'PAI' }
  ],
  bce: [
    { name: 'Nguyễn Viết Phước', chucVu: 'Cán bộ kỹ thuật' }, { name: 'Nguyễn Lê Phong', chucVu: 'Cán bộ kỹ thuật' },
    { name: 'Phan Minh Tuấn', chucVu: 'Cán bộ kỹ thuật' }, { name: 'Phạm Ngọc Thanh', chucVu: 'Cán bộ kỹ thuật' },
    { name: 'Trần Thanh Huynh', chucVu: '' }, { name: 'Đoàn Hữu Thành', chucVu: 'Cán bộ kỹ thuật' },
    { name: 'Võ Văn Phi', chucVu: 'Cán bộ kỹ thuật' }, { name: 'Võ Trường Hưng', chucVu: 'Chỉ huy phó' },
    { name: 'Nguyễn Trí Hiển', chucVu: 'Trưởng QAQC' }, { name: 'Huỳnh Tuấn Anh', chucVu: 'QAQC' },
    { name: 'Phan Thanh Hải', chucVu: 'QAQC' }
  ],
  tvgs: [
    { name: 'Đặng Quang Lệ', chucVu: 'Giám sát trưởng' }, { name: 'Nguyễn Thanh Tình', chucVu: 'Giám sát' },
    { name: 'Phạm Ngọc Tấn', chucVu: 'Giám sát' }, { name: 'Cù Chính Sỹ', chucVu: 'Giám sát' }
  ],
  tinhTrang: ['Chưa ký', 'Đã ký', 'Đang xuất', 'Đang BCE'],
  ipc: Array.from({ length: 20 }, (_, i) => `IPC ${String(i + 1).padStart(2, '0')}`).toSpliced(4, 0, 'Bổ sung'),
  nhaCungCap: ['Vinakyoei', 'Macco', 'Fortek Acotec', 'AkzoNobel']
};

export const LIST_DEFS = [
  { key: 'khoi', label: 'Khối tích', fields: [{ k: 'name', l: 'Khu vực' }, { k: 'code', l: 'Mã hiệu' }] },
  { key: 'tang', label: 'Tầng', fields: [{ k: 'code', l: 'Mã hiệu' }, { k: 'name', l: 'Vị trí' }] },
  { key: 'boMon', label: 'Bộ môn', fields: [{ k: 'name', l: 'Bộ môn' }, { k: 'code', l: 'Mã hiệu' }] },
  { key: 'congTac', label: 'Công tác thi công', fields: [{ k: 'name', l: 'Công tác' }, { k: 'code', l: 'Mã hiệu' }] },
  { key: 'vatLieu', label: 'Vật liệu đầu vào', fields: [{ k: 'name', l: 'Vật liệu' }, { k: 'code', l: 'Mã hiệu' }] },
  { key: 'bce', label: 'Cán bộ BCE', fields: [{ k: 'name', l: 'Họ tên' }, { k: 'chucVu', l: 'Chức vụ' }] },
  { key: 'tvgs', label: 'Tư vấn giám sát', fields: [{ k: 'name', l: 'Họ tên' }, { k: 'chucVu', l: 'Chức vụ' }] },
  { key: 'tinhTrang', label: 'Tình trạng', simple: true },
  { key: 'ipc', label: 'IPC', simple: true },
  { key: 'nhaCungCap', label: 'Nhà cung cấp', simple: true }
];

export const mergeLists = (lists) => {
  const out = { ...DEFAULT_LISTS };
  Object.keys(lists || {}).forEach((k) => { if (Array.isArray(lists[k])) out[k] = lists[k]; });
  return out;
};

// ===== Ngày tháng =====
// Lưu dạng YYYY-MM-DD (input type=date)
export const fmtDMY = (iso) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  return y && m && d ? `${d}-${m}-${y}` : String(iso);
};
export const fmtNgayThangNam = (iso) => {
  if (!iso) return 'ngày ...... tháng ...... năm ......';
  const [y, m, d] = String(iso).split('-');
  return `ngày ${d} tháng ${m} năm ${y}`;
};
export const addDays = (iso, n) => {
  if (!iso) return '';
  const dt = new Date(`${iso}T00:00:00`);
  if (isNaN(dt)) return '';
  dt.setDate(dt.getDate() + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const pad = (v, n) => {
  const s = String(v ?? '').trim();
  return /^\d+$/.test(s) ? s.padStart(n, '0') : s;
};

const hangMucOf = (row, kind) => (row.boMon === 'AR' ? 'C. Phần hoàn thiện' : row.tang === 'PF' ? 'A. Phần ngầm' : (kind === 'material' ? 'B. Phần khung' : 'B. Phần thân'));

// ===== Cột bảng Đầu vào =====
// type: text | textarea | date | select | computed | stt
// Đúng thứ tự cột của tab "Đầu vào Vật liệu" trong Sheet (cột A → Y).
// type 'hidden' = cột tự tính (cam trong Sheet), vẫn được tính và hiển thị ở biểu mẫu in.
export const MATERIAL_COLUMNS = [
  { key: 'stt', label: 'STT', type: 'stt', w: 56 },
  { key: 'soPhieu', label: 'Số Phiếu YC', type: 'hidden', w: 250 },
  { key: 'bbnt', label: 'BBNT', type: 'hidden', w: 250 },
  { key: 'checklist', label: 'Checklist', type: 'hidden', w: 250 },
  { key: 'khoi', label: 'Khối', type: 'select', list: 'khoi', optValue: 'code', w: 70 },
  { key: 'tang', label: 'Tầng', type: 'hidden', list: 'tang', optValue: 'code', w: 70 },
  { key: 'boMon', label: 'Bộ môn', type: 'hidden', list: 'boMon', optValue: 'code', w: 70 },
  { key: 'tenVatLieu', label: 'Tên vật liệu', type: 'select', list: 'vatLieu', optValue: 'name', w: 130 },
  { key: 'maVatLieu', label: 'Mã vật liệu', type: 'hidden', w: 70 },
  { key: 'soBB', label: 'Số BB cho từng vật liệu', type: 'hidden', w: 70 },
  { key: 'dot', label: 'Đợt', type: 'computed', w: 50 },
  { key: 'kichThuocSoLuong', label: 'Kích thước - Số lượng', type: 'textarea', w: 380 },
  { key: 'nhaCungCap', label: 'Nhà cung cấp', type: 'hidden', list: 'nhaCungCap', free: true, w: 120 },
  { key: 'ngayGiaoHang', label: 'Ngày giao hàng', type: 'date', w: 120 },
  { key: 'ngayNghiemThu', label: 'Ngày nghiệm thu', type: 'date', w: 120 },
  { key: 'batDau', label: 'Bắt đầu', type: 'text', w: 70 },
  { key: 'ketThuc', label: 'Kết thúc', type: 'text', w: 70 },
  { key: 'soKQTN', label: 'Số KQTN', type: 'text', w: 150 },
  { key: 'ngayKQTN', label: 'Ngày KQTN', type: 'date', w: 120 },
  { key: 'bce', label: 'BCE', type: 'select', list: 'bce', optValue: 'name', w: 150 },
  { key: 'tvgs', label: 'TVGS', type: 'select', list: 'tvgs', optValue: 'name', w: 150 },
  { key: 'ipc', label: 'IPC', type: 'select', list: 'ipc', free: true, w: 90 },
  { key: 'giaoHoSo', label: 'Giao hồ sơ', type: 'select', list: 'tinhTrang', w: 100 },
  { key: 'ghiChu', label: 'Ghi chú', type: 'textarea', w: 260 },
  { key: 'hangMucRow', label: 'Hạng mục', type: 'hidden', w: 140 },
  // Ảnh đính kèm (không có trong Sheet, thêm cuối bảng),
  // Ảnh đính kèm (không có trong Sheet) — nằm cuối bảng
  { key: 'phieuDat', label: 'Phiếu ĐH', title: 'Phiếu đặt hàng (ảnh / PDF)', type: 'files', w: 64 },
  { key: 'phieuTN', label: 'Phiếu TN', title: 'Phiếu thí nghiệm (ảnh / PDF)', type: 'files', w: 64 },
  { key: 'phieuNhan', label: 'Phiếu NH', title: 'Phiếu nhận hàng (ảnh / PDF)', type: 'files', w: 64 }
];

export const QUALITY_COLUMNS = [
  { key: 'stt', label: 'STT', type: 'stt', w: 56 },
  { key: 'soPhieu', label: 'Số Phiếu YC', type: 'computed', w: 220 }, // hiện ở bảng (chỉ xem), tự tính
  { key: 'bbnt', label: 'BBNT', type: 'hidden', w: 230 },
  { key: 'checklist', label: 'Checklist', type: 'hidden', w: 220 },
  { key: 'khoi', label: 'Khối', type: 'select', list: 'khoi', optValue: 'code', w: 70 },
  { key: 'tang', label: 'Tầng', type: 'select', list: 'tang', optValue: 'code', w: 70 },
  { key: 'boMon', label: 'Bộ môn', type: 'hidden', list: 'boMon', optValue: 'code', w: 70 },
  { key: 'tenCongViec', label: 'Tên công việc', type: 'select', list: 'congTac', optValue: 'name', w: 170 },
  { key: 'maCongTac', label: 'Mã công tác', type: 'hidden', w: 60 },
  { key: 'soBB', label: 'Số BB cho từng công tác', type: 'hidden', w: 60 },
  { key: 'cauKien', label: 'Cấu kiện', type: 'text', w: 330 },
  { key: 'truc', label: 'Trục', type: 'text', w: 95 },
  { key: 'ngayKiemTra', label: 'Ngày kiểm tra / Ngày đổ bê tông', type: 'date', w: 120 },
  { key: 'ngayNghiemThu', label: 'Ngày nghiệm thu', type: 'date', w: 120 },
  { key: 'batDau', label: 'Bắt đầu', type: 'text', w: 70 },
  { key: 'ketThuc', label: 'Kết thúc', type: 'text', w: 70 },
  { key: 'soKQTN', label: 'Số KQTN', type: 'hidden', w: 110 },
  { key: 'ngayKQTN', label: 'Ngày KQTN', type: 'hidden', w: 120 },
  { key: 'bce', label: 'Kỹ thuật BCE', type: 'select', list: 'bce', optValue: 'name', w: 125 },
  { key: 'tvgs', label: 'TVGS', type: 'select', list: 'tvgs', optValue: 'name', w: 105 },
  { key: 'ipc', label: 'IPC', type: 'select', list: 'ipc', free: true, w: 90 },
  { key: 'ngayGiaoBCE', label: 'Ngày giao hồ sơ qua BCE', type: 'date', w: 120 },
  { key: 'tinhTrang', label: 'Tình trạng', type: 'select', list: 'tinhTrang', w: 100 },
  { key: 'ngayGiaoIDCo', label: 'Ngày giao hồ sơ qua IDCo', type: 'date', w: 120 },
  { key: 'hangMucRow', label: 'Hạng mục', type: 'hidden', w: 140 },
  { key: 'ghiChu', label: 'Ghi chú', type: 'textarea', w: 54 },
  { key: 'nhatKy', label: 'Nhật ký', type: 'textarea', w: 130 }
];

// Mặc định cho dòng mới (giống dòng trống trong Sheet)
export const newRow = (kind) => (kind === 'material'
  ? { id: `qc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, khoi: 'ZZ', tang: 'ZZ', boMon: 'AR', batDau: '8h00', ketThuc: '9h00', soKQTN: '...... LAS .............' }
  : { id: `qc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, boMon: 'AR', truc: '', batDau: '', ketThuc: '' });

// Tính các cột công thức cho toàn bảng (giống ARRAYFORMULA / COUNTIFS trong Sheet)
export const MASTIC_PACKAGES = {
  apartment: { label:'Căn hộ', parts:['Dầm, trần BTCT căn hộ','Tường căn hộ'], modes:['tran','tuong'] },
  common: { label:'Khu vực chung', parts:['Tường, dầm, trần hành lang, WC, phòng kỹ thuật, cầu thang bộ'], modes:['tuong','tran'] },
  loggia: { label:'Dầm, trần lô gia', parts:['Dầm, trần lô gia / ban công'], modes:['tran'] },
  outside: { label:'Tường ngoài nhà', parts:['Tường ngoài nhà'], modes:['tuong'] }
};

export function masticPackageFor(row) {
  if (!row) return '';
  if (Object.hasOwn(MASTIC_PACKAGES,row.masticPackage)) return row.masticPackage;
  const tidy = v => String(v || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d');
  const component = tidy(row.cauKien), work = tidy(row.tenCongViec);
  if (!/\bmastic\b|\bba\b/.test(work)) return '';
  for (const text of [component,work]) {
    if (/\b(lo\s*gia|ban\s*cong)\b/.test(text)) {
      if (/\b(dam|tran)\b/.test(text)) return 'loggia';
      if (/\btuong\b/.test(text)) return ''; // chỉ là nhóm Light tường, không suy thành hồ sơ tường ngoài
    }
    if (/\bngoai nha\b/.test(text) && (/\btuong\b/.test(text) || !/\b(dam|tran)\b/.test(text))) return 'outside';
    if (/\bcan ho\b/.test(text)) return 'apartment';
    if (/\b(hanh lang|wc|pkt|ctb|phong ky thuat|cau thang bo|khu vuc chung)\b/.test(text)) return 'common';
  }
  return 'apartment';
}

export const isSingleMasticPackage = row => !!row?.masticDossier && row.masticDossier !== 'apartment';
export const masticPackageModes = row => isSingleMasticPackage(row) ? MASTIC_PACKAGES[row.masticDossier].modes : [];
export const masticDossierFormIds = (row, group) => isSingleMasticPackage(row)
  ? ['pyc','bbnt','mastic'] : group ? groupFormIds(group) : null;
export function makeMasticPackageRows(key, work = '') {
  if (!Object.hasOwn(MASTIC_PACKAGES,key)) return [];
  return MASTIC_PACKAGES[key].parts.map(cauKien=>({
    ...newRow('quality'), masticPackage:key, tenCongViec:work, cauKien, ngayKiemTra:'', ngayNghiemThu:''
  }));
}

export const computeRows = (kind, rows, lists, settings) => {
  const prefix = settings.codePrefix || 'K5DH-BCE';
  const out = [];
  if (kind === 'material') {
    rows.forEach((r, i) => {
      // Dòng đã có thông tin (số lượng, ngày, phiếu...) thì tự dùng vật liệu / nhà cung cấp mặc định
      const active = !!(r.tenVatLieu || r.kichThuocSoLuong || r.ngayGiaoHang || r.ngayNghiemThu || r.ngayKQTN || (r.phieuDat || []).length || (r.phieuTN || []).length || (r.phieuNhan || []).length);
      const tenVL = r.tenVatLieu || (active ? (settings.defaultVatLieu || '') : '');
      const vl = (lists.vatLieu || []).find((x) => x.name === tenVL);
      const ma = vl?.code || '';
      const has = !!tenVL;
      const prev = out.slice(0, i);
      const soBB = has ? prev.filter((p) => p.maVatLieu === ma && p.tang === r.tang && p.boMon === r.boMon).length + 1 : '';
      const dot = has ? prev.filter((p) => p.maVatLieu === ma).length + 1 : '';
      const code = (t) => (has ? `${prefix}-ZZ-${r.tang || 'ZZ'}-${t}-${r.boMon || ''}-${String(soBB).padStart(4, '0')}_${ma}` : '');
      out.push({
        ...r,
        stt: String(i + 1).padStart(4, '0'),
        khoi: r.khoi || 'ZZ',
        tenVatLieu: tenVL,
        nhaCungCap: r.nhaCungCap || (active ? (settings.defaultNhaCungCap || '') : ''),
        maVatLieu: ma,
        soBB: has ? String(soBB).padStart(4, '0') : '',
        dot: has ? String(dot) : '',
        soPhieu: code('IR'),
        bbnt: code('MA'),
        checklist: code('INR'),
        hangMucRow: hangMucOf(r, 'material')
      });
    });
  } else {
    // Bả mastic theo ý TVGS: mỗi tầng một bộ hồ sơ chung cho dòng trần và dòng tường
    // (chung số PYC / BBNT, checklist .1 = trần, .2 = tường).
    const groups = [];
    rows.forEach((r, i) => {
      const ct = (lists.congTac || []).find((x) => x.name === r.tenCongViec);
      const ma = ct?.code || '';
      const has = !!r.tenCongViec && (!settings.masticPackagesEnabled || !r.masticPackage || !!(r.khoi && r.tang));
      const prev = out.slice(0, i);
      const masticDossier = has && settings.masticPackagesEnabled ? masticPackageFor(r) : '';
      const part = has && (settings.masticPackagesEnabled ? masticDossier === 'apartment' : isMasticWork(r)) ? cauKienPart(r.cauKien) : '';
      const sameKey = (p) => p.maCongTac === ma && p.khoi === r.khoi && p.tang === r.tang && p.boMon === r.boMon;
      let group = null;
      let soBB = '';
      if (part) {
        group = groups.find((g) => g.key === `${ma}|${r.khoi}|${r.tang}|${r.boMon}` && !g.parts[part]);
        if (group) soBB = group.soBB;
      }
      if (has && !group) {
        // số bộ = số bộ / dòng riêng đã có của cùng công tác, khối, tầng (một bộ trần + tường chỉ tính một lần)
        soBB = new Set(prev.filter(sameKey).map((p) => p.groupId || p.id)).size + 1;
        if (part) { group = { id: r.id, key: `${ma}|${r.khoi}|${r.tang}|${r.boMon}`, soBB, parts: {} }; groups.push(group); }
      }
      if (group) group.parts[part] = r.id;
      const code = (t) => (has ? `${prefix}-${String(r.khoi || '').split(',').map((s) => s.trim()).filter(Boolean).join('+')}-${pad(r.tang, 2)}-${t}-${r.boMon || ''}-${pad(ma, 2)}${String(soBB).padStart(2, '0')}` : '');
      out.push({
        ...r,
        stt: String(i + 1).padStart(4, '0'),
        maCongTac: ma,
        soBB: has ? String(soBB).padStart(2, '0') : '',
        soPhieu: code('IR'),
        bbnt: code('MOA'),
        checklist: code('INR'),
        hangMucRow: hangMucOf(r, 'quality'),
        ...(masticDossier ? { masticDossier } : {}),
        ...(group ? { groupId: group.id, part } : {})
      });
    });
  }
  return out;
};

// Dòng bả mastic / bả bột
export const isMasticWork = (r) => /mastic|bả|bã|ba\s*bột/i.test(`${r.tenCongViec || ''} ${r.cauKien || ''}`.normalize('NFC'));
// Cấu kiện chỉ là trần (dầm, trần) hoặc chỉ là tường (tường, cột, trụ); ghi cả hai thì không tách
export const cauKienPart = (text) => {
  const t = String(text || '').normalize('NFC').toLowerCase();
  const tran = /dầm|trần/.test(t);
  const tuong = /tường|cột|trụ/.test(t);
  return tran && !tuong ? 'tran' : tuong && !tran ? 'tuong' : '';
};

// "Dầm, trần căn hộ tầng 02" + "Tường, cột, trụ căn hộ tầng 02" → "Dầm, trần, tường, cột, trụ căn hộ tầng 02"
const TANG_TAIL = /\s*((?:căn hộ\s+)?tầng\s+\S+)\s*$/i;
export const joinCauKien = (tran, tuong) => {
  const a = String(tran || '').normalize('NFC').trim();
  const b = String(tuong || '').normalize('NFC').trim();
  if (!a || !b) return a || b;
  const tail = (a.match(TANG_TAIL) || b.match(TANG_TAIL) || [])[1] || '';
  const strip = (s) => s.replace(TANG_TAIL, '').replace(/[,;\s]+$/, '');
  const rest = strip(b);
  return `${strip(a)}, ${rest.charAt(0).toLowerCase()}${rest.slice(1)}${tail ? ` ${tail}` : ''}`;
};

// Bộ hồ sơ của một dòng đã tính: các dòng trần / tường chung bộ (theo groupId)
export const groupMembers = (computedRows, row) => {
  if (!row?.groupId) return null;
  const members = computedRows.filter((x) => x.groupId === row.groupId);
  return { tran: members.find((x) => x.part === 'tran') || null, tuong: members.find((x) => x.part === 'tuong') || null };
};

// Bộ đủ (PYC + BBNT + 2 checklist) khi cả trần và tường đã có ngày nghiệm thu; mới xong một phần thì chỉ có checklist + mặt bằng
// Bổ sung phần còn thiếu mà không sao chép ngày, chữ ký hoặc kết quả kiểm tra.
export function completeMasticPairs(rows, lists, settings) {
  const computed = computeRows('quality', rows, lists, settings);
  const extra = [];
  for (const r of computed) {
    if (r.groupId !== r.id || !r.tang || !r.khoi) continue;
    const g = groupMembers(computed, r);
    if (!g || (g.tran && g.tuong)) continue;
    const tail = (r.cauKien.match(TANG_TAIL) || [])[1] || ('tầng ' + r.tang);
    const copy = { id: r.id + (g.tran ? '-wall' : '-ceiling'), ngayKiemTra: '', ngayNghiemThu: '',
      cauKien: (g.tran ? 'Tường, cột, trụ ' : 'Dầm, trần ') + tail };
    if (r.masticPackage === 'apartment') copy.masticPackage = 'apartment';
    for (const field of ['khoi','tang','boMon','tenCongViec','truc','batDau','ketThuc','bce','tvgs','ipc']) copy[field] = r[field] || '';
    if (rows.some(x => x.id === copy.id)) copy.id = newRow('quality').id;
    extra.push(copy);
  }
  if (!extra.length) return rows;
  const end = rows.reduce((n,r,i) => r.tenCongViec ? i+1 : n, 0);
  return [...rows.slice(0,end), ...extra, ...rows.slice(end)];
}

export const groupFormIds = (g) => {

  const ids = [...(g.tran ? ['mastic1'] : []), ...(g.tuong ? ['mastic2'] : [])];
  return ['pyc', 'bbnt', ...ids];
};

// Dòng dữ liệu đưa vào từng phiếu của bộ: PYC/BBNT là dòng gộp, checklist .1 / .2 là dòng trần / tường

// Ngày tổng chỉ có khi cả hai cấu kiện đã có ngày kiểm tra hợp lệ.
const validInspectionDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const day = new Date(value + 'T00:00:00Z');
  return Number.isNaN(day.getTime()) || day.toISOString().slice(0,10) !== value ? '' : value;
};
export function masticAcceptanceDate(group) {
  const tran = validInspectionDate(group?.tran?.ngayKiemTra);
  const tuong = validInspectionDate(group?.tuong?.ngayKiemTra);
  return tran && tuong ? (tran > tuong ? tran : tuong) : '';
}

// "1-3, 5" → các số bộ 1, 2, 3, 5
export function parseSetNumbers(text) {
  const out = new Set();
  for (const [, a, b] of String(text || '').matchAll(/(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?/g)) {
    const from = Number(a), to = Number(b || a);
    for (let n = Math.min(from, to); n <= Math.max(from, to); n++) out.add(n);
  }
  return out;
}

// Tên cán bộ BCE cho giấy tờ G9; không ghi ngược vào dữ liệu hồ sơ.
export function withQcBceSigner(project, kind, row) {
  const name = String(project || '').trim().normalize('NFC').toLocaleUpperCase('vi');
  const block = String(row?.khoi || '').trim().toUpperCase();
  return kind === 'quality' && name === 'KHU 5 ĐỊNH HÒA' && block === 'G9'
    ? { ...row, bce:'Nguyễn Huỳnh Hữu Phúc' }
    : row;
}

export const groupFormRow = (g, formId) => {
  const base = g.tran || g.tuong;
  if (formId === 'mastic1' || formId === 'mastic2') {
    const r = formId === 'mastic1' ? g.tran : g.tuong;
    return r ? { ...r, checklist: `${r.checklist} .${formId === 'mastic1' ? 1 : 2}` } : null;
  }
  if (!base) return null;
  const date = masticAcceptanceDate(g);
  if (!g.tran || !g.tuong) return { ...base, ngayKiemTra:'', ngayNghiemThu:'' };
  const last = g.tran.ngayNghiemThu === g.tuong.ngayNghiemThu
    ? (date && g.tuong.ngayKiemTra > g.tran.ngayKiemTra ? g.tuong : g.tran)
    : (String(g.tuong.ngayNghiemThu || '') > String(g.tran.ngayNghiemThu || '') ? g.tuong : g.tran);
  return {
    ...base,
    cauKien: joinCauKien(g.tran.cauKien, g.tuong.cauKien),
    ngayKiemTra: date,
    ngayNghiemThu: date,
    batDau: last.batDau,
    ketThuc: last.ketThuc
  };
};

// ===== Checklist các biên bản kiểm tra =====
// level: 'sec' = mục La Mã (I, II), 'item' = mục số, 'sub' = dòng con không số
const S = (no, text, method = '') => ({ no, text, method, level: 'sec' });
const I = (no, text, method) => ({ no, text, method, level: 'item' });
const B = (text, method) => ({ no: '', text, method, level: 'sub' });

export const CHECK_TEMPLATES = {
  kiemTraVL: {
    title: ['BIÊN BẢN KIỂM TRA', 'VẬT LIỆU, THIẾT BỊ, SẢN PHẨM CHẾ TẠO SẴN TRƯỚC KHI SỬ DỤNG'],
    items: [
      S('I', 'Hồ sơ'),
      I('1', 'Chứng chỉ xuất xứ', 'Mắt thường (hồ sơ đi kèm)'),
      I('2', 'Chứng chỉ chất lượng sản phẩm', 'Mắt thường (hồ sơ đi kèm)'),
      I('3', 'Phiếu giao nhận', 'Mắt thường (hồ sơ đi kèm)'),
      S('II', 'Kiểm tra'),
      I('1', 'Nguyên đai, nguyên kiện', 'Mắt thường'),
      I('2', 'Tình trạng thiết bị (mới 100% hay đã qua sử dụng)', 'Mắt thường'),
      I('3', 'Chủng loại, nhãn hiệu', 'Mắt thường'),
      { no: '4', text: 'Khác', method: '', level: 'item', noCheck: true }
    ]
  },
  mastic: {
    title: ['BIÊN BẢN KIỂM TRA', 'THI CÔNG LỚP MASTIC SƠN NƯỚC'],
    items: [
      S('I', 'CÔNG TÁC CHUẨN BỊ'),
      I('1', 'Sàn thao tác, lối đi an toàn', 'Mắt thường/Thước'),
      I('2', 'Trang bị bảo hộ cá nhân, biển báo', 'Mắt thường'),
      I('3', 'Hệ thống điện, đèn chiếu sáng', 'Mắt thường'),
      I('4', 'Biên bản kiểm tra công tác tô trát đã có, đề ngày', 'Bản vẽ/ Mắt thường'),
      I('5', 'Loại bột trét sử dụng', 'Mắt thường'),
      I('6', 'Hướng dẫn sử dụng vật liệu của nhà sản xuất', 'Mắt thường/Thước'),
      I('7', 'Bọc che khuôn cửa, cánh cửa', 'Mắt thường/Thước'),
      I('8', 'Bọc che các thiết bị đã lắp đặt', 'Mắt thường'),
      I('9', 'Số lớp bột trét', 'Mắt thường'),
      I('10', 'Độ ẩm bề mặt', 'Bản vẽ/ Mắt thường'),
      S('II', 'CHẤT LƯỢNG THI CÔNG', 'Mắt thường/Thước'),
      I('1', 'Liều lượng pha trộn', 'Mắt thường/Thước'),
      I('2', 'Bề mặt lớp bả (phẳng, không lỗ mọt, không nứt nẻ)', 'Mắt thường/Thước'),
      I('3', 'Kiểm tra các vị trí đặc biệt', 'Mắt thường/Thước'),
      B('- Mặt dưới bệ cửa sổ, cửa lá sách', 'Mắt thường/Thước'),
      B('- Chân tường, góc tường, góc trần', 'Mắt thường/Thước'),
      B('- Tại các vị trí lắp đặt thiết bị', 'Mắt thường/Thước'),
      I('4', 'Dọn vệ sinh khu vực thi công', 'Mắt thường/Thước')
    ]
  },
  sonLot: {
    title: ['BIÊN BẢN KIỂM TRA', 'THI CÔNG SƠN LÓT'],
    items: [
      S('I', 'CÔNG TÁC CHUẨN BỊ'),
      I('1', 'Sàn thao tác, lối đi an toàn', 'Mắt thường/Thước'),
      I('2', 'Trang bị bảo hộ cá nhân, biển báo', 'Mắt thường'),
      I('3', 'Hệ thống điện, đèn chiếu sáng', 'Mắt thường'),
      I('4', 'Biên bản kiểm tra công tác mastic đã có đề ngày', 'Bản vẽ/ Mắt thường'),
      I('5', 'Bề mặt sạch và khô', 'Mắt thường'),
      I('6', 'Đánh dấu vị trí, cao độ', 'Mắt thường/Thước'),
      I('7', 'Các thiết bị lắp đặt đã có bao bọc bảo vệ', 'Mắt thường/Thước'),
      I('8', 'Qui trình sơn lót của nhà cung cấp', 'Mắt thường'),
      I('9', 'Vật liệu', 'Mắt thường'),
      B('+ Loại sơn lót, định lượng', 'Bản vẽ/ Mắt thường'),
      B('+ Loại dung môi và liều lượng', 'Mắt thường'),
      B('+ Phương pháp sơn: phun, lăn, cọ', 'Mắt thường/Thước'),
      B('+ Catalogue của nhà sản xuất', 'Mắt thường/Thước'),
      S('II', 'CHẤT LƯỢNG THI CÔNG', 'Mắt thường/Thước'),
      I('1', 'Bề dày', 'Mắt thường/Thước'),
      I('2', 'Độ đồng đều', ''),
      I('3', 'Chỗ nối, Khe', 'Thước'),
      I('4', 'Xung quanh thiết bị đã lắp đặt', 'Thước'),
      I('5', 'Vệ sinh khu vực thi công', 'Mắt thường')
    ]
  },
  sonPhu: {
    title: ['BIÊN BẢN KIỂM TRA', 'THI CÔNG SƠN PHỦ'],
    items: [
      S('I', 'CÔNG TÁC CHUẨN BỊ/ PREPARATION WORK'),
      I('1', 'Sàn thao tác, lối đi an toàn', 'Mắt thường/Thước'),
      I('2', 'Trang bị bảo hộ cá nhân, biển báo', 'Mắt thường'),
      I('3', 'Hệ thống điện, đèn chiếu sáng', 'Mắt thường'),
      I('4', 'Biên bản kểm tra sơn lót đã lập ngày', 'Bản vẽ/ Mắt thường'),
      I('5', 'Thời gian chờ sau khi sơn lót', 'Mắt thường'),
      I('6', 'Qui trình sơn của nhà cung cấp', 'Mắt thường/Thước'),
      I('7', 'Vật liệu', 'Mắt thường/Thước'),
      B('- Loại sơn phủ, định lượng', 'Mắt thường'),
      B('- Màu sắc', 'Mắt thường'),
      B('- Loại dung môi và liều lượng', 'Bản vẽ/ Mắt thường'),
      B('- Phương pháp sơn: lăn, phun, cọ', 'Mắt thường'),
      B('- Catalogue của nhà sản xuất', 'Mắt thường/Thước'),
      I('10', 'Các thiết bị lắp đặt đã có bao bọc bảo vệ', 'Mắt thường/Thước'),
      I('11', 'Số lần lăn sơn', 'Bản vẽ/ Mắt thường'),
      S('II', 'CHẤT LƯỢNG THI CÔNG', 'Mắt thường/Thước'),
      I('1', 'Bề dày', ''),
      I('2', 'Độ đồng đều', 'Thước'),
      I('3', 'Chỗ nối, Khe', 'Thước'),
      I('4', 'Kiểm tra xung quanh thiết bị đã lắp đặt', 'Mắt thường'),
      I('5', 'Vệ sinh khu vực thi công', 'Mắt thường')
    ]
  }
};

export const FORM_TABS = {
  material: [
    { id: 'pyc', label: '1. PYC vật liệu' },
    { id: 'bbnt', label: '2. BBNT vật liệu' },
    { id: 'kiemTraVL', label: '3. Kiểm tra VL' }
  ],
  quality: [
    { id: 'pyc', label: '1. PYC' },
    { id: 'bbnt', label: '2. BBNT' },
    { id: 'mastic1', label: '3a. Mastic .1 (trần)' },
    { id: 'mastic2', label: '3b. Mastic .2 (tường)' },
    { id: 'mastic', label: '3. Checklist mastic' },
    { id: 'sonLot', label: '4. Sơn lót' },
    { id: 'sonPhu1', label: '5a. Sơn phủ lớp 1' },
    { id: 'sonPhu2', label: '5b. Sơn phủ lớp 2' }
  ]
};
