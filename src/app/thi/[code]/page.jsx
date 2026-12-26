'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Trophy, Users, X } from 'lucide-react';
import { phongChu } from '@/components/exam/phongChu';
import BangHang from '@/components/exam/BangHang';
import { HUY, PhaoGiay, TiaSang, VongNguyetQue } from '@/components/exam/KetQua';
import { goi, tenDe } from '@/lib/exam';
import { diem, HINH, MAU, usePhong } from '@/lib/examLive';

const NEN = `${phongChu.className} min-h-screen bg-[#D8F1FD] text-[#0F4229]`;
const chu = (m) => (m === 'CHUA_CAI' ? 'Hệ thống thi chưa sẵn sàng, hãy báo người ra đề.' : /fetch|network/i.test(m) ? 'Mất kết nối mạng, đang tự thử lại.' : m);
// Đặt tên xong link có thêm số đội: /thi/MADE-1, /thi/MADE-2... Link gốc /thi/MADE luôn hỏi tên;
// link có số chỉ mở lại đúng đội trên máy đã đặt tên đó, máy khác mở thì vẫn phải đặt tên.
// Đội vừa dùng trên máy được nhớ riêng (localStorage) để lỡ tắt trang còn bấm vào lại được.
const doc = (k, noi) => { try { return window[noi].getItem(k); } catch { return null; } };
const ghi = (k, v, noi) => { try { if (v) window[noi].setItem(k, v); else window[noi].removeItem(k); } catch { /* ẩn danh: vẫn thi được, chỉ không giữ khi tải lại */ } };

// Ảnh nền mờ dần xuống xanh đậm, phần chữ và nút nằm trên vùng tối.
const Anh = () => <div className="pointer-events-none fixed inset-0" aria-hidden="true"><img src="/thi-triet/athens-nho.webp" alt="" className="h-[62%] w-full object-cover object-[50%_60%] sm:h-full" /><div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(216,241,253,.25)_0%,rgba(216,241,253,.88)_38%,#D8F1FD_62%)] sm:bg-none sm:bg-[#D8F1FD]/80" /></div>;

function Giua({ children }) {
  return <main className={`${NEN} flex flex-col items-center justify-center p-5 text-center`}><Anh /><div className="relative w-full max-w-md" role="status">{children}</div></main>;
}

