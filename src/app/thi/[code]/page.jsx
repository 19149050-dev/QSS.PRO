'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Users } from 'lucide-react';
import BangHang from '@/components/exam/BangHang';
import { goi, tenDe } from '@/lib/exam';
import { diem, HINH, MAU, usePhong } from '@/lib/examLive';

const NEN = 'min-h-screen bg-violet-900 text-white';
const chu = (m) => (m === 'CHUA_CAI' ? 'Hệ thống thi chưa sẵn sàng, hãy báo người ra đề.' : /fetch|network/i.test(m) ? 'Mất kết nối mạng, đang tự thử lại.' : m);
// Đặt tên xong link có thêm số đội: /thi/MADE-1, /thi/MADE-2... Link gốc /thi/MADE luôn hỏi tên;
// link có số chỉ mở lại đúng đội trên máy đã đặt tên đó, máy khác mở thì vẫn phải đặt tên.
// Đội vừa dùng trên máy được nhớ riêng (localStorage) để lỡ tắt trang còn bấm vào lại được.
const doc = (k, noi) => { try { return window[noi].getItem(k); } catch { return null; } };
const ghi = (k, v, noi) => { try { if (v) window[noi].setItem(k, v); else window[noi].removeItem(k); } catch { /* ẩn danh: vẫn thi được, chỉ không giữ khi tải lại */ } };

