'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check } from 'lucide-react';
import KetQua from '@/components/exam/KetQua';
import { phongChu } from '@/components/exam/phongChu';
import { goi, linkThi, tenDe } from '@/lib/exam';
import { diem, HINH, kenhChieu, MAU, usePhong } from '@/lib/examLive';

// Ảnh nền trong public/thi-triet (nguồn ghi ở NGUON.md). Mỗi câu một chân dung lúc đếm ngược và một bức tranh sau câu hỏi.
const anh = (ten) => `/thi-triet/${ten}.webp`;
const TRANH = ['socrates', 'babel', 'athens', 'tho-thep'];
const CHAN_DUNG = [['marx', 'Karl Marx'], ['hegel', 'G. W. F. Hegel'], ['engels', 'Friedrich Engels'], ['lenin', 'V. I. Lenin']];
const Nen = ({ ten, phu }) => <div className="absolute inset-0 -z-10" aria-hidden="true"><img src={anh(ten)} alt="" className="h-full w-full object-cover object-[50%_35%]" /><div className={`absolute inset-0 ${phu}`} /></div>;
const PHU_NGANG = 'bg-[linear-gradient(90deg,rgba(216,241,253,.97)_0%,rgba(216,241,253,.86)_42%,rgba(216,241,253,.1)_100%)]';
// Màu chữ và hình trên nền sáng, cùng thứ tự với MAU.
const CHU = ['text-green-700', 'text-[#0277BD]', 'text-[#0B8583]', 'text-[#5C8F00]', 'text-emerald-900', 'text-blue-700', 'text-amber-800', 'text-slate-600'];

const toanManHinh = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {});
// Chữ dài thì nhỏ lại để luôn nằm gọn trong màn chiếu.
const coCau = (s) => (s.length > 300 ? 'text-[1.6rem]' : s.length > 200 ? 'text-[2rem]' : s.length > 100 ? 'text-[2.6rem]' : 'text-[3.4rem]');
const coChon = (o) => { const n = Math.max(...o.map((x) => x.length)); return n > 110 ? 'text-lg' : n > 60 ? 'text-[1.4rem]' : 'text-[1.8rem]'; };

