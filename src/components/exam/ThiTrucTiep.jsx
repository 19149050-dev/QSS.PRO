'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowRight, Check, Download, Maximize2, Play, QrCode, RotateCcw, Square, Users, X } from 'lucide-react';
import { useStore } from '@/store/useStore';
import BangHang from '@/components/exam/BangHang';
import { goi, linkThi, tenDe } from '@/lib/exam';
import { HINH, kenhChieu, MAU, usePhong, xuatXepHang } from '@/lib/examLive';

const NUT = 'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const CHINH = `${NUT} bg-white text-zinc-950 hover:bg-zinc-200`;
const PHU = `${NUT} border border-violet-400 text-white hover:bg-violet-800`;
const BIEU = 'rounded-xl p-2.5 text-violet-200 hover:bg-violet-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

const toanManHinh = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {});
// Chữ dài thì nhỏ lại để luôn nằm gọn trong màn chiếu.
const coCau = (s) => (s.length > 220 ? 'text-3xl' : s.length > 120 ? 'text-4xl' : 'text-5xl');
const coChon = (o) => (Math.max(...o.map((x) => x.length)) > 90 ? 'text-lg' : Math.max(...o.map((x) => x.length)) > 45 ? 'text-xl' : 'text-2xl');

// Nội dung cửa sổ trình chiếu. Bố cục vẽ theo khung 80 x 45 rem, trang chiếu chỉnh cỡ chữ gốc
// theo cửa sổ nên mọi thứ phóng to thu nhỏ cùng nhau như slide; vì vậy không dùng md:, xl:.
export default function ThiTrucTiep({ code, ql, qrBanDau, onDong }) {
  const hoi = useStore((s) => s.openGlobalConfirm);
  const lay = useMemo(() => () => ql('exam_live_admin', { p_code: code }), [ql, code]);
  const { phong: p, loi: loiMang, nhan, chuanBi, giay, tyLe } = usePhong(lay);
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const [qr, setQr] = useState('');
  const [ten, setTen] = useState('');
  const [hienQr, setHienQr] = useState(!!qrBanDau); // mã QR phủ lên khi đang thi, cho đội vào sau
  const link = linkThi(code);

  const lam = async (act) => {
    if (ban) return;
    setBan(true); setLoi('');
    try { await nhan(ql('exam_live_act', { p_code: code, p_act: act, p_from: p?.cur ?? -1 })); } catch (e) { setLoi(e.message); } finally { setBan(false); }
  };
  useEffect(() => { QRCode.toDataURL(link, { width: 900, margin: 2 }).then(setQr); }, [link]);
  useEffect(() => { goi('exam_live_info', { p_code: code }).then((d) => setTen(d?.title || ''), () => {}); }, [code]);

  // Báo cho trang quản lý biết màn chiếu đang mở, nhận lệnh hiện hoặc ẩn mã QR.
  const qrRef = useRef(hienQr); qrRef.current = hienQr;
  const kenh = useRef(null);
  useEffect(() => {
    const c = kenhChieu(code); kenh.current = c;
    const bao = () => c.postMessage({ loai: 'co', qr: qrRef.current });
    c.onmessage = ({ data }) => { if (data.loai === 'hoi') bao(); if (data.loai === 'qr') setHienQr(data.qr); };
    const dong = () => c.postMessage({ loai: 'dong' });
    bao(); window.addEventListener('pagehide', dong);
    return () => { window.removeEventListener('pagehide', dong); c.close(); };
  }, [code]);
  useEffect(() => { kenh.current?.postMessage({ loai: 'co', qr: hienQr }); }, [hienQr]);
  const truoc = useRef(null);
  useEffect(() => { // qua câu mới thì cất mã QR
    if (!p) return;
    if (truoc.current !== null && truoc.current !== p.cur) setHienQr(false);
    truoc.current = p.cur;
  }, [p]);

  const cuoi = p && p.cur + 1 >= p.count, dangThi = ['cau', 'dapan'].includes(p?.phase);
  const quaDuoc = p && !ban && (p.phase === 'dapan' || (p.phase === 'cho' && p.board.length > 0));
  // Bút trình chiếu gửi phím PageDown hoặc mũi tên phải.
  const phim = useRef(null);
  phim.current = (e) => {
    if (useStore.getState().globalDialog?.isOpen || e.repeat) return;
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey) toanManHinh();
    if (['PageDown', 'ArrowRight'].includes(e.key) && quaDuoc) { e.preventDefault(); lam('next'); }
  };
  useEffect(() => { const f = (e) => phim.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  const moiRa = (b) => hoi(`Mời ${b.name} ra khỏi phòng? Điểm của đội này cũng bị xóa.`, () => nhan(ql('exam_live_kick', { p_code: code, p_id: b.id })).catch((e) => setLoi(e.message)), 'Mời ra khỏi phòng');
  const MaQr = <img src={qr || undefined} alt={`Mã QR vào phòng thi ${code}`} className="h-[30rem] w-[30rem] shrink-0 rounded-3xl bg-white p-3" />;
  const Link = <><p className="text-lg text-violet-300">Quét mã hoặc mở link</p><p className="mt-1 break-all text-2xl font-bold">{link.replace(/^https?:\/\//, '')}</p></>;

  let than = null, nut = null;
  if (p === null) {
    than = <div className="m-auto text-center"><h1 className="break-words text-5xl font-black leading-tight">{tenDe(ten) || 'Thi trực tiếp'}</h1><p className="mt-6 text-2xl text-violet-200">Phòng chờ chưa mở</p></div>;
    nut = <button type="button" disabled={ban} onClick={() => lam('open')} className={CHINH}><QrCode className="h-5 w-5" aria-hidden="true" />Mở QR vào phòng chờ</button>;
  } else if (p?.phase === 'cho') {
    than = (
      <div className="m-auto flex w-full items-center gap-14">
        {MaQr}
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-3 break-words text-4xl font-black leading-tight">{tenDe(p.title)}</h1>
          <p className="mb-5 mt-3 text-xl text-violet-200">{p.count} câu, mỗi câu {p.seconds} giây. Trả lời đúng càng nhanh, điểm càng cao.</p>
          {Link}
          <p className="mt-6 flex items-center gap-3 text-3xl font-black" aria-live="polite"><Users className="h-8 w-8 text-violet-300" aria-hidden="true" />{p.board.length ? `${p.board.length} đội đã vào` : 'Đang chờ các đội vào'}</p>
          <ul className="mt-4 flex max-h-[11rem] flex-wrap gap-2 overflow-y-auto">
            {p.board.map((b) => <li key={b.id} className="flex max-w-full items-center rounded-lg bg-violet-950 pl-4 text-xl font-bold"><span className="min-w-0 break-words py-1.5">{b.name}</span><button type="button" onClick={() => moiRa(b)} aria-label={`Mời ${b.name} ra khỏi phòng`} className="rounded-xl p-2.5 text-violet-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X className="h-4 w-4" /></button></li>)}
          </ul>
        </div>
      </div>
    );
    nut = <button type="button" disabled={!quaDuoc} onClick={() => lam('next')} className={CHINH}><Play className="h-5 w-5" aria-hidden="true" />Bắt đầu</button>;
  } else if (p?.phase === 'xong') {
    than = (
      <div className="mx-auto w-full max-w-[76rem]">
        <h1 className="text-center text-5xl font-black">Kết quả</h1>
        <p className="mb-6 mt-2 truncate text-center text-xl text-violet-200">{tenDe(p.title)}</p>
        {p.board.length ? <BangHang ds={p.board} tong={p.count} soDong={7} /> : <p className="text-center text-xl text-violet-200">Không có đội nào tham gia.</p>}
      </div>
    );
    nut = (
      <>
        <button type="button" onClick={() => hoi('Thi lại từ đầu? Tất cả đội và điểm đang hiện sẽ bị xóa, ai muốn làm phải quét mã và đặt tên lại.', () => lam('reset'), 'Thi lại từ đầu')} className={PHU}><RotateCcw className="h-5 w-5" aria-hidden="true" />Thi lại từ đầu</button>
        <button type="button" disabled={!p.board.length} onClick={() => xuatXepHang(p)} className={CHINH}><Download className="h-5 w-5" aria-hidden="true" />Xuất Excel</button>
      </>
    );
  } else if (p && chuanBi > 0) {
    than = <div className="m-auto text-center"><p className="text-4xl font-bold text-violet-200">Câu {p.cur + 1}/{p.count}</p><p className="mt-4 text-[14rem] font-black leading-none tabular-nums">{chuanBi}</p></div>;
  } else if (p) {
    const lo = p.phase === 'dapan', q = p.question, dem = q.o.map((_, k) => p.picks.filter((x) => x === k).length);
    than = lo ? ( // hết giờ: xếp hạng các đội
      <div className="mx-auto w-full max-w-[76rem]">
        <p className="line-clamp-2 break-words text-xl font-semibold text-violet-200">{q.q}</p>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {q.o.map((o, k) => {
            const Hinh = HINH[k % HINH.length];
            return <li key={k} className={`flex items-center gap-3 rounded-lg px-4 py-2 text-lg font-bold ${MAU[k % MAU.length]} ${k === q.a ? 'ring-4 ring-white' : 'opacity-40'}`}><Hinh className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" /><span className="line-clamp-2 min-w-0 flex-1 break-words">{o}</span>{k === q.a && <Check className="h-6 w-6 shrink-0" aria-label="Đáp án đúng" />}<span className="shrink-0 tabular-nums">{dem[k]} đội</span></li>;
          })}
        </ul>
        <h1 className="mb-3 mt-5 text-4xl font-black">Xếp hạng các đội</h1>
        <BangHang ds={p.board} soDong={6} />
      </div>
    ) : (
      <div className="flex w-full flex-1 flex-col gap-5">
        <h1 className={`flex flex-1 items-center justify-center break-words rounded-lg bg-white px-10 py-6 text-center font-bold leading-snug text-zinc-950 ${coCau(q.q)}`}>{q.q}</h1>
        <ul className={`grid auto-rows-fr grid-cols-2 gap-3 ${coChon(q.o)}`}>
          {q.o.map((o, k) => {
            const Hinh = HINH[k % HINH.length];
            return <li key={k} className={`flex min-h-[5.5rem] items-center gap-5 rounded-lg px-6 py-3 font-bold ${MAU[k % MAU.length]}`}><Hinh className="h-9 w-9 shrink-0 fill-current" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{o}</span></li>;
          })}
        </ul>
      </div>
    );
    nut = lo
      ? <button type="button" disabled={!quaDuoc} onClick={() => lam('next')} className={CHINH}>{cuoi ? 'Xem kết quả' : 'Câu tiếp theo'}<ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
      : <button type="button" disabled={ban} onClick={() => lam('stop')} className={PHU}><Square className="h-4 w-4" aria-hidden="true" />Chốt câu này</button>;
  }

  const thongBao = loi || loiMang, dangHoi = p?.phase === 'cau' && !chuanBi;
  return (
    <div role="dialog" aria-modal="true" aria-label="Thi trực tiếp" className="fixed inset-0 z-[100] flex flex-col bg-violet-900 text-white">
      <header className="flex h-20 shrink-0 items-center gap-4 px-8">
        <p className="min-w-0 flex-1 truncate text-2xl font-black">{dangThi ? `Câu ${p.cur + 1}/${p.count}` : 'Thi trực tiếp'}</p>
        {dangThi && !chuanBi && <p className="text-2xl font-black tabular-nums" aria-live="polite">{p.picks.length}/{p.board.length} đội đã trả lời</p>}
        {dangHoi && <p role="timer" aria-label="Số giây còn lại" className={`flex h-16 w-16 items-center justify-center rounded-full text-4xl font-black tabular-nums ${giay <= 5 ? 'bg-red-600' : 'bg-violet-700'}`}>{giay}</p>}
        <button type="button" onClick={toanManHinh} aria-label="Toàn màn hình" title="Toàn màn hình (phím F)" className={BIEU}><Maximize2 className="h-6 w-6" /></button>
        <button type="button" onClick={onDong} aria-label="Đóng màn chiếu" title="Đóng màn chiếu, phòng thi vẫn giữ nguyên" className={BIEU}><X className="h-6 w-6" /></button>
      </header>
      <div className="h-1.5 shrink-0 bg-violet-950" aria-hidden="true">{dangHoi && <div className={`h-full ${giay <= 5 ? 'bg-red-500' : 'bg-white'}`} style={{ width: `${tyLe * 100}%` }} />}</div>
      {thongBao && (
        <div role="alert" className="bg-amber-300 px-5 py-3 text-center font-semibold text-zinc-950">
          {thongBao === 'CHUA_CAI' ? <>Database chưa có phòng thi trực tiếp. Mở Supabase, vào SQL Editor, dán toàn bộ file <b>supabase/exam_live.sql</b> rồi bấm Run, sau đó mở lại.</> : /fetch|network/i.test(thongBao) ? 'Mất kết nối mạng, đang tự thử lại.' : /không có quyền/.test(thongBao) ? 'Tài khoản không có quyền quản lý đề thi. Đăng xuất rồi đăng nhập lại.' : thongBao}
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 py-5">{than || (!thongBao && <p className="m-auto text-xl text-violet-200">Đang mở phòng thi...</p>)}</div>
        {hienQr && dangThi && (
          <div className="absolute inset-0 flex items-center justify-center gap-14 bg-violet-900 px-8">
            {MaQr}
            <div className="min-w-0 max-w-[30rem]"><p className="mb-6 text-4xl font-black leading-tight">Đội vào sau quét mã để tham gia</p>{Link}<button type="button" onClick={() => setHienQr(false)} className={`${PHU} mt-8`}><X className="h-5 w-5" aria-hidden="true" />Ẩn mã QR</button></div>
          </div>
        )}
      </div>
      {nut && (
        <footer className="flex h-20 shrink-0 items-center justify-end gap-3 border-t border-violet-800 px-8">
          {dangThi && !cuoi && <button type="button" onClick={() => hoi('Kết thúc cuộc thi ngay? Các câu còn lại sẽ không hỏi nữa.', () => lam('finish'), 'Kết thúc cuộc thi')} className={`${NUT} mr-auto text-violet-200 hover:bg-violet-800 hover:text-white`}>Kết thúc sớm</button>}
          {nut}
        </footer>
      )}
    </div>
  );
}