function Giua({ children }) {
  return <main className={`${NEN} flex flex-col items-center justify-center p-5 text-center`}><div className="w-full max-w-md" role="status">{children}</div></main>;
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
      {de ? <h1 className="break-words text-3xl font-black leading-tight">{tenDe(de.title)}</h1> : !loi && <p className="text-violet-200">Đang mở phòng thi...</p>}
      {de && <p className="mt-3 text-violet-200">{de.count} câu, mỗi câu {de.seconds} giây</p>}
      {moCua && (
        <form onSubmit={vao} className="mt-8 space-y-3 rounded-2xl bg-white p-4 text-zinc-950">
          <label className="block"><span className="sr-only">Tên đội</span>
            <input value={ten} onChange={(e) => setTen(e.target.value)} maxLength={40} autoComplete="off" placeholder="Tên đội" className="w-full rounded-lg border-2 border-zinc-400 px-4 py-3.5 text-center text-xl font-bold placeholder:text-zinc-500 focus:border-violet-700 focus:outline-none" />
          </label>
          <button type="submit" disabled={ban} className="w-full rounded-lg bg-zinc-900 px-5 py-4 text-xl font-black text-white hover:bg-zinc-700 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700">{ban ? 'Đang vào...' : 'Vào phòng chờ'}</button>
        </form>
      )}
      {moCua && doiCu && <button type="button" onClick={() => onVao(idCu)} className="mt-4 rounded-lg px-4 py-3 font-semibold text-violet-200 underline underline-offset-4 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">Lỡ tắt trang? Vào lại đội {doiCu}</button>}
      {de && !moCua && <p className="mt-8 text-lg font-semibold">{de.phase === 'xong' ? 'Cuộc thi này đã kết thúc.' : 'Phòng thi chưa mở. Cứ giữ trang này, khi mở sẽ tự hiện ô nhập tên đội.'}</p>}
      {loi && <p role="alert" className="mt-5 rounded-lg bg-red-700 px-4 py-3 font-semibold">{loi}</p>}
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

  if (!p) return <Giua><p className="text-violet-200">{loi ? chu(loi) : 'Đang vào phòng chờ...'}</p></Giua>;
  const MatMang = loi ? <p role="alert" className="bg-amber-300 px-4 py-2 text-center text-sm font-bold text-zinc-950">{chu(loi)}</p> : null;
  const top = (p.top || []).map((t, i) => ({ id: i, hang: t.rank, name: t.name, points: t.points, me: t.me }));

  if (p.phase === 'cho') {
    return (
      <main className={`${NEN} flex flex-col`}>
        {MatMang}
        <div className="m-auto w-full max-w-2xl px-5 py-10 text-center">
          <p className="break-words text-5xl font-black">{p.name}</p>
          <p className="mt-4 text-xl font-semibold text-violet-200" role="status">Đội bạn đã vào phòng. Chờ admin bắt đầu.</p>
          <p className="mt-12 flex items-center justify-center gap-2 text-lg font-bold"><Users className="h-5 w-5" aria-hidden="true" />{p.players} đội trong phòng chờ</p>
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {top.map((t) => <li key={t.id} className={`max-w-full break-words rounded-lg px-4 py-2 text-lg font-bold ${t.me ? 'bg-white text-violet-900' : 'bg-violet-950'}`}>{t.name}</li>)}
          </ul>
        </div>
      </main>
    );
  }
  if (p.phase === 'xong') {
    return (
      <main className={`${NEN} px-4 py-10`}>
        <div className="mx-auto max-w-2xl">
          <div className="text-center" role="status">
            <p className="break-words text-2xl font-bold text-violet-200">{p.name}</p>
            <p className="mt-2 text-6xl font-black">Hạng {p.rank}<span className="text-3xl text-violet-300">/{p.players}</span></p>
            <p className="mt-3 text-xl font-bold tabular-nums">{diem(p.points)} điểm, đúng {p.correct}/{p.count} câu</p>
          </div>
          <div className="mt-8"><BangHang ds={top} /></div>
        </div>
      </main>
    );
  }
  if (chuanBi > 0) return <Giua><p className="text-2xl font-bold">Câu {p.cur + 1}/{p.count}</p><p className="mt-4 text-9xl font-black tabular-nums">{chuanBi}</p><p className="mt-4 text-xl font-semibold text-violet-200">Chuẩn bị</p></Giua>;

  if (p.phase === 'dapan') { // hết giờ: xếp hạng các đội
    const dung = p.choice === p.a, Hinh = HINH[p.a % HINH.length];
    return (
      <main className={`${NEN} flex flex-col`}>
        {MatMang}
        <div role="status" className={`px-4 py-6 text-center ${dung ? 'bg-green-700' : 'bg-red-700'}`}>
          <p className="text-3xl font-black">{dung ? `Đúng, +${diem(p.gained)} điểm` : p.choice === null ? 'Hết giờ, đội chưa trả lời' : 'Chưa đúng'}</p>
        </div>
        <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
          <p className="text-sm font-semibold text-violet-200">Đáp án đúng câu {p.cur + 1}</p>
          <p className={`mt-2 flex items-center gap-3 rounded-lg px-4 py-3 text-lg font-bold ${MAU[p.a % MAU.length]}`}><Hinh className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{p.o[p.a]}</span><Check className="h-6 w-6 shrink-0" aria-hidden="true" /></p>
          <h1 className="mb-3 mt-8 text-2xl font-black">Xếp hạng các đội</h1>
          {top.length ? <BangHang ds={top} /> : <p className="text-lg font-bold">Hạng {p.rank}/{p.players}, {diem(p.points)} điểm</p>}
          <p className="mt-6 text-center font-semibold text-violet-200">{p.cur + 1 < p.count ? 'Chờ admin qua câu mới.' : 'Chờ admin công bố kết quả.'}</p>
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
      <div className="h-2 bg-violet-950" aria-hidden="true"><div className={`h-full ${giay <= 5 ? 'bg-red-500' : 'bg-white'}`} style={{ width: `${tyLe * 100}%` }} /></div>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div className="min-w-0"><h1 className="text-xl font-black tabular-nums">Câu {p.cur + 1}/{p.count}</h1><p className="truncate font-semibold text-violet-200">{p.name}, {diem(p.points)} điểm</p></div>
        <p role="timer" aria-label="Số giây còn lại" className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-3xl font-black tabular-nums ${giay <= 5 ? 'bg-red-600' : 'bg-violet-700'}`}>{giay}</p>
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-3 pb-4">
        <p className="min-h-6 text-center font-semibold" role="status">{loiGui ? <span className="text-amber-300">{loiGui}</span> : daChon ? 'Đã ghi nhận. Chờ các đội khác.' : giay <= 0 ? 'Hết giờ.' : 'Xem câu hỏi trên màn chiếu. Chỉ được chọn một lần.'}</p>
        <div className="grid flex-1 auto-rows-fr gap-3 sm:grid-cols-2">
          {p.o.map((o, k) => {
            const Hinh = HINH[k % HINH.length];
            return (
              <button key={`${p.cur}-${k}`} type="button" disabled={khoa} aria-pressed={k === cua} onClick={() => tra(k)}
                className={`flex min-h-[72px] items-center gap-4 rounded-lg px-5 py-3 text-left text-lg font-bold focus-visible:outline focus-visible:outline-4 focus-visible:outline-white md:text-2xl ${MAU[k % MAU.length]} ${khoa && k !== cua ? 'opacity-40' : ''} ${k === cua ? 'ring-4 ring-white' : ''}`}>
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
  if (biXoa) return <Giua><p className="text-3xl font-black">Đội của bạn không còn trong phòng</p><p className="mt-4 text-lg font-semibold text-violet-200">Admin đã reset bài hoặc mời đội ra. Quét lại mã QR trên màn chiếu và đặt tên để vào lại.</p></Giua>;
  if (id === undefined) return <Giua><p className="text-violet-200">Đang mở phòng thi...</p></Giua>;
  return id ? <DangThi key={id} id={id} onMat={mat} /> : <VaoPhong code={code} idCu={doc(KHOA, 'localStorage')} onVao={vao} />;
}
