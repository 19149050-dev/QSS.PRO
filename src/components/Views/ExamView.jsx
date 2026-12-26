'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Copy, Download, FileQuestion, FileText, ListChecks, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { supabase } from '@/lib/supabase';
import { cauLenhAI, docFile, goi, kemNoiDung, tachCau, taoCau, tenDe, tron, tuVanBan } from '@/lib/exam';
import DieuKhien from '@/components/exam/DieuKhien';

const NUT = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';
const CHINH = `${NUT} bg-indigo-600 text-white hover:bg-indigo-700`;
const PHU = `${NUT} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const O = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200';
const KHUNG = 'rounded-2xl border border-slate-200 bg-white p-5';
const VE = 'inline-flex items-center gap-2 rounded-lg text-sm font-bold text-slate-600 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600';
const MUC_DIEM = [['Dưới 5', 0, 5, 'bg-red-500'], ['5 đến 6,4', 5, 6.5, 'bg-amber-500'], ['6,5 đến 7,9', 6.5, 8, 'bg-indigo-500'], ['8 đến 10', 8, 11, 'bg-emerald-500']];
const mauDiem = (d) => MUC_DIEM.find(([, a, b]) => d >= a && d < b)?.[3] || 'bg-slate-400';
const gio = (s) => new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const phut = (a, b) => { const s = Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function useQuanLy() {
  const user = useStore((s) => s.currentUser);
  const { username, password } = user || {};
  return useCallback((ham, them = {}) => goi(ham, { p_user: username, p_pass: password || '', ...them }), [username, password]);
}

// Tài khoản chưa có mật khẩu trong database thì đăng nhập được bằng mật khẩu mặc định, nhưng không quản lý đề thi được.
function DatMatKhau() {
  const [mk, setMk] = useState('');
  const [lai, setLai] = useState('');
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const luu = async () => {
    const v = mk.trim(), user = useStore.getState().currentUser;
    if (v.length < 6) { setLoi('Mật khẩu cần ít nhất 6 ký tự.'); return; }
    if (v === '000000' || v === '123456') { setLoi('Mật khẩu này quá dễ đoán, hãy chọn cái khác.'); return; }
    if (v !== lai.trim()) { setLoi('Hai lần nhập chưa giống nhau.'); return; }
    setBan(true); setLoi('');
    const { data, error } = await supabase.from('users').update({ password: v }).eq('username', user.username).select('username');
    setBan(false);
    if (error || !data?.length) { setLoi('Chưa lưu được mật khẩu. Kiểm tra mạng rồi thử lại.'); return; }
    useStore.setState((s) => ({ currentUser: { ...s.currentUser, password: v }, users: s.users.map((u) => (u.username === user.username ? { ...u, password: v } : u)) }));
  };
  const o = (label, value, set) => (
    <label className="block font-bold">{label}
      <input type="password" autoComplete="new-password" value={value} onChange={(e) => set(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && luu()} className={`${O} mt-1.5 font-normal`} />
    </label>
  );
  return (
    <div role="alert" className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
      <div><p className="font-bold">Tài khoản này chưa đặt mật khẩu</p><p className="mt-1">Đặt mật khẩu một lần để quản lý đề thi. Từ lần sau, đăng nhập web bằng mật khẩu mới này.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">{o('Mật khẩu mới', mk, setMk)}{o('Nhập lại', lai, setLai)}</div>
      {loi && <p className="font-bold text-red-800">{loi}</p>}
      <button type="button" onClick={luu} disabled={ban} className={CHINH}>{ban ? 'Đang lưu...' : 'Lưu mật khẩu'}</button>
    </div>
  );
}

function Loi({ children }) {
  const coMk = useStore((s) => !!s.currentUser?.password);
  if (!children) return null;
  if (/không có quyền quản lý đề thi/.test(children)) {
    if (!coMk) return <DatMatKhau />;
    children = 'Tài khoản đã có mật khẩu, hãy bấm lại nút để tiếp tục. Nếu vẫn thấy dòng này, đăng xuất rồi đăng nhập lại.';
  }
  if (children === 'CHUA_CAI') {
    return (
      <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
        <p className="font-bold">Database chưa có bảng đề thi</p>
        <p className="mt-1">Mở Supabase, vào SQL Editor, dán toàn bộ file <b>supabase/exam.sql</b> rồi bấm Run. Chỉ cần làm một lần, sau đó tải lại trang này.</p>
      </div>
    );
  }
  return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{children}</p>;
}

function So({ label, value, onChange, min, max }) {
  return (
    <label className="block text-sm font-bold text-slate-700">{label}
      <input type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => onChange(e.target.value)} className={`${O} mt-1.5 font-normal`} />
    </label>
  );
}
const trongKhoang = (v, a, b) => Number.isInteger(+v) && +v >= a && +v <= b && v !== '';

function TaiFile({ accept, onFile, file, dangDoc }) {
  const [keo, setKeo] = useState(false);
  const nhan = (f) => f && onFile(f);
  return (
    <label onDragOver={(e) => { e.preventDefault(); setKeo(true); }} onDragLeave={() => setKeo(false)}
      onDrop={(e) => { e.preventDefault(); setKeo(false); nhan(e.dataTransfer.files[0]); }}
      className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center focus-within:border-indigo-600 ${keo ? 'border-indigo-600 bg-indigo-50' : 'border-slate-300 hover:bg-slate-50'}`}>
      <Upload className="h-6 w-6 text-slate-500" aria-hidden="true" />
      <span className="text-sm font-bold text-slate-800">{dangDoc ? 'Đang đọc file...' : file || 'Chọn file hoặc kéo thả vào đây'}</span>
      <span className="text-xs text-slate-600">{accept.replaceAll(',', ', ')}</span>
      <input type="file" accept={accept} className="sr-only" onChange={(e) => { nhan(e.target.files[0]); e.target.value = ''; }} />
    </label>
  );
}