// Nội dung cửa sổ trình chiếu. Bố cục vẽ theo khung 80 x 45 rem, trang chiếu chỉnh cỡ chữ gốc
// theo cửa sổ nên mọi thứ phóng to thu nhỏ cùng nhau như slide; vì vậy không dùng md:, xl:.
// Màn này cho khán giả xem nên không có nút nào; admin điều khiển ở trang quản lý (DieuKhien.jsx).
// Nhấp đúp hoặc phím F để toàn màn hình, bút trình chiếu vẫn qua câu được.
export default function ThiTrucTiep({ code, ql, qrBanDau }) {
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
  useEffect(() => { [...TRANH, ...CHAN_DUNG.map((c) => c[0])].forEach((t) => { new Image().src = anh(t); }); }, []);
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

  const dangThi = ['cau', 'dapan'].includes(p?.phase);
  const quaDuoc = p && !ban && (p.phase === 'dapan' || (p.phase === 'cho' && p.board.length > 0));
  // Bút trình chiếu gửi phím PageDown hoặc mũi tên phải.
  const phim = useRef(null);
  phim.current = (e) => {
    if (e.repeat) return;
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey) toanManHinh();
    if (['PageDown', 'ArrowRight'].includes(e.key) && quaDuoc) { e.preventDefault(); lam('next'); }
  };
  useEffect(() => { const f = (e) => phim.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  // Mỗi đội giữ một hình và một màu theo thứ tự vào phòng, để nhìn lướt là nhận ra đội mình.
  const dau = useMemo(() => {
    const m = {};
    [...(p?.board || [])].sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)) || String(a.id).localeCompare(String(b.id))).forEach((b, i) => { m[b.id] = { hinh: i % HINH.length, mau: (i + 3 * Math.floor(i / HINH.length)) % MAU.length }; });
    return m;
  }, [p?.board]);
  const Dau = ({ id, className }) => { const H = HINH[dau[id].hinh]; return <H className={`shrink-0 fill-current ${CHU[dau[id].mau]} ${className}`} aria-hidden="true" />; };

  const dongDoi = (b, gon) => (
    <li key={b.id} className={`flex items-center overflow-hidden rounded-lg bg-white px-3 font-semibold text-[#0F4229] ${gon ? 'gap-2 py-1.5 text-lg' : 'gap-3 py-2 text-xl'}`}>
      <span className="w-8 shrink-0 text-right font-extrabold tabular-nums">{b.hang}</span><Dau id={b.id} className="h-6 w-6" /><span className="min-w-0 flex-1 truncate">{b.name}</span><span className="shrink-0 font-extrabold tabular-nums">{diem(b.points)}</span>
    </li>
  );
  const khoiQr = <img src={qr || undefined} alt={`Mã QR vào phòng thi ${code}`} className="mr-16 h-[27rem] w-[27rem] shrink-0 rounded-2xl bg-white p-2" />;
  const duongDan = <p className="mt-2 break-all text-[2rem] font-bold leading-tight">{link.replace(/^https?:\/\//, '')}</p>;

  const lo = p?.phase === 'dapan', q = p?.question;
  let than = null;
  if (p === null) {
    than = (
      <div className="flex min-h-0 flex-1 items-center overflow-hidden pl-16">
        <div className="min-w-0 flex-1 pr-8"><h1 className="line-clamp-4 break-words text-[4rem] font-extrabold leading-[1.1]">{tenDe(ten) || 'Thi trực tiếp'}</h1><p className="mt-6 text-2xl">Phòng chờ chưa mở.</p></div>
        <div className="w-[24rem] shrink-0" />
      </div>
    );
  } else if (p?.phase === 'cho') {
    const dong = p.board.length > 12;
    than = (
      <>
        <div className="flex min-h-0 flex-1 items-center overflow-hidden pl-16">
          <div className="min-w-0 flex-1 pr-6">
            <h1 className="line-clamp-3 text-balance break-words text-[3.75rem] font-extrabold leading-[1.1]">{tenDe(p.title)}</h1>
            <p className="mt-5 text-balance text-2xl">{p.count} câu, mỗi câu {p.seconds} giây. Đúng càng nhanh, điểm càng cao.</p>
            <p className="mt-10 text-2xl">Quét mã rồi đặt tên đội, hoặc mở</p>{duongDan}
          </div>
          {khoiQr}
        </div>
        <div className="flex h-[13rem] shrink-0 items-center gap-10 bg-[#23863A] px-16 text-white">
          <p className="shrink-0 text-center" aria-live="polite"><span className="block text-[5.5rem] font-extrabold leading-none tabular-nums">{p.board.length}</span><span className="mt-1 block text-xl">đội đã vào</span></p>
          {p.board.length ? (
            <ul className={`flex max-h-[11.5rem] min-w-0 flex-1 flex-wrap content-start self-center overflow-y-auto ${dong ? 'gap-1.5' : 'gap-2'}`}>
              {p.board.map((b) => <li key={b.id} className={`flex max-w-full items-center rounded-lg bg-white font-semibold text-[#0F4229] motion-safe:animate-[chieu-hien_.35s_ease-out] ${dong ? 'gap-2 px-3 text-lg' : 'gap-2.5 px-4 text-2xl'}`}><Dau id={b.id} className="h-5 w-5" /><span className={`min-w-0 max-w-[18rem] truncate ${dong ? 'py-0.5' : 'py-2.5'}`}>{b.name}</span></li>)}
            </ul>
          ) : <p className="min-w-0 flex-1 text-2xl">Tên các đội sẽ hiện ở đây khi vào phòng.</p>}
        </div>
      </>
    );
  } else if (p?.phase === 'xong') {
    than = <KetQua ds={p.board} tong={p.count} ten={tenDe(p.title)} Dau={Dau} />;
  } else if (p && chuanBi > 0) {
    than = (
      <div className="relative flex min-h-0 flex-1 items-center overflow-hidden bg-[#F8F0DD] pl-20">
        <img key={p.cur} src={anh(CHAN_DUNG[p.cur % 4][0])} alt="" className="absolute inset-y-0 right-0 h-full w-[44rem] object-cover object-top [mask-image:linear-gradient(90deg,transparent,black_45%)]" />
        <div className="relative">
          <p className="text-[4rem] font-extrabold leading-none">Câu {p.cur + 1}</p>
          <p key={chuanBi} className="mt-4 text-[20rem] font-extrabold leading-[.95] tabular-nums motion-safe:animate-[chieu-hien_.3s_ease-out]">{chuanBi}</p>
        </div>
        <p className="absolute bottom-8 right-12 border-b-2 border-[#E3C27A] pb-2 text-[1.75rem] font-semibold text-[#FCF4E0] [text-shadow:0_0_.75rem_#33241A,0_0_.3rem_#33241A]">{CHAN_DUNG[p.cur % 4][1]}</p>
      </div>
    );
  } else if (p) {
    const dem = q.o.map((_, k) => p.picks.filter((x) => x === k).length);
    if (lo) { // hết giờ: đáp án bên trái, xếp hạng bên phải
      const Dung = HINH[q.a % HINH.length], cot = Math.min(3, Math.ceil(p.board.length / 8)) || 1, max = Math.max(1, ...p.board.map((b) => b.points)), nhieuNhat = Math.max(1, ...dem);
      than = (
        <div className="flex min-h-0 flex-1 gap-12 px-12 pb-10 pt-2">
          <section className={`flex shrink-0 flex-col ${cot > 2 ? 'w-[20rem]' : 'w-[28rem]'}`}>
            <p className="line-clamp-4 break-words text-xl leading-snug">{q.q}</p>
            <div className={`mt-4 rounded-xl p-5 text-white ${MAU[q.a % MAU.length]}`}><p className="flex items-center gap-2 text-lg"><Check className="h-6 w-6" aria-hidden="true" />Đáp án đúng</p><p className={`mt-2 flex items-start gap-3 font-bold leading-snug ${q.o[q.a].length > 60 ? 'text-xl' : 'text-2xl'}`}><Dung className="mt-1 h-7 w-7 shrink-0 fill-current" aria-hidden="true" /><span className="line-clamp-6 min-w-0 break-words">{q.o[q.a]}</span></p></div>
            <ul className="mt-6 space-y-3">
              {q.o.map((o, k) => { const H = HINH[k % HINH.length]; return <li key={k} className="flex items-center gap-3"><H className={`h-6 w-6 shrink-0 fill-current ${CHU[k % CHU.length]}`} aria-label={o} /><span className="h-7 flex-1"><span className={`block h-full min-w-[.3rem] rounded-r-md ${MAU[k % MAU.length]}`} style={{ width: `${(dem[k] / nhieuNhat) * 100}%` }} /></span><span className="w-[4.5rem] shrink-0 text-right text-lg font-semibold tabular-nums">{dem[k]} đội</span></li>; })}
            </ul>
          </section>
          <section className="flex min-w-0 flex-1 flex-col">
            <h1 className="mb-4 text-[2.75rem] font-extrabold leading-none">Xếp hạng</h1>
            {cot > 1 ? <ol className="grid min-h-0 grid-flow-col gap-2 overflow-y-auto" style={{ gridTemplateRows: `repeat(${Math.ceil(p.board.length / cot)}, auto)`, gridTemplateColumns: `repeat(${cot}, minmax(0, 1fr))` }}>{p.board.map((b) => dongDoi(b, cot > 2))}</ol> : (
              <ol className="min-h-0 space-y-2 overflow-y-auto">
                {p.board.map((b) => (
                  <li key={b.id} className="relative flex h-[3.4rem] items-center gap-4 overflow-hidden rounded-lg bg-white px-5 text-2xl font-bold">
                    <span className={`absolute inset-y-0 left-0 opacity-20 transition-[width] duration-700 motion-reduce:transition-none ${MAU[dau[b.id].mau]}`} style={{ width: `calc((100% - 6.5rem) * ${b.points / max})` }} aria-hidden="true" />
                    <span className="relative w-8 shrink-0 text-center font-extrabold tabular-nums">{b.hang}</span><Dau id={b.id} className="relative h-7 w-7" /><span className="relative min-w-0 flex-1 truncate">{b.name}</span><span className="relative font-extrabold tabular-nums">{diem(b.points)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      );
    } else {
      than = (
        <div className="flex min-h-0 flex-1 flex-col px-12 pb-10">
          <div className="flex min-h-0 flex-1 items-center gap-10">
            <div role="timer" aria-label="Số giây còn lại" className={`relative h-[10rem] w-[10rem] shrink-0 ${giay <= 5 ? 'text-red-600' : 'text-green-600'}`}>
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="white" stroke="#CDE9D3" strokeWidth="10" /><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="10" pathLength="100" strokeDasharray={`${tyLe * 100} 100`} /></svg>
              <span className={`absolute inset-0 flex items-center justify-center text-[4.25rem] font-extrabold tabular-nums ${giay <= 5 ? '' : 'text-[#0F4229]'}`}>{giay}</span>
            </div>
            <h1 className={`min-w-0 flex-1 text-balance break-words text-center font-bold leading-[1.25] ${coCau(q.q)}`}>{q.q}</h1>
            <p className="w-[10rem] shrink-0 text-center" aria-live="polite"><span className="block text-[3.5rem] font-extrabold leading-none tabular-nums">{p.picks.length}<span className="text-[2rem] font-semibold opacity-80">/{p.board.length}</span></span><span className="mt-2 block text-xl">đội đã trả lời</span></p>
          </div>
          <ul className={`grid shrink-0 auto-rows-fr grid-cols-2 gap-3 ${coChon(q.o)}`}>
            {q.o.map((o, k) => { const H = HINH[k % HINH.length]; return <li key={k} className={`flex min-h-[8.5rem] items-stretch overflow-hidden rounded-xl font-bold leading-snug text-white ${q.o.length > 4 ? '!min-h-[5.75rem]' : ''} ${MAU[k % MAU.length]}`}><span className="flex w-[6.5rem] shrink-0 items-center justify-center bg-black/20"><H className="h-12 w-12 fill-current" aria-hidden="true" /></span><span className="min-w-0 flex-1 self-center break-words px-6 py-3">{o}</span></li>; })}
          </ul>
        </div>
      );
    }
  }

  const thongBao = loi || loiMang, demNguoc = p && chuanBi > 0;
  return (
    <div role="dialog" aria-modal="true" aria-label="Thi trực tiếp" className={`${phongChu.className} fixed inset-0 z-[100] flex flex-col bg-[#D8F1FD] text-[#0F4229]`} onDoubleClick={toanManHinh}>
      <style>{'@keyframes chieu-hien{from{transform:scale(.6);opacity:0}}'}</style>
      {!dangThi && p?.phase !== 'xong' && <Nen ten="athens" phu={PHU_NGANG} />}
      {p?.phase === 'xong' && <Nen ten="athens" phu="bg-[radial-gradient(45rem_40rem_at_50%_45%,rgba(255,247,222,.72),rgba(216,241,253,.93))]" />}
      {p?.phase === 'cau' && !demNguoc && <Nen ten={TRANH[p.cur % 4]} phu="bg-[#EDF9F0]/85" />}
      {dangThi && !demNguoc && (
        <header className="flex h-[5rem] shrink-0 items-center gap-6 px-12">
          <p className="shrink-0 text-2xl font-extrabold tabular-nums">Câu {p.cur + 1}/{p.count}</p>
          <div className="flex h-2 flex-1 gap-1" aria-hidden="true">{Array.from({ length: p.count }, (_, i) => <span key={i} className={`flex-1 rounded-full ${i <= p.cur ? 'bg-current' : 'bg-current opacity-25'}`} />)}</div>
        </header>
      )}
      {thongBao && (
        <div role="alert" className="relative z-20 bg-[#0F4229] px-5 py-3 text-center text-lg font-semibold text-white">
          {thongBao === 'CHUA_CAI' ? <>Database chưa có phòng thi trực tiếp. Mở Supabase, vào SQL Editor, dán toàn bộ file <b>supabase/exam_live.sql</b> rồi bấm Run, sau đó mở lại.</> : /fetch|network/i.test(thongBao) ? 'Mất kết nối mạng, đang tự thử lại.' : /không có quyền/.test(thongBao) ? 'Tài khoản không có quyền quản lý đề thi. Đăng xuất rồi đăng nhập lại.' : thongBao}
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col" data-than>{than || (!thongBao && <p className="m-auto text-2xl">Đang mở phòng thi...</p>)}</div>
      {hienQr && dangThi && (
        <div className="absolute inset-0 z-[5] flex items-center overflow-hidden bg-[#D8F1FD] pl-16">
          <Nen ten="athens" phu={PHU_NGANG} />
          <div className="min-w-0 flex-1 pr-6"><p className="mb-8 text-[3.5rem] font-extrabold leading-[1.1]">Đội vào sau quét mã để tham gia</p><p className="text-2xl">Hoặc mở</p>{duongDan}</div>
          {khoiQr}
        </div>
      )}
    </div>
  );
}
