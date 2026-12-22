'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Clock, ListChecks, User } from 'lucide-react';
import { chuMoiCau, giayMoiCau, goi, tenDe, tron } from '@/lib/exam';

const NUT = 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-base font-bold text-white hover:bg-indigo-700 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';
const doc = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const ghi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* chế độ ẩn danh: vẫn làm bài được, chỉ không giữ khi tải lại */ } };
const chu = (e) => (e.message === 'CHUA_CAI' ? 'Hệ thống thi chưa sẵn sàng, hãy báo người ra đề.' : /fetch|network/i.test(e.message) ? 'Mất kết nối mạng, hãy thử lại.' : e.message);

// Mỗi người một thứ tự câu và đáp án; dựa theo mã bài nên tải lại trang vẫn giữ nguyên.
function xao(id, questions) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return tron(questions.map((q, i) => ({ i, q: q.q, o: q.o.map((s, k) => ({ s, k })) })), rnd)
    .map((q) => ({ ...q, o: q.o.some((x) => /(cả|tất cả).*(đúng|sai|trên)|(a|b|c|d)\s*(,|và)\s*(b|c|d)/i.test(x.s)) ? q.o : tron(q.o, rnd) }));
}

export default function TrangThi({ params }) {
  const code = decodeURIComponent(params.code).toUpperCase();
  const KHOA = `sw-thi-${code}`;
  const [de, setDe] = useState(null);
  const [bai, setBai] = useState(null);
  const [ten, setTen] = useState('');
  const [tl, setTl] = useState({});
  const [con, setCon] = useState(null); // số ms còn lại của câu đang hiện
  const [n, setN] = useState(0);
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const lech = useRef(0);
  const dangNop = useRef(false);
  const tlRef = useRef({});
  const vt = useRef({ n: 0, bd: 0 }); // câu đang làm và lúc câu đó bắt đầu, theo giờ máy chủ
  const lucQua = useRef(0);
  const deBai = useRef(null);

  const nhanBai = useCallback((b, cu) => {
    lech.current = new Date(b.now) - Date.now();
    if (!b.submitted) {
      vt.current = Number.isInteger(cu?.n) && cu.bd ? { n: cu.n, bd: cu.bd } : { n: 0, bd: new Date(b.deadline) - deBai.current.minutes * 60000 };
      setN(vt.current.n);
    }
    setBai(b);
  }, []);
  const mo = useCallback(async () => {
    setLoi('');
    try {
      const cu = doc(KHOA);
      if (cu?.id) {
        const [b, d] = await Promise.all([goi('exam_resume', { p_id: cu.id }), goi('exam_info', { p_code: code })]);
        if (b) {
          deBai.current = d; tlRef.current = cu.tl || {}; setTl(tlRef.current); nhanBai(b, cu); return;
        }
        localStorage.removeItem(KHOA);
      }
      const d = await goi('exam_info', { p_code: code });
      if (!d) throw new Error('Không tìm thấy đề thi này. Hãy quét lại mã QR.');
      deBai.current = d; setDe(d);
    } catch (e) { setLoi(chu(e)); }
  }, [KHOA, code, nhanBai]);
  useEffect(() => { mo(); }, [mo]);

  const luu = useCallback((id) => ghi(KHOA, { id, tl: tlRef.current, ...vt.current }), [KHOA]);
  const vao = async (e) => {
    e.preventDefault();
    if (ten.trim().length < 2) { setLoi('Hãy nhập họ tên của bạn.'); return; }
    setBan(true); setLoi('');
    try { const b = await goi('exam_start', { p_code: code, p_name: ten }); tlRef.current = {}; setTl({}); nhanBai(b); luu(b.id); window.scrollTo(0, 0); }
    catch (x) { setLoi(chu(x)); } finally { setBan(false); }
  };
  const nop = useCallback(async () => {
    if (dangNop.current || !bai) return;
    dangNop.current = true; setBan(true); setLoi('');
    try {
      const b = await goi('exam_submit', { p_id: bai.id, p_answers: Array.from({ length: bai.count }, (_, i) => tlRef.current[i] ?? null) });
      nhanBai(b); window.scrollTo(0, 0);
    } catch (e) { setLoi(`Chưa nộp được. ${chu(e)} Bài làm vẫn còn trên máy này, web đang tự thử lại.`); } finally { dangNop.current = false; setBan(false); }
  }, [bai, nhanBai]);

  const lam = bai && !bai.submitted;
  const moiCau = bai && deBai.current ? giayMoiCau(deBai.current.minutes, bai.count) * 1000 : 0;
  useEffect(() => {
    if (!lam) return undefined;
    let lan = 0;
    const tick = () => {
      const gio = Date.now() + lech.current;
      let { n: k, bd } = vt.current;
      while (k < bai.count && gio >= bd + moiCau) { k += 1; bd += moiCau; } // hết giờ câu nào thì qua câu mới
      if (k !== vt.current.n) { vt.current = { n: k, bd }; lucQua.current = Date.now(); luu(bai.id); }
      setN(k);
      if (k < bai.count) setCon(bd + moiCau - gio);
      else if (Date.now() - lan > 5000) { lan = Date.now(); nop(); } // hết câu: tự nộp, mất mạng thì thử lại mỗi 5 giây
    };
    tick();
    const t = setInterval(tick, 200);
    return () => clearInterval(t);
  }, [lam, bai, moiCau, nop, luu]);
  const qua = () => {
    if (Date.now() - lucQua.current < 500) return; // bấm đúp không làm mất câu sau
    lucQua.current = Date.now();
    vt.current = { n: vt.current.n + 1, bd: Date.now() + lech.current };
    luu(bai.id); setCon(moiCau); setN(vt.current.n);
  };
  const tieuDe = useRef(null);
  useEffect(() => { if (lam) { window.scrollTo(0, 0); tieuDe.current?.focus({ preventScroll: true }); } }, [n, lam]);

  const cau = useMemo(() => (bai?.questions ? xao(bai.id, bai.questions) : []), [bai]);
  const chon = (i, k) => { tlRef.current = { ...tlRef.current, [i]: k }; setTl(tlRef.current); luu(bai.id); };
  const Bao = loi ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{loi}</p> : null;

  if (lam && n >= bai.count) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-center text-white">
        <div className="w-full max-w-sm space-y-5" role="status">
          <p className="text-2xl font-black">{ban || !loi ? 'Đang nộp bài...' : 'Chưa nộp được bài'}</p>
          {loi ? <>{Bao}<button type="button" onClick={nop} disabled={ban} className={NUT}>Nộp lại</button></> : <p className="text-zinc-300">Đừng tắt trang này.</p>}
        </div>
      </main>
    );
  }
  if (lam) {
    const q = cau[n], s = Math.max(0, Math.ceil((con ?? moiCau) / 1000)), gap = s <= Math.min(10, moiCau / 4000);
    const daChon = tl[q.i] !== undefined, cuoi = n === bai.count - 1;
    return (
      <main className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <header className="sticky top-0 z-10 bg-zinc-950 text-white">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 md:py-4">
            <div className="min-w-0">
              <p className="text-xl font-black tabular-nums md:text-2xl">Câu {n + 1}<span className="text-zinc-400">/{bai.count}</span></p>
              <p className="truncate text-sm text-zinc-300">{bai.name}</p>
            </div>
            <p role="timer" aria-label="Thời gian còn lại của câu này" className={`flex items-center gap-2 rounded-xl px-3 py-2 text-2xl font-black tabular-nums md:text-3xl ${gap ? 'bg-red-600' : 'bg-zinc-800'}`}>
              <Clock className="h-5 w-5" aria-hidden="true" />{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
            </p>
          </div>
          <div className="h-1.5 bg-zinc-800" aria-hidden="true"><div key={n} className={`h-full transition-[width] duration-200 ease-linear motion-reduce:transition-none ${gap ? 'bg-red-500' : 'bg-indigo-500'}`} style={{ width: `${Math.max(0, Math.min(100, ((con ?? moiCau) / moiCau) * 100))}%` }} /></div>
        </header>

        <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 md:py-10">
          <p className="text-sm font-semibold text-slate-600">{tenDe(bai.title)}</p>
          <h1 ref={tieuDe} tabIndex={-1} id="cau-hoi" className="mt-3 break-words text-xl font-bold leading-relaxed focus:outline-none md:text-2xl md:leading-relaxed">{q.q}</h1>
          <div key={q.i} role="radiogroup" aria-labelledby="cau-hoi" className="mt-6 space-y-3">
            {q.o.map((o, v) => {
              const c = tl[q.i] === o.k;
              return (
                <label key={o.k} className={`flex min-h-[60px] cursor-pointer items-center gap-4 rounded-2xl border-2 px-4 py-3 text-base transition-colors focus-within:ring-4 focus-within:ring-indigo-200 md:text-lg ${c ? 'border-indigo-600 bg-indigo-50 font-semibold' : 'border-slate-200 bg-white hover:border-slate-400'}`}>
                  <input type="radio" name={`q${q.i}`} checked={c} onChange={() => chon(q.i, o.k)} className="sr-only" />
                  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base font-black ${c ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{c ? <Check className="h-5 w-5" /> : 'ABCDEFGH'[v]}</span>
                  <span className="min-w-0 flex-1 break-words">{o.s}</span>
                </label>
              );
            })}
          </div>
        </div>

        <footer className="sticky bottom-0 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <p className="text-center text-sm text-slate-600 sm:text-left">Hết giờ tự qua câu mới. Không quay lại câu trước.</p>
            <button type="button" onClick={qua} className={`${daChon ? NUT : NUT.replace('bg-indigo-600', 'bg-white').replace('text-white', 'text-slate-800').replace('hover:bg-indigo-700', 'hover:bg-slate-50').concat(' border border-slate-300')} sm:w-auto sm:min-w-[13rem]`}>
              {cuoi ? (daChon ? 'Nộp bài' : 'Bỏ qua và nộp bài') : daChon ? 'Câu tiếp theo' : 'Bỏ qua câu này'}<ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </footer>
      </main>
    );
  }

  const tieu = bai?.title || de?.title;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white">
        {tieu && (
          <div className="bg-zinc-950 px-6 py-7 text-white">
            <h1 className="break-words text-2xl font-black leading-tight">{tenDe(tieu)}</h1>
            {de && !bai && (
              <ul className="mt-4 space-y-2 text-zinc-200">
                <li className="flex items-center gap-3"><ListChecks className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden="true" />{de.count} câu, hiện lần lượt từng câu</li>
                <li className="flex items-center gap-3"><Clock className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden="true" />Mỗi câu {chuMoiCau(de.minutes, de.count)}, tổng {de.minutes} phút</li>
              </ul>
            )}
            {bai && <p className="mt-3 flex items-center gap-2 text-zinc-200"><User className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden="true" />{bai.name}</p>}
          </div>
        )}
        <div className="space-y-5 p-6">
          {bai ? (
            <div className="py-4 text-center" role="status">
              <p className="text-sm font-semibold text-slate-600">Điểm của bạn</p>
              <p className="mt-1 text-7xl font-black tabular-nums">{(+bai.score).toLocaleString('vi-VN')}</p>
              <p className="mt-3 text-lg font-semibold text-slate-800">Đúng {bai.correct}/{bai.count} câu</p>
              <p className="mt-6 text-sm text-slate-600">Bài đã nộp, điểm đã gửi về cho người ra đề.</p>
            </div>
          ) : de ? (de.is_open ? (
            <form onSubmit={vao} className="space-y-5">
              <label className="block font-bold">Họ và tên
                <input value={ten} onChange={(e) => setTen(e.target.value)} maxLength={80} autoComplete="name" className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3.5 text-base font-normal focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
              </label>
              {Bao}
              <button type="submit" disabled={ban} className={NUT}>{ban ? 'Đang mở đề...' : 'Bắt đầu làm bài'}{!ban && <ArrowRight className="h-5 w-5" aria-hidden="true" />}</button>
              <p className="text-sm text-slate-600">Đồng hồ chạy ngay khi bấm. Hết giờ câu nào thì tự qua câu mới, không quay lại được.</p>
            </form>
          ) : <><p className="font-semibold">Đề thi chưa mở hoặc đã đóng. Chờ người ra đề mở rồi bấm kiểm tra lại.</p><button type="button" onClick={mo} className={NUT}>Kiểm tra lại</button></>
          ) : loi ? <>{Bao}<button type="button" onClick={mo} className={NUT}>Thử lại</button></> : <p className="py-6 text-center text-slate-600">Đang mở đề thi...</p>}
        </div>
      </div>
    </main>
  );
}
