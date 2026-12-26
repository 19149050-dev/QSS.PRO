'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowRight, Check, Download, Maximize2, Play, RotateCcw, Square, Users, X } from 'lucide-react';
import { useStore } from '@/store/useStore';
import BangHang from '@/components/exam/BangHang';
import { linkThi, tenDe } from '@/lib/exam';
import { HINH, MAU, usePhong, xuatXepHang } from '@/lib/examLive';

const NUT = 'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const CHINH = `${NUT} bg-white text-zinc-950 hover:bg-zinc-200`;
const PHU = `${NUT} border border-violet-400 text-white hover:bg-violet-800`;

const toanManHinh = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {});

// Nội dung cửa sổ trình chiếu: phòng chờ có mã QR, câu hỏi, xếp hạng và kết quả.
export default function ThiTrucTiep({ code, ql, onDong }) {
  const hoi = useStore((s) => s.openGlobalConfirm);
  const [sanSang, setSanSang] = useState(false);
  const lay = useMemo(() => (sanSang ? () => ql('exam_live_admin', { p_code: code }) : null), [sanSang, ql, code]);
  const { phong: p, loi: loiMang, nhan, chuanBi, giay, tyLe } = usePhong(lay);
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const [qr, setQr] = useState('');
  const link = linkThi(code);

  const lam = async (act) => {
    if (ban) return;
    setBan(true); setLoi('');
    try { await nhan(ql('exam_live_act', { p_code: code, p_act: act, p_from: p?.cur ?? -1 })); setSanSang(true); } catch (e) { setLoi(e.message); } finally { setBan(false); }
  };
  const daMo = useRef(false);
  useEffect(() => { if (!daMo.current) { daMo.current = true; lam('open'); } });
  useEffect(() => { QRCode.toDataURL(link, { width: 900, margin: 2 }).then(setQr); }, [link]);

  const cuoi = p && p.cur + 1 >= p.count;
  const quaDuoc = p && !ban && (p.phase === 'dapan' || (p.phase === 'cho' && p.board.length > 0));
  // Bút trình chiếu gửi phím PageDown hoặc mũi tên phải.
  const phim = useRef(null);
  phim.current = (e) => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.repeat) toanManHinh(); if (['PageDown', 'ArrowRight'].includes(e.key) && !e.repeat && quaDuoc && !useStore.getState().globalDialog?.isOpen) { e.preventDefault(); lam('next'); } };
  useEffect(() => { const f = (e) => phim.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  const moiRa = (b) => hoi(`Mời ${b.name} ra khỏi phòng? Điểm của đội này cũng bị xóa.`, () => nhan(ql('exam_live_kick', { p_code: code, p_id: b.id })).catch((e) => setLoi(e.message)), 'Mời ra khỏi phòng');

  let than = null, nut = null;
  if (p === null) than = <p className="m-auto text-xl">Phòng thi không còn. Đóng cửa sổ này rồi bấm Xuất mã QR lại.</p>;
  else if (p?.phase === 'cho') {
    than = (
      <div className="m-auto grid w-full max-w-7xl items-center gap-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16">
        <img src={qr || undefined} alt={`Mã QR vào phòng thi ${code}`} className="mx-auto w-[min(80vw,60vh)] rounded-3xl bg-white p-3 lg:w-[min(40vw,66vh)]" />
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-black xl:text-5xl xl:leading-tight">{tenDe(p.title)}</h1>
          <p className="mt-4 text-xl text-violet-200">{p.count} câu, mỗi câu {p.seconds} giây. Trả lời đúng càng nhanh, điểm càng cao.</p>
          <p className="mt-6 text-violet-300">Quét mã hoặc mở link</p>
          <p className="mt-1 break-all text-lg font-bold xl:text-2xl">{link.replace(/^https?:\/\//, '')}</p>
          <p className="mt-8 flex items-center gap-3 text-2xl font-black" aria-live="polite"><Users className="h-7 w-7 text-violet-300" aria-hidden="true" />{p.board.length ? `${p.board.length} đội đã vào` : 'Đang chờ các đội vào'}</p>
          <ul className="mt-4 flex max-h-[30vh] flex-wrap gap-2 overflow-y-auto">
            {p.board.map((b) => <li key={b.id} className="flex max-w-full items-center rounded-lg bg-violet-950 pl-4 text-xl font-bold"><span className="min-w-0 break-words py-1.5">{b.name}</span><button type="button" onClick={() => moiRa(b)} aria-label={`Mời ${b.name} ra khỏi phòng`} className="rounded-xl p-2.5 text-violet-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X className="h-4 w-4" /></button></li>)}
          </ul>
        </div>
      </div>
    );
    nut = <button type="button" disabled={!quaDuoc} onClick={() => lam('next')} className={CHINH}><Play className="h-5 w-5" aria-hidden="true" />Bắt đầu</button>;
  } else if (p?.phase === 'xong') {
    than = (
      <div className="mx-auto w-full max-w-4xl py-4">
        <h1 className="text-center text-4xl font-black xl:text-6xl">Kết quả</h1>
        <p className="mt-3 break-words text-center text-xl text-violet-200">{tenDe(p.title)}</p>
        <div className="mt-8">{p.board.length ? <BangHang ds={p.board} tong={p.count} /> : <p className="text-center text-violet-200">Không có ai tham gia.</p>}</div>
      </div>
    );
    nut = (
      <>
        <button type="button" onClick={() => hoi('Thi lại từ đầu? Kết quả đang hiện sẽ bị xóa, hãy xuất Excel trước nếu cần giữ.', () => lam('reset'), 'Thi lại từ đầu')} className={PHU}><RotateCcw className="h-5 w-5" aria-hidden="true" />Thi lại từ đầu</button>
        <button type="button" disabled={!p.board.length} onClick={() => xuatXepHang(p)} className={CHINH}><Download className="h-5 w-5" aria-hidden="true" />Xuất Excel</button>
      </>
    );
  } else if (p && chuanBi > 0) {
    than = <div className="m-auto text-center"><p className="text-3xl font-bold text-violet-200">Câu {p.cur + 1}/{p.count}</p><p className="mt-4 text-[12rem] font-black leading-none tabular-nums">{chuanBi}</p></div>;
  } else if (p) {
    const lo = p.phase === 'dapan', q = p.question, dem = q.o.map((_, k) => p.picks.filter((x) => x === k).length);
    than = lo ? ( // hết giờ: xếp hạng các đội
      <div className="mx-auto w-full max-w-5xl">
        <p className="break-words text-lg font-semibold text-violet-200 xl:text-xl">{q.q}</p>
        <ul className="mt-3 grid gap-2 md:grid-cols-2">
          {q.o.map((o, k) => {
            const Hinh = HINH[k % HINH.length];
            return <li key={k} className={`flex items-center gap-3 rounded-lg px-4 py-2.5 text-base font-bold xl:text-lg ${MAU[k % MAU.length]} ${k === q.a ? 'ring-4 ring-white' : 'opacity-40'}`}><Hinh className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{o}</span>{k === q.a && <Check className="h-6 w-6 shrink-0" aria-label="Đáp án đúng" />}<span className="shrink-0 tabular-nums">{dem[k]} đội</span></li>;
          })}
        </ul>
        <h1 className="mb-4 mt-8 text-4xl font-black xl:text-5xl">Xếp hạng các đội</h1>
        <BangHang ds={p.board} />
      </div>
    ) : (
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
        <h1 className="m-auto w-full break-words rounded-lg bg-white px-6 py-8 text-center text-2xl font-bold leading-snug text-zinc-950 md:text-3xl md:leading-snug xl:text-5xl xl:leading-snug">{q.q}</h1>
        <ul className="grid auto-rows-fr gap-3 md:grid-cols-2">
          {q.o.map((o, k) => {
            const Hinh = HINH[k % HINH.length];
            return <li key={k} className={`flex min-h-[96px] items-center gap-5 rounded-lg px-6 py-4 text-xl font-bold xl:text-3xl ${MAU[k % MAU.length]}`}><Hinh className="h-9 w-9 shrink-0 fill-current" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{o}</span></li>;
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
    <div role="dialog" aria-modal="true" aria-label="Thi trực tiếp" className="fixed inset-0 z-[100] !mt-0 flex flex-col bg-violet-900 text-white">
      <header className="flex items-center gap-4 px-5 py-4 md:px-8">
        <p className="min-w-0 flex-1 truncate text-lg font-bold">{p && p.cur >= 0 && p.phase !== 'xong' ? `Câu ${p.cur + 1}/${p.count}` : 'Thi trực tiếp'}</p>
        {dangHoi && <p className="text-lg font-bold tabular-nums" aria-live="polite">{p.picks.length}/{p.board.length} đội đã trả lời</p>}
        {dangHoi && <p role="timer" aria-label="Số giây còn lại" className={`flex h-20 w-20 items-center justify-center rounded-full text-4xl font-black tabular-nums ${giay <= 5 ? 'bg-red-600' : 'bg-violet-700'}`}>{giay}</p>}
        <button type="button" onClick={toanManHinh} aria-label="Toàn màn hình" title="Toàn màn hình (phím F)" className="rounded-xl p-2.5 text-violet-200 hover:bg-violet-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><Maximize2 className="h-6 w-6" /></button>
        <button type="button" onClick={onDong} aria-label="Đóng màn chiếu" title="Đóng màn chiếu, phòng thi vẫn giữ nguyên" className="rounded-xl p-2.5 text-violet-200 hover:bg-violet-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X className="h-6 w-6" /></button>
      </header>
      <div className="h-1.5 shrink-0 bg-violet-950" aria-hidden="true">{dangHoi && <div className={`h-full ${giay <= 5 ? 'bg-red-500' : 'bg-white'}`} style={{ width: `${tyLe * 100}%` }} />}</div>
      {thongBao && (
        <div role="alert" className="bg-amber-300 px-5 py-3 text-center font-semibold text-zinc-950">
          {thongBao === 'CHUA_CAI' ? <>Database chưa có phòng thi trực tiếp. Mở Supabase, vào SQL Editor, dán toàn bộ file <b>supabase/exam_live.sql</b> rồi bấm Run, sau đó mở lại.</> : /fetch|network/i.test(thongBao) ? 'Mất kết nối mạng, đang tự thử lại.' : /không có quyền/.test(thongBao) ? 'Tài khoản không có quyền quản lý đề thi. Đăng xuất rồi đăng nhập lại.' : thongBao}
        </div>
      )}
      <div className="flex flex-1 flex-col overflow-y-auto px-5 py-6 md:px-8">{than || (!thongBao && <p className="m-auto text-violet-200">Đang mở phòng thi...</p>)}</div>
      {nut && (
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-violet-800 px-5 py-4 md:px-8">
          {['cau', 'dapan'].includes(p.phase) && !cuoi && <button type="button" onClick={() => hoi('Kết thúc cuộc thi ngay? Các câu còn lại sẽ không hỏi nữa.', () => lam('finish'), 'Kết thúc cuộc thi')} className={`${NUT} mr-auto text-violet-200 hover:bg-violet-800 hover:text-white`}>Kết thúc sớm</button>}
          {nut}
        </footer>
      )}
    </div>
  );
}