function SuaCau({ cau, setCau }) {
  const sua = (i, v) => setCau(cau.map((c, k) => (k === i ? { ...c, ...v } : c)));
  return (
    <ol className="space-y-3">
      {cau.map((c, i) => (
        <li key={c.id} id={`cau-${i}`} className={`rounded-2xl border bg-white p-4 ${c.a < 0 ? 'border-amber-400' : 'border-slate-200'}`}>
          <div className="flex items-start gap-3">
            <span className="mt-2.5 w-14 shrink-0 text-sm font-bold text-slate-700">Câu {i + 1}</span>
            <textarea aria-label={`Nội dung câu ${i + 1}`} rows={Math.min(5, Math.ceil(c.q.length / 90) || 1)} value={c.q} onChange={(e) => sua(i, { q: e.target.value })} className={`${O} font-semibold`} />
            <button type="button" onClick={() => setCau(cau.filter((_, k) => k !== i))} aria-label={`Xóa câu ${i + 1}`} className="mt-1 rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
          </div>
          <div className="mt-2 space-y-1.5 sm:pl-[68px]">
            {c.o.map((o, k) => (
              <div key={k} className={`flex items-center gap-2 rounded-xl px-2 ${c.a === k ? 'bg-emerald-50' : ''}`}>
                <label className="flex cursor-pointer items-center gap-2 py-2 text-sm font-bold text-slate-700">
                  <input type="radio" name={`dung-${c.id}`} checked={c.a === k} onChange={() => sua(i, { a: k })} aria-label={`Câu ${i + 1}, chọn ${'ABCDEFGH'[k]} là đáp án đúng`} className="h-4 w-4 accent-emerald-600" />
                  {'ABCDEFGH'[k]}
                </label>
                <input aria-label={`Câu ${i + 1}, nội dung ${'ABCDEFGH'[k]}`} value={o} onChange={(e) => sua(i, { o: c.o.map((x, j) => (j === k ? e.target.value : x)) })} className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm text-slate-900 hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:outline-none" />
              </div>
            ))}
            {c.a < 0 && <p className="text-xs font-bold text-amber-800">Chưa có đáp án đúng, hãy chọn một.</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function TaoDe({ kieu, onXong, onHuy }) {
  const ql = useQuanLy();
  const tuNoiDung = kieu === 'noidung';
  const [file, setFile] = useState('');
  const [dangDoc, setDangDoc] = useState(false);
  const [van, setVan] = useState('');
  const [title, setTitle] = useState('');
  const [soCau, setSoCau] = useState('20');
  const [soChon, setSoChon] = useState('4');
  const [cau, setCau] = useState([]);
  const [dan, setDan] = useState('');
  const [moAI, setMoAI] = useState(false);
  const [bao, setBao] = useState('');
  const [loi, setLoi] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const cuon = useRef(null);

  const dat = (ds, thongBao) => {
    setCau(ds.map((c, i) => ({ ...c, id: `${Date.now()}-${i}` })));
    setBao(thongBao); setLoi('');
    setTimeout(() => cuon.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const nhanCau = (ds) => {
    if (!ds.length) { setCau([]); setBao(''); setLoi('Không tìm thấy câu hỏi nào. Mỗi câu cần bắt đầu bằng "Câu 1:" hoặc "1.", các lựa chọn bằng "A.", "B."...'); return; }
    const thieu = ds.filter((c) => c.a < 0).length;
    dat(ds, `Đọc được ${ds.length} câu.${thieu ? ` Còn ${thieu} câu chưa thấy đáp án đúng, viền vàng bên dưới.` : ' Câu nào cũng đã có đáp án đúng.'}`);
  };
  const nhanFile = async (f) => {
    setDangDoc(true); setLoi(''); setBao(''); setCau([]);
    try {
      const r = await docFile(f);
      setFile(f.name);
      setTitle((t) => t || tenDe(f.name.replace(/\.[^.]+$/, '')));
      if (tuNoiDung) {
        if (!r.lines) throw new Error('Mục này cần file nội dung .docx hoặc .txt');
        const s = r.lines.map((l) => l.text).join('\n').trim();
        if (s.length < 300) throw new Error('File có quá ít chữ để tạo đề. Nếu file là ảnh chụp hoặc scan thì web không đọc được chữ trong ảnh.');
        setVan(s); setBao(`Đã đọc ${s.split(/\s+/).length.toLocaleString('vi-VN')} chữ.`);
      } else nhanCau(r.cau || tachCau(r.lines));
    } catch (e) { setLoi(e.message); } finally { setDangDoc(false); }
  };
  const soOk = trongKhoang(soCau, 1, 200) && trongKhoang(soChon, 2, 6);
  const tuTao = () => {
    const ds = taoCau(van, +soCau, +soChon);
    if (!ds.length) { setLoi('Nội dung này không đủ câu văn hoàn chỉnh để tự tạo câu hỏi. Hãy thử cách dùng ChatGPT.'); return; }
    dat(ds, ds.length < +soCau ? `Chỉ tạo được ${ds.length}/${soCau} câu từ nội dung này. Hãy đọc lại trước khi giao đề.` : `Đã tạo ${ds.length} câu. Câu hỏi do máy soạn từ câu văn trong bài, hãy đọc lại và xóa câu chưa hay.`);
  };
  const thieu = cau.findIndex((c) => c.a < 0 || !c.q.trim() || c.o.some((x) => !x.trim()));
  const luu = async () => {
    if (!title.trim()) { setLoi('Hãy nhập tên đề thi.'); return; }
    if (thieu >= 0) { setLoi(`Câu ${thieu + 1} còn thiếu nội dung hoặc đáp án đúng.`); document.getElementById(`cau-${thieu}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    setDangLuu(true); setLoi('');
    try {
      const code = await ql('exam_create', { p_title: title, p_minutes: Math.ceil((cau.length * 20) / 60), p_questions: cau.map(({ q, o, a }) => ({ q: q.trim(), o: o.map((x) => x.trim()), a })) });
      await ql('exam_set_open', { p_code: code, p_open: false }).catch(() => {}); // đề mới nằm chờ, tới giờ mới mở
      onXong(code);
    } catch (e) { setLoi(e.message); setDangLuu(false); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <button type="button" onClick={onHuy} className={VE}><ArrowLeft className="h-4 w-4" />Danh sách đề</button>
      <h1 className="text-2xl font-black text-slate-900">{tuNoiDung ? 'Tạo đề từ nội dung Word' : 'Tạo đề từ file câu hỏi - đáp án'}</h1>

      <section className={`${KHUNG} space-y-4`}>
        <TaiFile accept={tuNoiDung ? '.docx,.txt' : '.docx,.xlsx,.csv,.txt'} onFile={nhanFile} file={file} dangDoc={dangDoc} />
        {!tuNoiDung && (
          <details className="text-sm text-slate-700">
            <summary className="cursor-pointer font-bold">File cần viết thế nào?</summary>
            <p className="mt-2"><b>Word:</b> mỗi câu bắt đầu bằng “Câu 1:”, lựa chọn “A.”, “B.”... Đáp án đúng ghi “Đáp án: B”, để bảng đáp án ở cuối, hoặc tô màu, gạch chân, in đậm lựa chọn đúng.</p>
            <p className="mt-1"><b>Excel:</b> mỗi hàng một câu, theo thứ tự câu hỏi, các lựa chọn, cột cuối là đáp án đúng (A, B, C...).</p>
          </details>
        )}
        {tuNoiDung && van && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <So label="Số câu hỏi" value={soCau} onChange={setSoCau} min={1} max={200} />
              <So label="Số đáp án mỗi câu" value={soChon} onChange={setSoChon} min={2} max={6} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!soOk} onClick={() => setMoAI(!moAI)} aria-expanded={moAI} className={CHINH}><Sparkles className="h-4 w-4" />Soạn bằng ChatGPT (câu hay hơn)</button>
              <button type="button" disabled={!soOk} onClick={tuTao} className={PHU}>Tự tạo nhanh</button>
            </div>
            <p className="text-sm text-slate-600">ChatGPT ra được câu tình huống và so sánh. Tự tạo nhanh chỉ dựa trên câu văn có sẵn: định nghĩa, nếu - thì, chọn nhận định đúng hoặc sai.</p>
            {!soOk && <p className="text-sm text-slate-700">Số câu từ 1 đến 200, số đáp án từ 2 đến 6.</p>}
            {moAI && soOk && (
              <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
                <p><b>1.</b> {kemNoiDung(van) ? 'Bấm chép rồi dán vào ChatGPT hoặc Claude. Nội dung bài đã nằm sẵn trong đó, không cần đính kèm file.' : 'Bấm chép, dán vào ChatGPT hoặc Claude và đính kèm chính file Word này.'}</p>
                <button type="button" onClick={() => navigator.clipboard.writeText(cauLenhAI(+soCau, +soChon, van)).then(() => setBao('Đã chép. Sang ChatGPT dán và gửi, rồi chép câu trả lời về đây.'), () => setLoi('Trình duyệt không cho chép.'))} className={PHU}><Copy className="h-4 w-4" />Chép câu lệnh</button>
                <label className="block"><b>2.</b> Dán toàn bộ câu trả lời vào đây.
                  <textarea rows={6} value={dan} onChange={(e) => setDan(e.target.value)} className={`${O} mt-2`} />
                </label>
                <button type="button" disabled={!dan.trim()} onClick={() => nhanCau(tachCau(tuVanBan(dan.replace(/\*\*/g, ''))))} className={CHINH}>Đọc câu hỏi</button>
              </div>
            )}
          </>
        )}
        <div aria-live="polite">{bao && <p className="text-sm font-semibold text-slate-800">{bao}</p>}</div>
        <Loi>{loi}</Loi>
      </section>

      {cau.length > 0 && (
        <>
          <section ref={cuon} className={`${KHUNG} scroll-mt-4`}>
            <label className="block text-sm font-bold text-slate-700">Tên đề thi
              <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={`${O} mt-1.5 font-normal`} />
            </label>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={luu} disabled={dangLuu} className={CHINH}>{dangLuu ? 'Đang lưu...' : `Lưu đề ${cau.length} câu`}</button>
              <button type="button" onClick={() => setCau(cau.map((c) => { const t = tron(c.o.map((o, i) => [o, i === c.a])); return { ...c, o: t.map((x) => x[0]), a: t.findIndex((x) => x[1]) }; }))} className={PHU}>Trộn vị trí đáp án</button>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800">Mỗi câu 20 giây, bạn là người bấm qua câu mới.</p>
            <p className="mt-1 text-sm text-slate-600">Đề được lưu sẵn, chưa ai vào thi được. Tới giờ, mở đề rồi bấm “Xuất mã QR” để bật cửa sổ trình chiếu.</p>
          </section>
          <SuaCau cau={cau} setCau={setCau} />
        </>
      )}
    </div>
  );
}

function ChiTiet({ code, onVe }) {
  const ql = useQuanLy();
  const hoi = useStore((s) => s.openGlobalConfirm);
  const [de, setDe] = useState(null);
  const [loi, setLoi] = useState('');

  const tai = useCallback(async () => {
    try { const d = await ql('exam_detail', { p_code: code }); if (!d) throw new Error('Không tìm thấy đề này.'); setDe(d); setLoi(''); } catch (e) { setLoi(e.message); }
  }, [ql, code]);
  useEffect(() => { tai(); }, [tai]);
  const lam = async (ham, them) => { try { await ql(ham, them); await tai(); } catch (e) { setLoi(e.message); } };
  if (!de) return <div className="mx-auto max-w-5xl space-y-4"><button type="button" onClick={onVe} className={PHU}><ArrowLeft className="h-4 w-4" />Danh sách đề</button>{loi ? <Loi>{loi}</Loi> : <p className="text-sm text-slate-600">Đang tải đề...</p>}</div>;

  // Bài nộp theo kiểu tự làm trước đây, giữ lại để xem.
  const nop = de.subs.filter((s) => s.submitted_at), tong = de.questions.length;
  const xepHang = [...nop].sort((a, b) => b.score - a.score || (new Date(a.submitted_at) - new Date(a.started_at)) - (new Date(b.submitted_at) - new Date(b.started_at)));
  const hang = [...xepHang, ...de.subs.filter((s) => !s.submitted_at)];
  const tyLe = de.questions.map((q, i) => nop.filter((s) => s.answers?.[i] === q.a).length);
  const xuat = async () => {
    const X = await import('xlsx-js-style');
    const ws = X.utils.aoa_to_sheet([['STT', 'Họ tên', 'Điểm', 'Số câu đúng', 'Tổng số câu', 'Bắt đầu', 'Thời gian làm', 'Ghi chú'],
      ...hang.map((s, i) => [i + 1, s.name, s.submitted_at ? +s.score : '', s.correct ?? '', tong, gio(s.started_at), s.submitted_at ? phut(s.started_at, s.submitted_at) : '', !s.submitted_at ? 'Chưa nộp' : s.late ? 'Nộp trễ' : ''])]);
    ws['!cols'] = [6, 32, 8, 12, 12, 16, 14, 12].map((wch) => ({ wch }));
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Bảng điểm');
    X.writeFile(wb, `Bang diem ${de.title.replace(/[\\/:*?"<>|]/g, ' ')}.xlsx`);
  };

  const cauHoi = (
            <ol className="mt-4 divide-y divide-slate-100 border-t border-slate-200">
              {de.questions.map((q, i) => (
                <li key={i} className="px-4 py-5 text-sm md:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                    <p className="min-w-0 flex-1 basis-64 text-base font-bold text-slate-900">Câu {i + 1}. {q.q}</p>
                    {nop.length > 0 && <p className="shrink-0 pt-0.5 font-semibold text-slate-600">{tyLe[i]}/{nop.length} người đúng</p>}
                  </div>
                  <ul className="mt-3 grid gap-2 md:grid-cols-2">{q.o.map((o, k) => <li key={k} className={`flex gap-2 rounded-xl border px-3 py-2 ${k === q.a ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-900' : 'border-slate-200 text-slate-700'}`}><span className="font-bold">{'ABCDEFGH'[k]}.</span><span className="min-w-0 flex-1 break-words">{o}</span>{k === q.a && <Check className="mt-0.5 h-4 w-4 shrink-0" aria-label="Đáp án đúng" />}</li>)}</ul>
                </li>
              ))}
            </ol>
  );
  const baiCu = hang.length > 0 && (
    <div>
      <button type="button" onClick={xuat} className={`${PHU} mx-4 md:mx-6`}><Download className="h-4 w-4" />Xuất Excel</button>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums">
                  <thead><tr className="border-y border-slate-200 bg-slate-50 text-slate-600">{['Hạng', 'Họ tên', 'Điểm', 'Đúng', 'Thời gian', ''].map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-3 py-2.5 font-bold first:pl-4 md:first:pl-6">{h}</th>)}</tr></thead>
                  <tbody>
                    {hang.map((s, i) => (
                      <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                        <td className={`w-16 py-3 pl-4 pr-3 md:pl-6 ${s.submitted_at && i < 3 ? 'text-base font-black text-slate-900' : 'text-slate-600'}`}>{s.submitted_at ? i + 1 : ''}</td>
                        <td className="px-3 py-3 font-bold text-slate-900">{s.name}</td>
                        <td className="px-3 py-3">{s.submitted_at ? (
                          <span className="flex items-center gap-3"><span className="w-9 text-base font-black text-slate-900">{(+s.score).toLocaleString('vi-VN')}</span><span aria-hidden="true" className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 sm:block"><span className={`block h-full rounded-full ${mauDiem(+s.score)}`} style={{ width: `${s.score * 10}%` }} /></span></span>
                        ) : <span className="whitespace-nowrap font-semibold text-indigo-700">Đang làm</span>}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-700">{s.submitted_at ? `${s.correct}/${tong}` : ''}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-700">{s.submitted_at ? `${phut(s.started_at, s.submitted_at)}${s.late ? ' (trễ)' : ''}` : ''}</td>
                        <td className="px-3 py-1 text-right"><button type="button" aria-label={`Xóa bài của ${s.name}`} onClick={() => hoi(`Xóa bài làm của ${s.name}? Không khôi phục được.`, () => lam('exam_delete_sub', { p_id: s.id }), 'Xóa bài làm')} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
    </div>
  );
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <button type="button" onClick={onVe} className={VE}><ArrowLeft className="h-4 w-4" />Danh sách đề</button>
        <h1 className="mt-3 break-words text-2xl font-black text-slate-900 md:text-3xl">{tenDe(de.title)}</h1>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5"><ListChecks className="h-4 w-4" aria-hidden="true" />{tong} câu</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden="true" />Mỗi câu 20 giây</span>
        </p>
      </div>
      <Loi>{loi}</Loi>
      <DieuKhien code={code} ql={ql} cauHoi={cauHoi} baiCu={baiCu} />
    </div>
  );
}

export default function ExamView() {
  const ql = useQuanLy();
  const hoi = useStore((s) => s.openGlobalConfirm);
  const [man, setMan] = useState({ loai: 'ds' });
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState('');
  const tai = useCallback(() => ql('exam_list').then((d) => { setDs(d); setLoi(''); }, (e) => setLoi(e.message)), [ql]);
  useEffect(() => { if (man.loai === 'ds') tai(); }, [man, tai]);

  let than;
  if (man.loai === 'tao') than = <TaoDe kieu={man.kieu} onHuy={() => setMan({ loai: 'ds' })} onXong={(code) => setMan({ loai: 'de', code })} />;
  else if (man.loai === 'de') than = <ChiTiet code={man.code} onVe={() => setMan({ loai: 'ds' })} />;
  else {
    than = (
      <div className="mx-auto max-w-7xl space-y-6">
        <h1 className="text-2xl font-black text-slate-900 md:text-3xl">Đề thi</h1>
        <div className="grid gap-4 md:grid-cols-2">
          {[['noidung', FileText, 'Từ nội dung Word', 'Đưa bài học vào, chọn số câu và số đáp án.'], ['cauhoi', ListChecks, 'Từ file câu hỏi - đáp án', 'Đã có đề sẵn, đưa file vào là xong.']].map(([k, Icon, t, m]) => (
            <button key={k} type="button" onClick={() => setMan({ loai: 'tao', kieu: k })} className={`${KHUNG} flex items-center gap-4 text-left hover:border-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600`}>
              <span className="rounded-xl bg-indigo-50 p-3 text-indigo-700"><Icon className="h-6 w-6" aria-hidden="true" /></span>
              <span className="flex-1"><span className="block font-bold text-slate-900">{t}</span><span className="mt-0.5 block text-sm text-slate-600">{m}</span></span>
              <Plus className="h-5 w-5 text-slate-500" aria-hidden="true" />
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-600">Bấm vào một đề, rồi bấm <b>Xuất mã QR</b> để bật cửa sổ trình chiếu cho các đội quét vào phòng chờ.</p>
        <Loi>{loi}</Loi>
        {!loi && (ds === null ? <p className="text-sm text-slate-600">Đang tải danh sách đề...</p> : !ds.length ? (
          <div className="py-12 text-center text-sm text-slate-600"><FileQuestion className="mx-auto mb-3 h-8 w-8 text-slate-400" aria-hidden="true" />Chưa có đề nào. Chọn một trong hai cách ở trên để tạo đề đầu tiên.</div>
        ) : (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-3xl border border-slate-200 bg-white">
            {ds.map((d) => (
              <li key={d.code} className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 py-4 hover:bg-slate-50 md:flex-nowrap md:px-6">
                <button type="button" onClick={() => setMan({ loai: 'de', code: d.code })} className="min-w-0 flex-1 basis-full rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 md:basis-0">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="min-w-0 break-words text-base font-bold text-slate-900">{tenDe(d.title)}</span></span>
                  <span className="mt-1 block text-sm text-slate-600">{d.count} câu, tạo lúc {gio(d.created_at)}</span>
                </button>
                <button type="button" aria-label={`Xóa đề ${tenDe(d.title)}`} onClick={() => hoi(`Xóa đề "${tenDe(d.title)}" cùng ${d.done} bài đã nộp? Không khôi phục được.`, () => ql('exam_delete', { p_code: d.code }).then(tai, (e) => setLoi(e.message)), 'Xóa đề thi')} className="rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        ))}
      </div>
    );
  }
  return <div className="min-h-screen bg-slate-50 p-4 md:p-8">{than}</div>;
}
