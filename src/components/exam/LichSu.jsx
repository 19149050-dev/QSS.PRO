'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Download, History, Trash2 } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { diem, xuatXepHang } from '@/lib/examLive';

const NUT = 'inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50';
const luc = (t) => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });

// Từng câu đội đã chọn gì: xanh là đúng, đỏ là sai, xám là không trả lời.
function TungCau({ b, asked }) {
  const theo = Object.fromEntries((b.answers || []).map((a) => [a.cur, a]));
  return (
    <ul className="flex flex-wrap gap-1">
      {Array.from({ length: asked }, (_, i) => {
        const a = theo[i], chon = a ? 'ABCDEFGH'[a.choice] : '-', dung = a?.points > 0;
        const ten = `Câu ${i + 1}: ${!a ? 'không trả lời' : `chọn ${chon}, ${dung ? `đúng, ${diem(a.points)} điểm` : 'sai'}`}`;
        return <li key={i} title={ten} className={`rounded-md px-2 py-1 text-xs font-bold ${!a ? 'bg-slate-100 text-slate-600' : dung ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`}><span aria-hidden="true">{i + 1}{chon}</span><span className="sr-only">{ten}</span></li>;
      })}
    </ul>
  );
}

// Các lượt thi đã xong của một đề, lượt mới nhất ở trên. pha đổi (vừa thi xong, vừa reset) thì tải lại.
export default function LichSu({ code, ql, pha }) {
  const hoi = useStore((s) => s.openGlobalConfirm);
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState('');
  const [mo, setMo] = useState(undefined); // chưa chọn thì mở lượt mới nhất
  const [loiXoa, setLoiXoa] = useState('');
  const [ban, setBan] = useState(false);
  const xoa = (r) => hoi(`Xóa lượt thi lúc ${luc(r.ended_at)}? Điểm và câu trả lời của ${r.board.length} đội sẽ mất hẳn, không lấy lại được.`, async () => {
    setBan(true); setLoiXoa('');
    try { setDs(await ql('exam_live_history_delete', { p_code: code, p_id: r.id })); setMo(null); } catch (e) { setLoiXoa(e.message); } finally { setBan(false); }
  }, 'Xóa lượt thi');
  useEffect(() => {
    let song = true;
    ql('exam_live_history', { p_code: code }).then((d) => { if (song) { setDs(d); setLoi(''); } }, (e) => { if (song) setLoi(e.message); });
    return () => { song = false; };
  }, [code, ql, pha]);

  if (loi) return <p role="alert" className="m-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950 md:mx-6">{loi === 'CHUA_CAI' ? <>Database chưa có phần lưu lịch sử. Mở Supabase, vào SQL Editor, dán toàn bộ file <b>supabase/exam_live.sql</b> rồi bấm Run.</> : `Không tải được lịch sử: ${loi}`}</p>;
  if (!ds) return <p className="px-6 py-12 text-center text-sm text-slate-600">Đang tải lịch sử...</p>;
  if (!ds.length) return (
    <div className="flex min-h-[18rem] flex-col items-center justify-center px-6 py-12 text-center">
      <History className="h-10 w-10 text-slate-400" aria-hidden="true" />
      <p className="mt-4 text-lg font-bold text-slate-900">Chưa có lượt thi nào</p>
      <p className="mt-1 max-w-sm text-sm text-slate-600">Thi xong một lượt thì tên đội, điểm và câu trả lời tự lưu ở đây.</p>
    </div>
  );
  const dangMo = mo === undefined ? ds[0].id : mo;
  return (
    <>
    {loiXoa && <p role="alert" className="mx-4 mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950 md:mx-6">{loiXoa === 'CHUA_CAI' ? <>Chưa xóa được vì database chưa có lệnh này. Mở Supabase, vào SQL Editor, dán lại toàn bộ file <b>supabase/exam_live.sql</b> rồi bấm Run.</> : `Chưa xóa được: ${loiXoa}`}</p>}
    <ul className="border-t border-slate-200">
      {ds.map((r) => (
        <li key={r.id} className="border-b border-slate-200 last:border-0">
          <button type="button" aria-expanded={dangMo === r.id} onClick={() => setMo(dangMo === r.id ? null : r.id)} className="flex w-full items-center gap-4 px-4 py-4 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600 md:px-6">
            <span className="min-w-0 flex-1">
              <span className="block font-bold tabular-nums text-slate-900 2xl:text-lg">{luc(r.ended_at)}</span>
              <span className="mt-0.5 block break-words text-sm text-slate-600">{r.board.length} đội, thi {r.asked}/{r.count} câu. Hạng nhất: {r.board.filter((b) => b.hang === 1).map((b) => b.name).join(', ')}</span>
            </span>
            <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 ${dangMo === r.id ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {dangMo === r.id && (
            <div className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 md:px-6">
                <p className="text-sm text-slate-600">Ô xanh là đúng, đỏ là sai, xám là không trả lời. Chữ cái là đáp án đội đã chọn.</p>
                <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => xuatXepHang({ ...r, title: `${r.title} ${luc(r.ended_at)}` })} className={`${NUT} border-slate-300 text-slate-700 hover:bg-slate-50 focus-visible:outline-indigo-600`}><Download className="h-4 w-4" aria-hidden="true" />Xuất Excel</button>
                <button type="button" disabled={ban} onClick={() => xoa(r)} className={`${NUT} border-red-200 text-red-700 hover:bg-red-50 focus-visible:outline-red-700`}><Trash2 className="h-4 w-4" aria-hidden="true" />Xóa lượt này</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums 2xl:text-base">
                  <thead><tr className="border-y border-slate-200 bg-slate-50 text-slate-600">{['Hạng', 'Tên đội', 'Điểm', 'Đúng', 'Từng câu'].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-bold first:pl-4 md:first:pl-6">{h}</th>)}</tr></thead>
                  <tbody>
                    {r.board.map((b) => (
                      <tr key={b.id} className="border-b border-slate-100 align-top last:border-0">
                        <td className="w-16 py-3 pl-4 pr-3 font-black text-slate-900 md:pl-6">{b.hang}</td>
                        <td className="min-w-[6rem] break-words px-3 py-3 font-bold text-slate-900">{b.name}</td>
                        <td className="px-3 py-3 font-black text-slate-900">{diem(b.points)}</td>
                        <td className="px-3 py-3 text-slate-700">{b.correct}/{r.count}</td>
                        <td className="min-w-[10rem] py-2.5 pl-3 pr-4 md:pr-6"><TungCau b={b} asked={r.asked} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
    </>
  );
}
