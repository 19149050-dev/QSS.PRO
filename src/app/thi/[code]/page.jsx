'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { goi, tron } from '@/lib/exam';

const NUT = 'w-full rounded-xl bg-indigo-600 px-5 py-3.5 text-base font-bold text-white hover:bg-indigo-700 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';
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
  const [con, setCon] = useState(null);
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const [hoi, setHoi] = useState(false);
  const lech = useRef(0);
  const dangNop = useRef(false);
  const tlRef = useRef({});

  const nhanBai = useCallback((b) => { lech.current = new Date(b.now) - Date.now(); setBai(b); }, []);
  const mo = useCallback(async () => {
    setLoi('');
    try {
      const cu = doc(KHOA);
      if (cu?.id) {
        const b = await goi('exam_resume', { p_id: cu.id });
        if (b) { tlRef.current = cu.tl || {}; setTl(tlRef.current); nhanBai(b); return; }
        localStorage.removeItem(KHOA);
      }
      const d = await goi('exam_info', { p_code: code });
      if (!d) throw new Error('Không tìm thấy đề thi này. Hãy quét lại mã QR.');
      setDe(d);
    } catch (e) { setLoi(chu(e)); }
  }, [KHOA, code, nhanBai]);
  useEffect(() => { mo(); }, [mo]);

  const vao = async (e) => {
    e.preventDefault();
    if (ten.trim().length < 2) { setLoi('Hãy nhập họ tên của bạn.'); return; }
    setBan(true); setLoi('');
    try { const b = await goi('exam_start', { p_code: code, p_name: ten }); ghi(KHOA, { id: b.id, tl: {} }); nhanBai(b); window.scrollTo(0, 0); }
    catch (x) { setLoi(chu(x)); } finally { setBan(false); }
  };
  const nop = useCallback(async () => {
    if (dangNop.current || !bai) return;
    dangNop.current = true; setBan(true); setHoi(false); setLoi('');
    try {
      const b = await goi('exam_submit', { p_id: bai.id, p_answers: Array.from({ length: bai.count }, (_, i) => tlRef.current[i] ?? null) });
      nhanBai(b); window.scrollTo(0, 0);
    } catch (e) { setLoi(`Chưa nộp được. ${chu(e)} Bài làm vẫn còn trên máy này.`); } finally { dangNop.current = false; setBan(false); }
  }, [bai, nhanBai]);

  const lam = bai && !bai.submitted;
  useEffect(() => {
    if (!lam) return undefined;
    let lan = 0;
    const tick = () => {
      const s = Math.max(0, Math.ceil((new Date(bai.deadline) - Date.now() - lech.current) / 1000));
      setCon(s);
      if (s === 0 && Date.now() - lan > 5000) { lan = Date.now(); nop(); } // hết giờ: tự nộp, mất mạng thì thử lại mỗi 5 giây
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [lam, bai, nop]);

  const cau = useMemo(() => (bai?.questions ? xao(bai.id, bai.questions) : []), [bai]);
  const chon = (i, k) => { tlRef.current = { ...tlRef.current, [i]: k }; setTl(tlRef.current); ghi(KHOA, { id: bai.id, tl: tlRef.current }); };
  const daLam = Object.keys(tl).length;
  const Bao = loi ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{loi}</p> : null;

  if (lam) {
    const gap = con !== null && con <= 60;
    return (
      <main className="min-h-screen bg-slate-50 pb-10 text-slate-900">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0"><p className="truncate text-sm font-bold">{bai.name}</p><p className="text-sm text-slate-600">Đã làm {daLam}/{bai.count}</p></div>
            <p className={`rounded-xl px-3 py-1.5 text-xl font-black tabular-nums ${gap ? 'bg-red-600 text-white' : 'bg-slate-100'}`} aria-label="Thời gian còn lại">{con === null ? '--:--' : `${Math.floor(con / 60)}:${String(con % 60).padStart(2, '0')}`}</p>
          </div>
        </header>
        <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
          <h1 className="text-lg font-black">{bai.title}</h1>
          {cau.map((q, n) => (
            <fieldset key={q.i} id={`c${n}`} disabled={con === 0} className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4">
              <legend className="sr-only">Câu {n + 1}</legend>
              <p className="text-base font-bold leading-relaxed">Câu {n + 1}. {q.q}</p>
              <div className="mt-3 space-y-2">
                {q.o.map((o, v) => (
                  <label key={o.k} className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-base focus-within:ring-2 focus-within:ring-indigo-300 ${tl[q.i] === o.k ? 'border-indigo-600 bg-indigo-50 font-semibold' : 'border-slate-200'}`}>
                    <input type="radio" name={`q${q.i}`} checked={tl[q.i] === o.k} onChange={() => chon(q.i, o.k)} className="h-5 w-5 shrink-0 accent-indigo-600" />
                    <span><b>{'ABCDEFGH'[v]}.</b> {o.s}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {Bao}
          {hoi ? (
            <div role="alertdialog" aria-label="Xác nhận nộp bài" className="space-y-3 rounded-2xl border border-slate-300 bg-white p-4">
              <p className="font-bold">{daLam < bai.count ? `Còn ${bai.count - daLam} câu chưa làm. Vẫn nộp bài?` : 'Nộp bài? Nộp rồi không sửa được nữa.'}</p>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => { setHoi(false); const i = cau.findIndex((q) => tl[q.i] === undefined); if (i >= 0) document.getElementById(`c${i}`)?.scrollIntoView({ behavior: 'smooth' }); }} className="rounded-xl border border-slate-300 px-4 py-3 font-bold">Làm tiếp</button>
                <button type="button" autoFocus onClick={nop} disabled={ban} className={NUT}>Nộp bài</button>
              </div>
            </div>
          ) : <button type="button" onClick={() => setHoi(true)} disabled={ban} className={NUT}>{ban ? 'Đang nộp...' : 'Nộp bài'}</button>}
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
        {bai ? (
          <div className="text-center" role="status">
            <p className="font-bold">{bai.name}</p>
            <p className="mt-1 text-sm text-slate-600">{bai.title}</p>
            <p className="mt-5 text-6xl font-black tabular-nums">{+bai.score}</p>
            <p className="mt-2 text-base text-slate-700">Đúng {bai.correct}/{bai.count} câu</p>
            <p className="mt-5 text-sm text-slate-600">Bài đã nộp, điểm đã gửi về cho người ra đề.</p>
          </div>
        ) : de ? (
          <>
            <div><h1 className="text-xl font-black">{de.title}</h1><p className="mt-1 text-slate-700">{de.count} câu, {de.minutes} phút</p></div>
            {de.is_open ? (
              <form onSubmit={vao} className="space-y-4">
                <label className="block font-bold">Họ và tên
                  <input value={ten} onChange={(e) => setTen(e.target.value)} maxLength={80} autoComplete="name" className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-normal focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
                </label>
                {Bao}
                <button type="submit" disabled={ban} className={NUT}>{ban ? 'Đang mở đề...' : 'Bắt đầu làm bài'}</button>
                <p className="text-sm text-slate-600">Đồng hồ chạy ngay khi bấm. Hết giờ, bài tự nộp.</p>
              </form>
            ) : <><p className="font-semibold">Đề thi chưa mở hoặc đã đóng. Chờ người ra đề mở rồi bấm kiểm tra lại.</p><button type="button" onClick={mo} className={NUT}>Kiểm tra lại</button></>}
          </>
        ) : loi ? <>{Bao}<button type="button" onClick={mo} className={NUT}>Thử lại</button></> : <p className="text-center text-slate-600">Đang mở đề thi...</p>}
      </div>
    </main>
  );
}
