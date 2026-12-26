import { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, Diamond, Heart, Hexagon, Pentagon, Square, Star, Triangle } from 'lucide-react';

// Màu và hình của từng lựa chọn, giống nhau trên màn chiếu và trên máy người thi.
export const MAU = ['bg-green-700', 'bg-[#0277BD]', 'bg-[#0B8583]', 'bg-[#5C8F00]', 'bg-emerald-900', 'bg-blue-700', 'bg-amber-800', 'bg-slate-600'];
export const HINH = [Triangle, Diamond, Circle, Square, Star, Hexagon, Pentagon, Heart];
export const diem = (n) => Number(n || 0).toLocaleString('vi-VN');

// Mạng treo thì bỏ lượt đó, không để màn hình đứng mãi.
const coHan = (p) => Promise.race([p, new Promise((_, huy) => { setTimeout(() => huy(new Error('network timeout')), 8000); })]);

// Hỏi trạng thái phòng thi mỗi giây và chạy đồng hồ theo giờ máy chủ.
// lay: hàm trả về trạng thái (null nếu không còn phòng); truyền null để tạm dừng.
export function usePhong(lay) {
  const [phong, setPhong] = useState(undefined);
  const [loi, setLoi] = useState('');
  const [gio, setGio] = useState(0);
  const lech = useRef({ ms: 0, rtt: Infinity });
  const moi = useRef({ luc: 0, p: undefined });

  const nhan = useCallback(async (hua, con = () => true) => {
    const t0 = Date.now(), p = await coHan(hua), t1 = Date.now();
    if (!con()) return p;
    if (p) {
      const luc = +new Date(p.now);
      // Lượt hỏi có độ trễ nhỏ nhất cho giờ máy chủ đúng nhất.
      lech.current.rtt *= 1.05;
      if (t1 - t0 <= lech.current.rtt) lech.current = { ms: luc - (t0 + t1) / 2, rtt: t1 - t0 };
      if (luc < moi.current.luc) return p; // câu trả lời cũ về muộn
      moi.current = { luc, p };
    } else moi.current = { luc: 0, p };
    setGio(Date.now() + lech.current.ms);
    setPhong(p); setLoi('');
    return p;
  }, []);

  useEffect(() => {
    if (!lay) return undefined;
    let song = true, hen, dangHoi = false;
    const vong = async () => {
      if (dangHoi) return;
      clearTimeout(hen); dangHoi = true;
      try { await nhan(lay(), () => song); } catch (e) { if (song) setLoi(e.message); }
      dangHoi = false;
      if (!song) return;
      const p = moi.current.p, con = p?.phase === 'cau' ? new Date(p.q_end) - Date.now() - lech.current.ms : 0;
      hen = setTimeout(vong, con > 0 ? Math.min(1000, con + 80) : 1000);
    };
    const hien = () => { if (!document.hidden) vong(); };
    vong();
    const dongHo = setInterval(() => setGio(Date.now() + lech.current.ms), 100);
    document.addEventListener('visibilitychange', hien);
    return () => { song = false; clearTimeout(hen); clearInterval(dongHo); document.removeEventListener('visibilitychange', hien); };
  }, [lay, nhan]);

  const cho = phong?.phase === 'cau' ? new Date(phong.q_start) - gio : 0;
  const con = phong?.phase === 'cau' ? Math.max(0, new Date(phong.q_end) - gio) : 0;
  return { phong, loi, nhan, chuanBi: cho > 0 ? Math.ceil(cho / 1000) : 0, giay: Math.ceil(con / 1000), tyLe: phong ? Math.min(1, con / (phong.seconds * 1000)) : 0 };
}

// Trang quản lý và cửa sổ trình chiếu trên cùng máy nói chuyện qua kênh này.
export const kenhChieu = (code) => new BroadcastChannel(`thi-${code}`);

// Mở cửa sổ trình chiếu, đang mở rồi thì đưa lên trước. Trả về null nếu trình duyệt chặn cửa sổ mới.
export function moManChieu(code, qr) {
  const m = window.screen;
  const w = window.open('', `chieu-${code}`, `popup=yes,width=${m.availWidth},height=${m.availHeight},left=${m.availLeft || 0},top=${m.availTop || 0}`);
  if (w && w.location.href === 'about:blank') w.location.href = `${window.location.origin}/thi/${code}/chieu${qr ? '?qr=1' : ''}`;
  w?.focus();
  return w;
}

// Trang quản lý theo dõi màn chiếu: mo là cửa sổ đang mở, qr là đang phủ mã QR giữa cuộc thi.
export function useManChieu(code) {
  const [man, setMan] = useState({ mo: false, qr: false });
  const kenh = useRef(null);
  useEffect(() => {
    const c = kenhChieu(code); kenh.current = c;
    let luc = 0;
    c.onmessage = ({ data }) => {
      if (data.loai === 'co') { luc = Date.now(); setMan({ mo: true, qr: data.qr }); }
      if (data.loai === 'dong') setMan({ mo: false, qr: false });
    };
    const hoi = () => { c.postMessage({ loai: 'hoi' }); if (Date.now() - luc > 5000) setMan((m) => (m.mo ? { mo: false, qr: false } : m)); };
    hoi();
    const t = setInterval(hoi, 1500);
    return () => { clearInterval(t); c.close(); };
  }, [code]);
  return { ...man, hienQr: (qr) => kenh.current?.postMessage({ loai: 'qr', qr }) };
}

export async function xuatXepHang(p) {
  const X = await import('xlsx-js-style');
  const ws = X.utils.aoa_to_sheet([['Hạng', 'Tên đội', 'Điểm', 'Số câu đúng', 'Tổng số câu'], ...p.board.map((b) => [b.hang, b.name, b.points, b.correct, p.count])]);
  ws['!cols'] = [8, 32, 10, 12, 12].map((wch) => ({ wch }));
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Thi trực tiếp');
  X.writeFile(wb, `Thi truc tiep ${p.title.replace(/[\\/:*?"<>|]/g, ' ')}.xlsx`);
}
