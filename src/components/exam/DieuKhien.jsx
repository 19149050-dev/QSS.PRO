'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Download, Play, Presentation, RotateCcw, Square, Trash2, Users } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { linkThi } from '@/lib/exam';
import { diem, moManChieu, usePhong, xuatXepHang } from '@/lib/examLive';

const NUT = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
const CHINH = `${NUT} w-full bg-white text-zinc-950 hover:bg-zinc-200 focus-visible:outline-white`;
const PHU = `${NUT} w-full border border-zinc-700 text-white hover:bg-zinc-800 focus-visible:outline-white`;

// Giao diện quản lý một đề: điều khiển ở đây, các đội nhìn cửa sổ trình chiếu.
// cauHoi, baiCu: nội dung có sẵn của trang đề, hiện trong hai thẻ bên phải.
export default function DieuKhien({ code, ql, cauHoi, baiCu }) {
  const hoi = useStore((s) => s.openGlobalConfirm);
  const lay = useMemo(() => () => ql('exam_live_admin', { p_code: code }), [ql, code]);
  const { phong: p, loi: loiMang, nhan, chuanBi, giay } = usePhong(lay);
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const [xem, setXem] = useState('hang');
  const [chep, setChep] = useState(false);
  const link = linkThi(code);

  const goiLenh = async (hua) => {
    if (ban) return;
    setBan(true); setLoi('');
    try { await nhan(hua()); } catch (e) { setLoi(e.message); } finally { setBan(false); }
  };
  const lam = (act) => goiLenh(() => ql('exam_live_act', { p_code: code, p_act: act, p_from: p?.cur ?? -1 }));
  const chieu = () => { if (!moManChieu(code)) setLoi('Trình duyệt đang chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên (pop-up) cho trang này rồi bấm lại.'); };

  const pha = p?.phase, ds = p?.board || [], cuoi = p && p.cur + 1 >= p.count, dangHoi = pha === 'cau';
  const tieuDe = { cho: 'Phòng chờ đang mở', cau: `Câu ${p?.cur + 1}/${p?.count}`, dapan: `Xếp hạng sau câu ${p?.cur + 1}/${p?.count}`, xong: 'Đã kết thúc' }[pha] || 'Chưa mở phòng thi';
  const thongBao = loi || loiMang;

  return (
    <>
      {thongBao && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          {thongBao === 'CHUA_CAI' ? <>Database chưa có phòng thi trực tiếp. Mở Supabase, vào SQL Editor, dán toàn bộ file <b>supabase/exam_live.sql</b> rồi bấm Run.</> : /fetch|network/i.test(thongBao) ? 'Mất kết nối mạng, đang tự thử lại.' : thongBao}
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section aria-label="Điều khiển phòng thi" className="rounded-3xl bg-zinc-950 p-6 text-white lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-black">{tieuDe}</h2>
            {dangHoi && !chuanBi && <p role="timer" aria-label="Số giây còn lại" className={`rounded-xl px-3 py-1 text-2xl font-black tabular-nums ${giay <= 5 ? 'bg-red-600' : 'bg-zinc-800'}`}>{giay}</p>}
          </div>
          {['cau', 'dapan'].includes(pha) && (
            <div className="mt-4 rounded-2xl bg-zinc-900 p-4 text-sm">
              <p className="break-words font-semibold">{p.question.q}</p>
              <p className="mt-2 break-words text-emerald-300">Đáp án: {'ABCDEFGH'[p.question.a]}. {p.question.o[p.question.a]}</p>
            </div>
          )}
          {!pha && p !== undefined && <p className="mt-2 text-sm text-zinc-300">Bấm Xuất mã QR để bật cửa sổ trình chiếu. Kéo cửa sổ đó sang máy chiếu, còn bạn điều khiển ở đây.</p>}

          <div className="mt-5 space-y-2">
            {pha === 'cho' && <button type="button" disabled={ban || !ds.length} onClick={() => lam('next')} className={CHINH}><Play className="h-4 w-4" aria-hidden="true" />Bắt đầu</button>}
            {dangHoi && <button type="button" disabled={ban} onClick={() => lam('stop')} className={CHINH}><Square className="h-4 w-4" aria-hidden="true" />Chốt câu này</button>}
            {pha === 'dapan' && <button type="button" disabled={ban} onClick={() => lam('next')} className={CHINH}>{cuoi ? 'Xem kết quả' : 'Câu tiếp theo'}<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>}
            <button type="button" onClick={chieu} className={pha ? PHU : CHINH}><Presentation className="h-4 w-4" aria-hidden="true" />{!pha || pha === 'cho' ? 'Xuất mã QR' : 'Mở màn chiếu'}</button>
            {pha && <button type="button" disabled={ban} onClick={() => hoi('Reset bài về phòng chờ? Tất cả đội và điểm thi trực tiếp của đề này sẽ bị xóa, ai muốn làm phải quét mã và đặt tên lại. Cần giữ điểm thì xuất Excel trước. Câu hỏi không thay đổi.', () => lam('reset'), 'Reset bài')} className={PHU}><RotateCcw className="h-4 w-4" aria-hidden="true" />Reset bài</button>}
            {['cau', 'dapan'].includes(pha) && !cuoi && <button type="button" disabled={ban} onClick={() => hoi('Kết thúc cuộc thi ngay? Các câu còn lại sẽ không hỏi nữa.', () => lam('finish'), 'Kết thúc cuộc thi')} className={`${NUT} w-full text-zinc-300 hover:bg-zinc-800 hover:text-white focus-visible:outline-white`}>Kết thúc sớm</button>}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-zinc-800 pt-5">
            <div className="min-w-0"><p className="text-xs font-semibold text-zinc-400">Mã đề</p><p className="text-2xl font-black tracking-widest">{code}</p></div>
            <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => { setChep(true); setTimeout(() => setChep(false), 2000); }, () => setLoi('Trình duyệt không cho chép.'))}
              className={`${NUT} shrink-0 border border-zinc-700 text-white hover:bg-zinc-800 focus-visible:outline-white`}>{chep ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{chep ? 'Đã chép' : 'Chép link'}</button>
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <dl className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200">
            {[['Đội đã vào', ds.length], ['Đã trả lời câu này', dangHoi || pha === 'dapan' ? p.picks.length : '-'], ['Câu', p && p.cur >= 0 ? `${p.cur + 1}/${p.count}` : '-']].map(([l, v]) => (
              <div key={l} className="flex flex-col-reverse justify-end px-4 py-5 md:px-6">
                <dt className="mt-1 text-xs font-semibold text-slate-600 md:text-sm">{l}</dt>
                <dd className="text-3xl font-black tabular-nums text-slate-900 md:text-4xl">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 md:px-6">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {[['hang', 'Xếp hạng'], ['cau', 'Câu hỏi'], ...(baiCu ? [['cu', 'Bài tự làm cũ']] : [])].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={xem === k} onClick={() => setXem(k)} className={`rounded-lg px-4 py-2 text-sm font-bold ${xem === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{l}</button>
              ))}
            </div>
            {xem === 'hang' && ds.length > 0 && <button type="button" onClick={() => xuatXepHang(p)} className={`${NUT} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-indigo-600`}><Download className="h-4 w-4" aria-hidden="true" />Xuất Excel</button>}
          </div>
          {xem === 'cau' ? cauHoi : xem === 'cu' && baiCu ? baiCu : !ds.length ? (
            <div className="flex min-h-[18rem] flex-col items-center justify-center px-6 py-12 text-center">
              <Users className="h-10 w-10 text-slate-400" aria-hidden="true" />
              <p className="mt-4 text-lg font-bold text-slate-900">{pha === 'cho' ? 'Đang chờ các đội vào' : 'Chưa có đội nào'}</p>
              <p className="mt-1 max-w-sm text-sm text-slate-600">Các đội quét mã trên màn chiếu và đặt tên. Tên và điểm tự hiện ở đây.</p>
            </div>
          ) : (
            <table className="w-full text-left text-sm tabular-nums">
              <thead><tr className="border-y border-slate-200 bg-slate-50 text-slate-600">{['Hạng', 'Tên đội', 'Điểm', 'Đúng', ''].map((h, i) => <th key={i} scope="col" className="px-3 py-2.5 font-bold first:pl-4 md:first:pl-6">{h}</th>)}</tr></thead>
              <tbody>
                {ds.map((b) => (
                  <tr key={b.id} className="border-b border-slate-100 last:border-0">
                    <td className="w-16 py-3 pl-4 pr-3 font-black text-slate-900 md:pl-6">{pha === 'cho' ? '' : b.hang}</td>
                    <td className="break-words px-3 py-3 font-bold text-slate-900">{b.name}</td>
                    <td className="px-3 py-3 text-base font-black text-slate-900">{diem(b.points)}</td>
                    <td className="px-3 py-3 text-slate-700">{b.correct}/{p.count}</td>
                    <td className="px-3 py-1 text-right"><button type="button" aria-label={`Mời ${b.name} ra khỏi phòng`} onClick={() => hoi(`Mời ${b.name} ra khỏi phòng? Điểm của đội này cũng bị xóa.`, () => goiLenh(() => ql('exam_live_kick', { p_code: code, p_id: b.id })), 'Mời ra khỏi phòng')} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
