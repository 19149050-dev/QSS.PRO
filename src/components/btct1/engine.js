// Cầu nối giữa giao diện và bộ tính Python trong public/btct1.
// Sửa file .py nào thì tăng PHIEN_BAN để trình duyệt tải lại.
export const PHIEN_BAN = '37';

// Mỗi dạng mặt bằng có bộ tính riêng. Thêm dạng mới: thêm một dòng ở đây
// và cho public/btct1/main.py chọn bộ tính theo mat_bang.
export const MAT_BANG = [
  { id: '5x3', ten: 'Dạng 1: 5 nhịp L2 (A–F) × 3 nhịp 3L1 (1–4)' },
];

// Cách rải thép sàn trên mặt bằng (public/btct1/bo_tri.py)
export const KIEU_RAI = [
  { id: 'gom', ten: 'Gom một nhịp', so: 35 },
  { id: 'bac', ten: 'Bậc thang', so: 999 },
  { id: 'sole', ten: 'So le', so: 999 },
  { id: 'tudo', ten: 'Rải tự do', so: 999 },
];

let worker = null;
let dem = 0;
const cho = new Map();

function hong(loi) {
  cho.forEach(({ reject }) => reject(new Error(loi)));
  cho.clear();
  worker?.terminate();
  worker = null;
}

export function goi(viec, du_lieu) {
  if (!worker) {
    worker = new Worker(`/btct1/worker.js?v=${PHIEN_BAN}`, { type: 'module' });
    worker.onmessage = ({ data }) => {
      const p = cho.get(data.id);
      cho.delete(data.id);
      if (!p) return;
      if (data.loi) p.reject(new Error(data.loi));
      else p.resolve(data.kq);
    };
    worker.onerror = () => hong('Không tải được bộ tính. Kiểm tra kết nối mạng rồi tải lại trang.');
  }
  return new Promise((resolve, reject) => {
    dem += 1;
    cho.set(dem, { resolve, reject });
    worker.postMessage({ id: dem, viec, du_lieu });
  });
}

// SVG -> PNG; pxmm = số điểm ảnh trên 1 mm giấy
export async function svgRaPng({ svg, w, h }, pxmm = 12) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((ok, ko) => {
      img.onload = ok;
      img.onerror = () => ko(new Error('không dựng được hình'));
      img.src = url;
    });
    const c = document.createElement('canvas');
    c.width = Math.round(w * pxmm);
    c.height = Math.round(h * pxmm);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    // toDataURL chạy ngay; toBlob bị trình duyệt hoãn khi tab đang ẩn
    const r = await fetch(c.toDataURL('image/png'));
    return new Uint8Array(await r.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function taiXuong(noiDung, ten, kieu) {
  const url = URL.createObjectURL(new Blob([noiDung], { type: kieu }));
  const a = document.createElement('a');
  a.href = url;
  a.download = ten;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
