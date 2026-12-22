// Các role của SW và mục mà mỗi role được mở. Role không có ở đây thì không đăng nhập được.
export const ADMIN = 'ADMIN';
export const NHOM_MON_HOC = 'THÀNH VIÊN NHÓM MÔN HỌC';
export const QC_BCH = 'QC BAN CHỈ HUY';
export const KY_SU = 'KỸ SƯ CÔNG TRÌNH';

export const ROLES = [NHOM_MON_HOC, QC_BCH, KY_SU, ADMIN];
// Các role gán được vào công trình; họ chỉ thấy công trình có tên mình.
export const laNguoiCongTrinh = (user) => [QC_BCH, KY_SU].includes(user?.role);

export const laAdmin = (user) => user?.role === ADMIN;
export const roleHopLe = (user) => ROLES.includes(user?.role);

// Đang ẩn theo yêu cầu, code và dữ liệu vẫn còn. Muốn hiện lại thì bỏ khỏi danh sách.
const MUC_AN = ['export-materials', 'approval'];
export const CONG_TRINH_AN = ['H5 PHAN THIẾT', 'THE FELIX SƠN NƯỚC', 'BCONS TĐH', 'THE FELIX THẠCH CAO'];

export function duocXem(user, tab) {
  if (MUC_AN.includes(tab)) return false;
  if (laAdmin(user)) return true;
  if (user?.role === NHOM_MON_HOC) return tab.startsWith('study-');
  if (user?.role === QC_BCH) return tab.startsWith('qc-');
  if (user?.role === KY_SU) return tab.startsWith('qc-') || tab === 'ipc-vat-tu';
  return false;
}