function VaoPhong({ code, idCu, onVao }) {
  const [de, setDe] = useState(null);
  const [ten, setTen] = useState('');
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  useEffect(() => {
    let song = true;
    const hoi = () => goi('exam_live_info', { p_code: code }).then((d) => { if (song) { setDe(d || false); setLoi((l) => (/kết nối/.test(l) ? '' : l)); } }, (e) => song && setLoi(chu(e.message)));
    hoi();
    const t = setInterval(hoi, 3000);
    return () => { song = false; clearInterval(t); };
  }, [code]);
  const [doiCu, setDoiCu] = useState('');
  useEffect(() => { if (idCu) goi('exam_live_state', { p_id: idCu }).then((d) => setDoiCu(d && d.phase !== 'xong' ? d.name : ''), () => {}); }, [idCu]);
  const vao = async (e) => {
    e.preventDefault();
    if (ten.trim().length < 2) { setLoi('Hãy nhập tên đội, ít nhất 2 ký tự.'); return; }
    setBan(true); setLoi('');
    try { await onVao((await goi('exam_live_join', { p_code: code, p_name: ten })).id); } catch (x) { setLoi(chu(x.message)); setBan(false); }
  };
  if (de === false) return <Giua><p className="text-xl font-bold">Không tìm thấy đề thi này. Hãy quét lại mã QR.</p></Giua>;
  const moCua = de && !['dong', 'xong'].includes(de.phase);
  return (
    <Giua>
      {de ? <h1 className="text-balance break-words text-4xl font-extrabold leading-tight">{tenDe(de.title)}</h1> : !loi && <p className="text-[#2B6446]">Đang mở phòng thi...</p>}
      {de && <p className="mt-3 text-lg text-[#2B6446]">{de.count} câu, mỗi câu {de.seconds} giây</p>}
      {moCua && (
        <form onSubmit={vao} className="mt-10 space-y-3 text-left text-[#0F4229]">
          <label className="block"><span className="mb-2 block text-lg font-semibold">Đặt tên đội</span>
            <input value={ten} onChange={(e) => setTen(e.target.value)} maxLength={40} autoComplete="off" placeholder="Ví dụ: Nhóm 11" className="w-full rounded-xl border-2 border-[#23863A] bg-white px-5 py-4 text-2xl font-bold placeholder:font-normal placeholder:text-slate-500 focus:outline focus:outline-4 focus:outline-[#7CC8EE]" />
          </label>
          <button type="submit" disabled={ban} className="w-full rounded-xl bg-[#23863A] px-5 py-4 text-2xl font-extrabold text-white hover:bg-[#1A6B2D] disabled:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#0277BD]">{ban ? 'Đang vào...' : 'Vào phòng chờ'}</button>
        </form>
      )}
      {moCua && doiCu && <button type="button" onClick={() => onVao(idCu)} className="mt-4 rounded-lg px-4 py-3 font-semibold text-[#2B6446] underline underline-offset-4 hover:text-[#0F4229] focus-visible:outline focus-visible:outline-2 focus-visible:outline-current">Lỡ tắt trang? Vào lại đội {doiCu}</button>}
      {de && !moCua && <p className="mt-8 text-lg font-semibold">{de.phase === 'xong' ? 'Cuộc thi này đã kết thúc.' : 'Phòng thi chưa mở. Cứ giữ trang này, khi mở sẽ tự hiện ô nhập tên đội.'}</p>}
      {loi && <p role="alert" className="mt-5 rounded-lg bg-red-700 px-4 py-3 font-semibold text-white">{loi}</p>}
    </Giua>
  );
}

