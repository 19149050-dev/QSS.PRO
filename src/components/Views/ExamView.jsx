'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Copy, Download, FileQuestion, FileText, ListChecks, Maximize2, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { supabase } from '@/lib/supabase';
import { cauLenhAI, docFile, goi, linkThi, tachCau, taoCau, tron, tuVanBan } from '@/lib/exam';

const NUT = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';
const CHINH = `${NUT} bg-indigo-600 text-white hover:bg-indigo-700`;
const PHU = `${NUT} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const O = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200';
const KHUNG = 'rounded-2xl border border-slate-200 bg-white p-5';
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
  const [soPhut, setSoPhut] = useState(tuNoiDung ? '20' : '');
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
      setTitle((t) => t || f.name.replace(/\.[^.]+$/, ''));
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
    dat(ds, ds.length < +soCau ? `Chỉ tạo được ${ds.length}/${soCau} câu từ nội dung này. Hãy đọc lại trước khi giao đề.` : `Đã tạo ${ds.length} câu. Câu hỏi do máy ghép từ câu văn trong bài, hãy đọc lại trước khi giao đề.`);
  };
  const thieu = cau.findIndex((c) => c.a < 0 || !c.q.trim() || c.o.some((x) => !x.trim()));
  const luu = async () => {
    if (!title.trim()) { setLoi('Hãy nhập tên đề thi.'); return; }
    if (!trongKhoang(soPhut, 1, 600)) { setLoi('Hãy nhập thời gian làm bài, từ 1 đến 600 phút.'); return; }
    if (thieu >= 0) { setLoi(`Câu ${thieu + 1} còn thiếu nội dung hoặc đáp án đúng.`); document.getElementById(`cau-${thieu}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    setDangLuu(true); setLoi('');
    try {
      const code = await ql('exam_create', { p_title: title, p_minutes: +soPhut, p_questions: cau.map(({ q, o, a }) => ({ q: q.trim(), o: o.map((x) => x.trim()), a })) });
      await ql('exam_set_open', { p_code: code, p_open: false }).catch(() => {}); // đề mới nằm chờ, tới giờ mới mở
      onXong(code);
    } catch (e) { setLoi(e.message); setDangLuu(false); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <button type="button" onClick={onHuy} className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" />Danh sách đề</button>
      <h1 className="text-xl font-black text-slate-900">{tuNoiDung ? 'Tạo đề từ nội dung Word' : 'Tạo đề từ file câu hỏi - đáp án'}</h1>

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
            <div className="grid gap-4 sm:grid-cols-3">
              <So label="Số câu hỏi" value={soCau} onChange={setSoCau} min={1} max={200} />
              <So label="Số đáp án mỗi câu" value={soChon} onChange={setSoChon} min={2} max={6} />
              <So label="Thời gian (phút)" value={soPhut} onChange={setSoPhut} min={1} max={600} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!soOk} onClick={tuTao} className={CHINH}><Sparkles className="h-4 w-4" />Tự tạo nhanh</button>
              <button type="button" disabled={!soOk} onClick={() => setMoAI(!moAI)} aria-expanded={moAI} className={PHU}>Dùng ChatGPT để câu hỏi hay hơn</button>
            </div>
            {!soOk && <p className="text-sm text-slate-700">Số câu từ 1 đến 200, số đáp án từ 2 đến 6.</p>}
            {moAI && soOk && (
              <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
                <p><b>1.</b> Chép câu lệnh, dán vào ChatGPT hoặc Claude và đính kèm chính file Word này.</p>
                <button type="button" onClick={() => navigator.clipboard.writeText(cauLenhAI(+soCau, +soChon)).then(() => setBao('Đã chép câu lệnh.'), () => setLoi('Trình duyệt không cho chép.'))} className={PHU}><Copy className="h-4 w-4" />Chép câu lệnh</button>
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
            <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
              <label className="block text-sm font-bold text-slate-700">Tên đề thi
                <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={`${O} mt-1.5 font-normal`} />
              </label>
              <So label={tuNoiDung ? 'Thời gian (phút)' : 'Làm trong bao nhiêu phút?'} value={soPhut} onChange={setSoPhut} min={1} max={600} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={luu} disabled={dangLuu} className={CHINH}>{dangLuu ? 'Đang lưu...' : `Lưu đề ${cau.length} câu`}</button>
              <button type="button" onClick={() => setCau(cau.map((c) => { const t = tron(c.o.map((o, i) => [o, i === c.a])); return { ...c, o: t.map((x) => x[0]), a: t.findIndex((x) => x[1]) }; }))} className={PHU}>Trộn vị trí đáp án</button>
            </div>
            <p className="mt-3 text-sm text-slate-600">Đề được lưu sẵn, chưa ai vào thi được. Tới giờ, bấm “Mở thi” để hiện mã QR.</p>
          </section>
          <SuaCau cau={cau} setCau={setCau} />
        </>
      )}
    </div>
  );
}

function ChiTiet({ code, moNgay, onVe }) {
  const ql = useQuanLy();
  const hoi = useStore((s) => s.openGlobalConfirm);
  const [de, setDe] = useState(null);
  const [loi, setLoi] = useState('');
  const [qr, setQr] = useState('');
  const [to, setTo] = useState(false);
  const [xem, setXem] = useState('diem');
  const [chep, setChep] = useState(false);
  const link = linkThi(code);

  const tai = useCallback(async () => {
    try { const d = await ql('exam_detail', { p_code: code }); if (!d) throw new Error('Không tìm thấy đề này.'); setDe(d); setLoi(''); } catch (e) { setLoi(e.message); }
  }, [ql, code]);
  useEffect(() => { tai(); const t = setInterval(() => { if (!document.hidden) tai(); }, 4000); return () => clearInterval(t); }, [tai]);
  useEffect(() => { QRCode.toDataURL(link, { width: 900, margin: 2 }).then(setQr); }, [link]);
  useEffect(() => { if (!to) return undefined; const f = (e) => e.key === 'Escape' && setTo(false); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [to]);

  const lam = async (ham, them) => { try { await ql(ham, them); await tai(); return true; } catch (e) { setLoi(e.message); return false; } };
  const moThi = async () => { if (await lam('exam_set_open', { p_code: code, p_open: true })) setTo(true); };
  const daMo = useRef(false);
  useEffect(() => { if (moNgay && !daMo.current) { daMo.current = true; moThi(); } }); // bấm "Mở thi" từ danh sách
  if (!de) return <div className="mx-auto max-w-5xl space-y-4"><button type="button" onClick={onVe} className={PHU}><ArrowLeft className="h-4 w-4" />Danh sách đề</button>{loi ? <Loi>{loi}</Loi> : <p className="text-sm text-slate-600">Đang tải đề...</p>}</div>;

  const nop = de.subs.filter((s) => s.submitted_at), tong = de.questions.length;
  const xepHang = [...nop].sort((a, b) => b.score - a.score || (new Date(a.submitted_at) - new Date(a.started_at)) - (new Date(b.submitted_at) - new Date(b.started_at)));
  const hang = [...xepHang, ...de.subs.filter((s) => !s.submitted_at)];
  const tb = nop.length ? (nop.reduce((t, s) => t + +s.score, 0) / nop.length).toFixed(2) : '-';
  const tyLe = de.questions.map((q, i) => nop.filter((s) => s.answers?.[i] === q.a).length);
  const xuat = async () => {
    const X = await import('xlsx-js-style');
    const ws = X.utils.aoa_to_sheet([['STT', 'Họ tên', 'Điểm', 'Số câu đúng', 'Tổng số câu', 'Bắt đầu', 'Thời gian làm', 'Ghi chú'],
      ...hang.map((s, i) => [i + 1, s.name, s.submitted_at ? +s.score : '', s.correct ?? '', tong, gio(s.started_at), s.submitted_at ? phut(s.started_at, s.submitted_at) : '', !s.submitted_at ? 'Chưa nộp' : s.late ? 'Nộp trễ' : ''])]);
    ws['!cols'] = [6, 32, 8, 12, 12, 16, 14, 12].map((wch) => ({ wch }));
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Bảng điểm');
    X.writeFile(wb, `Bang diem ${de.title.replace(/[\\/:*?"<>|]/g, ' ')}.xlsx`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <button type="button" onClick={onVe} className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" />Danh sách đề</button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">{de.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{tong} câu, {de.minutes} phút, {trangThai(de.is_open, de.subs.length)}</p>
        </div>
        {de.is_open && <button type="button" onClick={() => lam('exam_set_open', { p_code: code, p_open: false })} className={PHU}>Đóng đề</button>}
      </div>
      <Loi>{loi}</Loi>

      <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
        <section className={`${KHUNG} h-fit text-center`}>
          {qr && de.is_open ? <img src={qr} alt={`Mã QR mở đề ${code}`} className="mx-auto w-full max-w-[14rem]" />
            : <p className="mx-auto flex aspect-square w-full max-w-[14rem] items-center rounded-xl bg-slate-100 p-5 text-sm text-slate-700">{hang.length ? 'Đề đã đóng. Mở lại thì mã QR cũ vẫn dùng được.' : 'Đề đã lưu sẵn. Tới giờ, bấm nút bên dưới để hiện mã QR.'}</p>}
          <p className="mt-2 text-2xl font-black tracking-widest text-slate-900">{code}</p>
          <p className="mt-1 break-all text-xs text-slate-600">{link}</p>
          <div className="mt-4 grid gap-2">
            <button type="button" onClick={de.is_open ? () => setTo(true) : moThi} className={CHINH}><Maximize2 className="h-4 w-4" />{de.is_open ? 'Chiếu mã QR' : 'Mở thi và chiếu QR'}</button>
            <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => { setChep(true); setTimeout(() => setChep(false), 2000); }, () => setLoi('Trình duyệt không cho chép.'))} className={PHU}><Copy className="h-4 w-4" />{chep ? 'Đã chép' : 'Chép link'}</button>
          </div>
        </section>

        <section className={`${KHUNG} min-w-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {[['diem', 'Bảng điểm'], ['cau', 'Câu hỏi']].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={xem === k} onClick={() => setXem(k)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${xem === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{l}</button>
              ))}
            </div>
            {xem === 'diem' && <button type="button" onClick={xuat} disabled={!hang.length} className={PHU}><Download className="h-4 w-4" />Xuất Excel</button>}
          </div>
          {xem === 'diem' ? (
            <>
              <p className="mt-4 text-sm text-slate-700" aria-live="polite">Đã nộp <b>{nop.length}</b>, đang làm <b>{de.subs.length - nop.length}</b>, điểm trung bình <b>{tb}</b></p>
              {!hang.length ? <p className="py-12 text-center text-sm text-slate-600">Chưa có ai vào thi. Điểm sẽ tự hiện ở đây khi học viên nộp bài.</p> : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm tabular-nums">
                    <thead><tr className="border-b border-slate-200 text-slate-600">{['#', 'Họ tên', 'Điểm', 'Đúng', 'Thời gian', ''].map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-2 py-2 font-bold">{h}</th>)}</tr></thead>
                    <tbody>
                      {hang.map((s, i) => (
                        <tr key={s.id} className="border-b border-slate-100">
                          <td className="px-2 py-2.5 text-slate-600">{i + 1}</td>
                          <td className="px-2 py-2.5 font-bold text-slate-900">{s.name}</td>
                          <td className="px-2 py-2.5 text-base font-black text-slate-900">{s.submitted_at ? +s.score : ''}</td>
                          <td className="whitespace-nowrap px-2 py-2.5 text-slate-700">{s.submitted_at ? `${s.correct}/${tong}` : ''}</td>
                          <td className="whitespace-nowrap px-2 py-2.5 text-slate-700">{!s.submitted_at ? 'Đang làm' : `${phut(s.started_at, s.submitted_at)}${s.late ? ' (trễ)' : ''}`}</td>
                          <td className="px-2 py-1 text-right"><button type="button" aria-label={`Xóa bài của ${s.name}`} onClick={() => hoi(`Xóa bài làm của ${s.name}? Không khôi phục được.`, () => lam('exam_delete_sub', { p_id: s.id }), 'Xóa bài làm')} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <ol className="mt-4 space-y-5">
              {de.questions.map((q, i) => (
                <li key={i} className="text-sm">
                  <p className="font-bold text-slate-900">Câu {i + 1}. {q.q}</p>
                  <ul className="mt-1.5 space-y-1">{q.o.map((o, k) => <li key={k} className={`rounded-lg px-3 py-1.5 ${k === q.a ? 'bg-emerald-50 font-bold text-emerald-900' : 'text-slate-700'}`}>{'ABCDEFGH'[k]}. {o}</li>)}</ul>
                  {nop.length > 0 && <p className="mt-1 text-xs text-slate-600">{tyLe[i]}/{nop.length} người làm đúng</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {to && (
        <div role="dialog" aria-modal="true" aria-label="Mã QR vào thi" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-white p-6 text-center">
          <button type="button" autoFocus onClick={() => setTo(false)} aria-label="Đóng" className="absolute right-5 top-5 rounded-xl p-3 text-slate-600 hover:bg-slate-100"><X className="h-7 w-7" /></button>
          <h2 className="text-3xl font-black text-slate-900">{de.title}</h2>
          <p className="text-lg text-slate-700">{tong} câu, {de.minutes} phút. Quét mã, điền họ tên rồi làm bài.</p>
          <img src={qr || undefined} alt={`Mã QR mở đề ${code}`} className="max-h-[62vh] w-auto" />
          <p className="break-all text-xl font-bold text-slate-900">{link}</p>
          <p className="text-lg text-slate-700" aria-live="polite">Đã vào thi {de.subs.length}, đã nộp {nop.length}</p>
        </div>
      )}
    </div>
  );
}

const trangThai = (mo, soBai) => (mo ? 'đang mở' : soBai ? 'đã đóng' : 'chưa mở');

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
  else if (man.loai === 'de') than = <ChiTiet code={man.code} moNgay={man.moNgay} onVe={() => setMan({ loai: 'ds' })} />;
  else {
    than = (
      <div className="mx-auto max-w-5xl space-y-6">
        <h1 className="text-xl font-black text-slate-900">Đề thi</h1>
        <div className="grid gap-4 md:grid-cols-2">
          {[['noidung', FileText, 'Từ nội dung Word', 'Đưa bài học vào, chọn số câu, số đáp án và số phút.'], ['cauhoi', ListChecks, 'Từ file câu hỏi - đáp án', 'Đã có đề sẵn, chỉ cần chọn số phút.']].map(([k, Icon, t, m]) => (
            <button key={k} type="button" onClick={() => setMan({ loai: 'tao', kieu: k })} className={`${KHUNG} flex items-center gap-4 text-left hover:border-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600`}>
              <span className="rounded-xl bg-indigo-50 p-3 text-indigo-700"><Icon className="h-6 w-6" aria-hidden="true" /></span>
              <span className="flex-1"><span className="block font-bold text-slate-900">{t}</span><span className="mt-0.5 block text-sm text-slate-600">{m}</span></span>
              <Plus className="h-5 w-5 text-slate-500" aria-hidden="true" />
            </button>
          ))}
        </div>
        <Loi>{loi}</Loi>
        {!loi && (ds === null ? <p className="text-sm text-slate-600">Đang tải danh sách đề...</p> : !ds.length ? (
          <div className="py-12 text-center text-sm text-slate-600"><FileQuestion className="mx-auto mb-3 h-8 w-8 text-slate-400" aria-hidden="true" />Chưa có đề nào. Chọn một trong hai cách ở trên để tạo đề đầu tiên.</div>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {ds.map((d) => (
              <li key={d.code} className="flex items-center gap-2 pr-3">
                <button type="button" onClick={() => setMan({ loai: 'de', code: d.code })} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 text-left hover:bg-slate-50">
                  <span className="min-w-0"><span className="block truncate font-bold text-slate-900">{d.title}</span><span className="text-sm text-slate-600">{d.count} câu, {d.minutes} phút, tạo lúc {gio(d.created_at)}</span></span>
                  <span className="text-sm font-bold text-slate-700">{trangThai(d.is_open, d.done)}{d.done ? `, ${d.done} bài nộp` : ''}</span>
                </button>
                <button type="button" onClick={() => setMan({ loai: 'de', code: d.code, moNgay: true })} className={`${CHINH} shrink-0`}><Maximize2 className="h-4 w-4" aria-hidden="true" />{d.is_open ? 'Hiện QR' : 'Mở thi'}</button>
                <button type="button" aria-label={`Xóa đề ${d.title}`} onClick={() => hoi(`Xóa đề "${d.title}" cùng ${d.done} bài đã nộp? Không khôi phục được.`, () => ql('exam_delete', { p_code: d.code }).then(tai, (e) => setLoi(e.message)), 'Xóa đề thi')} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        ))}
      </div>
    );
  }
  return <div className="p-4 md:p-8">{than}</div>;
}