function DangThi({ id, onMat }) {
  const lay = useMemo(() => () => goi('exam_live_state', { p_id: id }), [id]);
  const { phong: p, loi, nhan, chuanBi, giay, tyLe } = usePhong(lay);
  const [chon, setChon] = useState(null); // { cur, k } vừa bấm, chờ máy chủ nhận
  const [loiGui, setLoiGui] = useState('');
  const daVao = useRef(false); // vừa quét lại mã mà máy còn nhớ đội cũ thì cho đặt tên luôn
  useEffect(() => { if (p) daVao.current = true; else if (p === null) onMat(daVao.current); }, [p, onMat]);
  useEffect(() => { setLoiGui(''); window.scrollTo(0, 0); }, [p?.cur, p?.phase]);
  useEffect(() => { // giữ màn hình điện thoại sáng trong lúc thi
    let khoa;
    const giu = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((k) => { khoa = k; }, () => {}); };
    giu(); document.addEventListener('visibilitychange', giu);
    return () => { document.removeEventListener('visibilitychange', giu); khoa?.release().catch(() => {}); };
  }, []);

  if (!p) return <Giua><p className="text-[#2B6446]">{loi ? chu(loi) : 'Đang vào phòng chờ...'}</p></Giua>;
  const MatMang = loi ? <p role="alert" className="bg-amber-300 px-4 py-2 text-center text-sm font-bold text-zinc-950">{chu(loi)}</p> : null;
  const top = (p.top || []).map((t, i) => ({ id: i, hang: t.rank, name: t.name, points: t.points, me: t.me ?? t.name === p.name }));

  if (p.phase === 'cho') {
    return (
      <main className={`${NEN} flex flex-col`}>
        <Anh />
        <div className="relative">{MatMang}</div>
        <div className="relative m-auto w-full max-w-2xl px-5 py-10 text-center">
          <p className="text-lg text-[#2B6446]">Đội của bạn</p>
          <p className="mt-1 text-balance break-words text-6xl font-extrabold leading-tight">{p.name}</p>
          {/* Bốn hình sẽ gặp ở bốn ô đáp án, nhún lần lượt trong lúc chờ. */}
          <div className="mt-10 flex justify-center gap-3" aria-hidden="true">
            {[0, 1, 2, 3].map((k) => { const H = HINH[k]; return <span key={k} className={`flex h-16 w-16 items-center justify-center rounded-xl text-white motion-safe:animate-[cho-nhun_1.6s_ease-in-out_infinite] ${MAU[k]}`} style={{ animationDelay: `${k * 0.2}s` }}><H className="h-8 w-8 fill-current" /></span>; })}
          </div>
          <style>{'@keyframes cho-nhun{0%,50%,100%{transform:none}25%{transform:translateY(-.6rem)}}'}</style>
          <p className="mt-6 text-2xl font-bold" role="status">Chờ admin bắt đầu</p>
          <p className="mt-2 text-lg text-[#2B6446]">Câu hỏi hiện trên màn chiếu, đáp án hiện ở máy này.</p>
          <p className="mt-10 flex items-center justify-center gap-2 text-lg font-semibold"><Users className="h-5 w-5" aria-hidden="true" />{p.players} đội trong phòng chờ</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {top.map((t) => <li key={t.id} className={`max-w-full break-words rounded-lg px-4 py-2 font-semibold ${t.me ? 'bg-[#23863A] text-white' : 'bg-white'}`}>{t.name}</li>)}
          </ul>
        </div>
      </main>
    );
  }
  if (p.phase === 'xong') {
    const h = HUY[p.rank - 1], danh = ['Quán quân', 'Á quân', 'Hạng ba'][p.rank - 1];
    return (
      <main className={`${NEN} relative overflow-hidden`}>
        <Anh />
        {h && <TiaSang className="top-[13rem] h-[70rem] w-[70rem]" />}
        <div className="relative mx-auto max-w-2xl px-4 pb-12 pt-10">
          <div className="text-center" role="status">
            <VongNguyetQue mau={h?.la || '#23863A'} className="h-44 w-44 motion-safe:animate-[kq-hien_.6s_cubic-bezier(.3,1.6,.6,1)_both]">
              {p.rank === 1 ? <Trophy className="h-[42%] w-[42%] fill-[#F6D77E]" strokeWidth={1.6} aria-hidden="true" /> : <span className="text-6xl font-extrabold leading-none">{p.rank}</span>}
            </VongNguyetQue>
            <p className={`mt-3 text-2xl font-bold ${h ? 'text-[#8A5A00]' : 'text-[#2B6446]'}`}>{danh || `Hạng ${p.rank} trên ${p.players} đội`}</p>
            <h1 className="mt-1 text-balance break-words text-5xl font-extrabold leading-tight">{p.name}</h1>
            <p className="mt-2 text-lg text-[#2B6446]">{h ? 'Chúc mừng đội bạn!' : 'Cảm ơn đội bạn đã tham gia.'}</p>
          </div>
          <dl className="mt-7 grid grid-cols-2 gap-2 text-center">
            {[[diem(p.points), 'điểm'], [`${p.correct}/${p.count}`, 'câu đúng']].map(([so, nhan]) => <div key={nhan} className="flex flex-col-reverse rounded-2xl bg-white py-4"><dt className="text-lg text-[#2B6446]">{nhan}</dt><dd className="text-4xl font-extrabold tabular-nums">{so}</dd></div>)}
          </dl>
          {top.length > 0 && <><h2 className="mb-3 mt-9 text-2xl font-extrabold">Bảng xếp hạng</h2><BangHang ds={top} /></>}
        </div>
        {h && <PhaoGiay />}
      </main>
    );
  }
  if (chuanBi > 0) return <Giua><p className="text-2xl font-bold">Câu {p.cur + 1}/{p.count}</p><p className="mt-4 text-9xl font-black tabular-nums">{chuanBi}</p><p className="mt-4 text-xl font-semibold text-[#2B6446]">Chuẩn bị</p></Giua>;

  if (p.phase === 'dapan') { // hết giờ: xếp hạng các đội
    const dung = p.choice === p.a, Hinh = HINH[p.a % HINH.length];
    return (
      <main className={`${NEN} flex flex-col`}>
        {MatMang}
        <div role="status" className={`px-4 pb-8 pt-7 text-center text-white ${dung ? 'bg-[#23863A]' : 'bg-red-700'}`}>
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white motion-safe:animate-[da-hien_.45s_cubic-bezier(.3,1.6,.6,1)_both]" aria-hidden="true">{dung ? <Check className="h-12 w-12 text-[#23863A]" strokeWidth={3.5} /> : <X className="h-12 w-12 text-red-700" strokeWidth={3.5} />}</span>
          <style>{'@keyframes da-hien{from{transform:scale(.3);opacity:0}}'}</style>
          <p className="mt-4 text-4xl font-extrabold">{dung ? `+${diem(p.gained)} điểm` : p.choice === null ? 'Hết giờ' : 'Chưa đúng'}</p>
          <p className="mt-2 text-lg">{dung ? 'Chính xác!' : p.choice === null ? 'Đội bạn chưa kịp trả lời.' : 'Câu sau gỡ lại nhé.'} Đang hạng {p.rank}/{p.players}, {diem(p.points)} điểm.</p>
        </div>
        <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
          <p className="text-sm font-semibold text-[#2B6446]">Đáp án đúng câu {p.cur + 1}</p>
          <p className={`mt-2 flex items-center gap-3 rounded-lg px-4 py-3 text-lg font-bold text-white ${MAU[p.a % MAU.length]}`}><Hinh className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{p.o[p.a]}</span><Check className="h-6 w-6 shrink-0" aria-hidden="true" /></p>
          <h1 className="mb-3 mt-8 text-2xl font-black">Xếp hạng các đội</h1>
          {top.length ? <BangHang ds={top} /> : <p className="text-lg font-bold">Hạng {p.rank}/{p.players}, {diem(p.points)} điểm</p>}
          <p className="mt-6 text-center font-semibold text-[#2B6446]">{p.cur + 1 < p.count ? 'Chờ admin qua câu mới.' : 'Chờ admin công bố kết quả.'}</p>
        </div>
      </main>
    );
  }

  const cua = p.choice ?? (chon?.cur === p.cur ? chon.k : null), daChon = cua !== null, khoa = daChon || giay <= 0;
  const tra = async (k) => {
    if (khoa) return;
    setChon({ cur: p.cur, k }); setLoiGui('');
    try { await nhan(goi('exam_live_answer', { p_id: id, p_cur: p.cur, p_choice: k })); }
    catch { setChon(null); setLoiGui('Chưa gửi được câu trả lời, hãy bấm lại.'); }
  };
  return (
    <main className={`${NEN} flex flex-col`}>
      {MatMang}
      <div className="h-2 bg-[#BFE3C7]" aria-hidden="true"><div className={`h-full ${giay <= 5 ? 'bg-red-600' : 'bg-[#23863A]'}`} style={{ width: `${tyLe * 100}%` }} /></div>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div className="min-w-0"><h1 className="text-xl font-black tabular-nums">Câu {p.cur + 1}/{p.count}</h1><p className="truncate font-semibold text-[#2B6446]">{p.name}, {diem(p.points)} điểm</p></div>
        <p role="timer" aria-label="Số giây còn lại" className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-3xl font-black tabular-nums text-white ${giay <= 5 ? 'bg-red-600' : 'bg-[#23863A]'}`}>{giay}</p>
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-3 pb-4">
        <p className="min-h-6 text-center font-semibold" role="status">{loiGui ? <span className="text-red-700">{loiGui}</span> : daChon ? 'Đã ghi nhận. Chờ các đội khác.' : giay <= 0 ? 'Hết giờ.' : 'Xem câu hỏi trên màn chiếu. Chỉ được chọn một lần.'}</p>
        <div className="grid flex-1 auto-rows-fr gap-3 sm:grid-cols-2">
          {p.o.map((o, k) => {
            const Hinh = HINH[k % HINH.length];
            return (
              <button key={`${p.cur}-${k}`} type="button" disabled={khoa} aria-pressed={k === cua} onClick={() => tra(k)}
                className={`flex min-h-[72px] items-center gap-4 rounded-lg px-5 py-3 text-left text-lg font-bold text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#0F4229] md:text-2xl ${MAU[k % MAU.length]} ${khoa && k !== cua ? 'opacity-40' : ''} ${k === cua ? 'ring-4 ring-[#0F4229] ring-offset-2' : ''}`}>
                <Hinh className="h-7 w-7 shrink-0 fill-current" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words">{o}</span>
                {k === cua && <Check className="h-7 w-7 shrink-0" aria-label="Đội bạn chọn" />}
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}

export default function TrangThiTrucTiep({ params }) {
  const [, code, soLink] = decodeURIComponent(params.code).toUpperCase().match(/^(.*?)(?:-(\d+))?$/), KHOA = `sw-live-${code}`;
  const [id, setId] = useState(undefined);
  const [biXoa, setBiXoa] = useState(false); // admin đã reset bài hoặc mời đội ra: phải quét mã lại
  const so = useRef(soLink);
  const doiLink = useCallback((n) => { so.current = n; window.history.replaceState(null, '', `/thi/${code}${n ? `-${n}` : ''}`); }, [code]);
  useEffect(() => {
    const cu = soLink && (doc(KHOA, 'sessionStorage') || doc(`${KHOA}-${soLink}`, 'localStorage'));
    if (soLink && !cu) doiLink(null);
    setId(cu || null);
  }, [KHOA, soLink, doiLink]);
  const vao = async (v) => {
    // Số đội là thứ tự vào phòng; chưa hỏi được thì vẫn cho vào, dùng số 1.
    const n = doc(`${KHOA}-so-${v}`, 'localStorage') || String((await goi('exam_live_state', { p_id: v }).catch(() => null))?.players || 1);
    ghi(KHOA, v, 'sessionStorage'); ghi(KHOA, v, 'localStorage'); ghi(`${KHOA}-${n}`, v, 'localStorage'); ghi(`${KHOA}-so-${v}`, n, 'localStorage');
    doiLink(n); setId(v);
  };
  const mat = useCallback((dangTrongPhong) => {
    const v = doc(KHOA, 'sessionStorage') || doc(`${KHOA}-${so.current}`, 'localStorage');
    ghi(KHOA, null, 'sessionStorage'); ghi(`${KHOA}-so-${v}`, null, 'localStorage');
    if (doc(`${KHOA}-${so.current}`, 'localStorage') === v) ghi(`${KHOA}-${so.current}`, null, 'localStorage');
    doiLink(null); setBiXoa(dangTrongPhong); setId(null);
  }, [KHOA, doiLink]);
  if (biXoa) return <Giua><p className="text-3xl font-black">Đội của bạn không còn trong phòng</p><p className="mt-4 text-lg font-semibold text-[#2B6446]">Admin đã reset bài hoặc mời đội ra. Quét lại mã QR trên màn chiếu và đặt tên để vào lại.</p></Giua>;
  if (id === undefined) return <Giua><p className="text-[#2B6446]">Đang mở phòng thi...</p></Giua>;
  return id ? <DangThi key={id} id={id} onMat={mat} /> : <VaoPhong code={code} idCu={doc(KHOA, 'localStorage')} onVao={vao} />;
}
