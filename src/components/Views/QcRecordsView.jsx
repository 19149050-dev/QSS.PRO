'use client';

// Hồ sơ QC Vật liệu / Hồ sơ QC Chất lượng — dựng lại theo file Google Sheet nghiệm thu.
// kind = 'material' (Đầu vào Vật liệu + PYC/BBNT/Kiểm tra VL) | 'quality' (Đầu vào + PYC/BBNT/Mastic/Sơn lót/Sơn phủ)
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createPortal } from 'react-dom';
import { useStore, useAllowedProjects } from '@/store/useStore';
import { supabase } from '@/lib/supabase';
import {
  ClipboardCheck, PackageCheck, Plus, Trash2, Printer, Settings2, Table2, ChevronLeft, ChevronRight,
  Loader2, CheckCircle2, AlertTriangle, Search, FileText, Upload, X, Paperclip, ExternalLink, Files
} from 'lucide-react';
import {
  DEFAULT_SETTINGS, SETTINGS_FIELDS, LIST_DEFS, MATERIAL_COLUMNS, QUALITY_COLUMNS, FORM_TABS,
  mergeLists, computeRows, newRow, fmtDMY, addDays, groupMembers, groupFormIds, groupFormRow
} from '@/components/qc/qcConfig';
import SunsetRecords from '@/components/qc/SunsetRecords';
import { SUNSET, sunsetSettings, sunsetLists, sunsetFields, sunsetLabel } from '@/components/qc/sunset';
import ScopeWorkspace from '@/components/qc/ScopeWorkspace';
import { defaultScope, recordScopeMode, scopeKey } from '@/components/qc/scopeGeometry';
import QcForm, { QC_FORM_CSS, formPageCount } from '@/components/qc/QcForms';
import { planFilesFor, planPages, planOverlayHtml, planPrintHtml, zonesSvg, PLAN_PRINT_CSS } from '@/components/qc/floorPlans';

const TABLE = 'qc_sheets';

const META = {
  material: { title: 'HỒ SƠ QC VẬT LIỆU', hint: 'Nghiệm thu vật liệu đầu vào: phiếu yêu cầu, biên bản nghiệm thu, biên bản kiểm tra', icon: PackageCheck, inputLabel: 'Đầu vào Vật liệu', columns: MATERIAL_COLUMNS, mainField: 'tenVatLieu' },
  quality: { title: 'HỒ SƠ QC CHẤT LƯỢNG', hint: 'Nghiệm thu công việc: phiếu yêu cầu, biên bản nghiệm thu, biên bản kiểm tra từng lớp sơn', icon: ClipboardCheck, inputLabel: 'Đầu vào', columns: QUALITY_COLUMNS, mainField: 'tenCongViec' }
};

const safeSeg = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'x';

// Ô nhiều dòng tự giãn theo nội dung (kể cả khi chữ tự xuống dòng) để luôn hiện đủ, không bị cắt
function AutoTextarea({ value, className, ...props }) {
  const ref = useRef(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    // chỉnh lại khi độ rộng cột thay đổi (đổi cỡ cửa sổ)
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return <textarea ref={ref} rows={1} value={value} className={`${className} resize-none overflow-hidden block`} {...props} />;
}

function BlocksCell({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const selected = String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const toggle = (code) => onChange(
    (selected.includes(code) ? selected.filter((s) => s !== code) : [...selected, code]).join(', ')
  );
  return <div ref={root} className="relative min-w-0">
    <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} title={selected.join(', ') || 'Chọn khối'}
      className="w-full min-h-7 px-1.5 text-left text-[12px] bg-transparent hover:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 rounded flex items-center justify-between gap-1">
      <span className="truncate">{selected.join(', ') || 'Chọn khối'}</span><span aria-hidden="true">▾</span>
    </button>
    {open && <div className="absolute z-50 top-full left-0 mt-1 min-w-32 max-h-64 overflow-y-auto rounded-md border border-slate-300 bg-white shadow-lg py-1">
      {options.map((o) => <label key={o.code} className="flex items-center gap-2 px-2 py-1 text-xs cursor-pointer hover:bg-indigo-50 whitespace-nowrap">
        <input type="checkbox" checked={selected.includes(o.code)} onChange={() => toggle(o.code)} />{o.code}
      </label>)}
    </div>}
  </div>;
}

const SLIP_FIELD_LABELS = {
  kichThuocSoLuong: 'Kích thước - Số lượng',
  ngayGiaoHang: 'Ngày giao hàng',
  soKQTN: 'Số KQTN',
  ngayKQTN: 'Ngày KQTN'
};
const SLIP_COL_LABELS = { phieuDat: 'Phiếu đặt hàng', phieuTN: 'Phiếu thí nghiệm', phieuNhan: 'Phiếu nhận hàng' };

// Cửa sổ xem ảnh / PDF ngay trong trang (có chuyển qua lại, mở tab mới, thêm / gỡ file)
function FileViewer({ files, index, setIndex, title, onClose, onAdd, onRemove, busy }) {
  const f = files[index];
  const isPdf = f.type === 'application/pdf' || /\.pdf($|\?)/i.test(f.name || f.url || '');
  const [pdfUrl, setPdfUrl] = useState(null);
  const [zoom, setZoom] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    setZoom(false);
    setErr('');
    setPdfUrl(null);
    setConfirmDel(false);
    if (!isPdf) return undefined;
    // PDF tải về dạng blob rồi mới nhúng, tránh bị chặn nhúng trực tiếp từ kho lưu trữ
    let stop = false;
    let obj = null;
    fetch(f.url)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); })
      .then((b) => { if (stop) return; obj = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); setPdfUrl(obj); })
      .catch((e) => { if (!stop) setErr(String(e?.message || e)); });
    return () => { stop = true; if (obj) URL.revokeObjectURL(obj); };
  }, [f.url, isPdf]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) setIndex(index - 1);
      if (e.key === 'ArrowRight' && index < files.length - 1) setIndex(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, files.length]);

  const iconBtn = 'inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/10 text-white hover:bg-white/20 disabled:opacity-40';
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex flex-col bg-slate-900/85 backdrop-blur-sm" onClick={onClose}>
      <div className="flex items-center gap-2 px-4 py-2.5 text-white" onClick={(e) => e.stopPropagation()}>
        <FileText className="w-5 h-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate" title={f.name}>{f.name}</div>
          <div className="text-xs text-slate-300">{title} · {index + 1}/{files.length}</div>
        </div>
        {files.length > 1 && (
          <>
            <button type="button" className={iconBtn} disabled={index <= 0} onClick={() => setIndex(index - 1)} title="File trước (←)"><ChevronLeft className="w-5 h-5" /></button>
            <button type="button" className={iconBtn} disabled={index >= files.length - 1} onClick={() => setIndex(index + 1)} title="File sau (→)"><ChevronRight className="w-5 h-5" /></button>
          </>
        )}
        <a href={f.url} target="_blank" rel="noopener noreferrer" className={iconBtn} title="Mở trong tab mới"><ExternalLink className="w-4 h-4" /></a>
        <button type="button" className={iconBtn} disabled={busy} onClick={onAdd} title="Thêm file"><Upload className="w-4 h-4" /></button>
        <button
          type="button"
          onClick={() => (confirmDel ? onRemove(f) : setConfirmDel(true))}
          className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-sm font-semibold ${confirmDel ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-white/10 text-white hover:bg-white/20'}`}
          title="Gỡ file này"
        >
          <Trash2 className="w-4 h-4" />{confirmDel ? 'Bấm lần nữa để gỡ' : 'Gỡ'}
        </button>
        <button type="button" className={iconBtn} onClick={onClose} title="Đóng (Esc)"><X className="w-5 h-5" /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-3" onClick={onClose}>
        {isPdf ? (
          pdfUrl ? (
            <iframe title={f.name} src={pdfUrl} className="w-full h-full max-w-5xl bg-white rounded-lg" onClick={(e) => e.stopPropagation()} />
          ) : err ? (
            <div className="text-white text-sm" onClick={(e) => e.stopPropagation()}>Không mở được PDF: {err}. <a className="underline" href={f.url} target="_blank" rel="noopener noreferrer">Mở trong tab mới</a></div>
          ) : (
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          )
        ) : (
          <div className="max-w-full max-h-full overflow-auto" onClick={(e) => e.stopPropagation()}>
            <img
              src={f.url}
              alt={f.name}
              onClick={() => setZoom((z) => !z)}
              className={zoom ? 'max-w-none cursor-zoom-out' : 'max-w-full max-h-[calc(100vh-110px)] object-contain cursor-zoom-in'}
            />
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// Ô đính kèm file (ảnh / PDF) cho từng dòng — chỉ hiện biểu tượng; bấm là xem ngay ảnh / PDF
function FilesCell({ files = [], folder, onChange, title = 'Phiếu' }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [viewIdx, setViewIdx] = useState(null); // đang xem file thứ mấy (null = không mở)

  const pick = async (e) => {
    const list = Array.from(e.target.files || []);
    e.target.value = '';
    if (!list.length) return;
    setBusy(true);
    const added = [];
    try {
      for (const f of list) {
        if (!(f.type.startsWith('image/') || f.type === 'application/pdf')) { alert(`"${f.name}" không phải ảnh hoặc PDF.`); continue; }
        if (f.size > 20 * 1024 * 1024) { alert(`"${f.name}" vượt quá 20MB.`); continue; }
        const ext = (f.name.split('.').pop() || 'bin').toLowerCase();
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage.from('project-notes').upload(path, f, { contentType: f.type });
        if (error) throw error;
        const { data } = supabase.storage.from('project-notes').getPublicUrl(path);
        added.push({ name: f.name, url: data.publicUrl, path, type: f.type });
      }
    } catch (err) {
      console.error('Lỗi tải phiếu:', err);
      const msg = String(err?.message || err);
      alert(/bucket not found/i.test(msg) ? 'Chưa có bucket "project-notes" trên Supabase. Chạy file supabase/create_project_notes_bucket.sql.' : `Không tải được file: ${msg}`);
    } finally {
      setBusy(false);
    }
    if (added.length) onChange([...files, ...added]);
  };

  const remove = (f) => {
    supabase.storage.from('project-notes').remove([f.path]).catch(console.error);
    const next = files.filter((x) => x.path !== f.path);
    onChange(next);
    if (!next.length) setViewIdx(null);
    else setViewIdx((i) => Math.min(i ?? 0, next.length - 1));
  };

  return (
    <div className="flex items-center justify-center py-1.5">
      <input ref={inputRef} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={pick} />
      <button
        type="button"
        disabled={busy}
        title={files.length ? `${title}: ${files.length} file — bấm để xem` : `Thêm ${title.toLowerCase()}`}
        onClick={() => (files.length ? setViewIdx(0) : inputRef.current?.click())}
        className={`relative inline-flex items-center justify-center w-8 h-8 rounded-lg transition ${files.length ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'}`}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : files.length ? <Paperclip className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
        {files.length > 0 && !busy && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold leading-4 text-center">{files.length}</span>
        )}
      </button>
      {viewIdx !== null && files[viewIdx] && (
        <FileViewer
          files={files}
          index={viewIdx}
          setIndex={setViewIdx}
          title={title}
          busy={busy}
          onClose={() => setViewIdx(null)}
          onAdd={() => inputRef.current?.click()}
          onRemove={remove}
        />
      )}
    </div>
  );
}

// Bảng luôn có sẵn nhiều dòng trống để kéo đầy màn hình; gần hết thì tự thêm
const MIN_ROWS = 60;
const EXTEND_ROWS = 10;
const rowHasData = (r) => Object.keys(r).some((k) => {
  if (['id', 'khoi', 'tang', 'boMon', 'batDau', 'ketThuc', 'soKQTN', 'truc', 'checks'].includes(k)) return false;
  const v = r[k];
  return Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '';
});

const isHsqcTabId = (t) => t === 'hsqc';

// Các trang của một file mặt bằng (hiện trong tab HSQC, sau các phiếu)
// Ô ngày luôn hiện dd/mm/yyyy (ô type="date" của trình duyệt hiện theo ngôn ngữ máy nên thành mm/dd/yyyy)
const isoToVn = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
function DateCell({ value, onChange, className }) {
  const [text, setText] = useState(isoToVn(value));
  const pick = useRef(null);
  useEffect(() => { setText(isoToVn(value)); }, [value]);
  const commit = () => {
    const t = text.trim();
    if (!t) { if (value) onChange(''); return; }
    const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(t);
    const d = m && new Date(+m[3], +m[2] - 1, +m[1]);
    if (m && d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1]) {
      const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      if (iso !== value) onChange(iso);
      setText(isoToVn(iso));
    } else setText(isoToVn(value)); // gõ sai thì trả về ngày cũ
  };
  return (
    <div className="relative">
      <input type="text" inputMode="numeric" placeholder="dd/mm/yyyy" className={`${className} pr-6`} value={text}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      <input ref={pick} type="date" tabIndex={-1} className="absolute right-0 top-0 h-full w-6 opacity-0 cursor-pointer" value={value || ''} onChange={(e) => onChange(e.target.value)} />
      <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">📅</span>
    </div>
  );
}

// Nút "Phiếu": gộp các tab PYC / BBNT / mastic / sơn... thành một menu, bấm mới xổ ra
function FormsMenu({ items, tab, onPick }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const btn = useRef(null);
  const current = items.find((f) => f.id === tab);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open]);
  const toggle = () => {
    if (!open && btn.current) { const r = btn.current.getBoundingClientRect(); setPos({ left: r.left, top: r.bottom + 2 }); }
    setOpen((v) => !v);
  };
  return (
    <>
      <button ref={btn} type="button" onClick={toggle}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-t-lg border border-b-0 whitespace-nowrap transition ${current ? 'bg-white text-indigo-700 border-slate-200 -mb-px' : 'bg-transparent text-slate-500 border-transparent hover:text-slate-700 hover:bg-slate-100'}`}>
        <FileText className="w-4 h-4" />{current ? current.label : 'Phiếu'}<ChevronRight className={`w-3.5 h-3.5 transition ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
          <div className="fixed z-[61] min-w-[200px] rounded-xl border border-slate-200 bg-white py-1 shadow-xl" style={{ left: pos.left, top: pos.top }}>
            {items.map((f) => (
              <button key={f.id} type="button" onClick={() => { onPick(f.id); setOpen(false); }}
                className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm font-semibold hover:bg-slate-50 ${tab === f.id ? 'text-indigo-700 bg-indigo-50' : 'text-slate-600'}`}>
                <FileText className="w-4 h-4" />{f.label}
              </button>
            ))}
          </div>
        </>,
        document.body
      )}
    </>
  );
}

// Khoanh phạm vi trên mặt bằng: bấm các điểm để tạo vùng, mỗi mặt bằng khoanh riêng cho tường và trần
function ZoneEditor({ plan, onSave, onClose }) {
  const file = (plan.files || [])[0];
  const [pg, setPg] = useState(null);
  const [err, setErr] = useState('');
  const [loai, setLoai] = useState('tuong');
  const [zones, setZones] = useState({ tuong: [], tran: [], ...(plan.zones || {}) });
  const [cur, setCur] = useState([]);
  useEffect(() => {
    if (!file) { setErr('Mục này chưa có file mặt bằng.'); return; }
    planPages(file).then((p) => setPg(p[0])).catch((e) => setErr(e.message || 'Không mở được mặt bằng'));
  }, [file]);
  const click = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setCur((c) => [...c, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]]);
  };
  const finish = () => { if (cur.length > 2) { setZones((z) => ({ ...z, [loai]: [...(z[loai] || []), cur] })); setCur([]); } };
  const label = loai === 'tuong' ? 'Tường' : 'Trần';
  const btn = 'px-3 py-1.5 rounded-lg text-sm font-semibold border';
  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[1500px] max-h-full flex flex-col">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200">
          <b className="text-slate-800 mr-2">Khoanh phạm vi — {plan.khoi || 'Mọi khối'}</b>
          {[['tuong', 'Tường'], ['tran', 'Trần']].map(([k, t]) => (
            <button key={k} type="button" onClick={() => { setLoai(k); setCur([]); }} className={`${btn} ${loai === k ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'}`}>{t} ({(zones[k] || []).length} vùng)</button>
          ))}
          <span className="text-xs text-slate-500 ml-2">Bấm các điểm quanh vùng cần tô, rồi bấm "Xong vùng".</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" onClick={() => setCur((c) => c.slice(0, -1))} disabled={!cur.length} className={`${btn} bg-white text-slate-600 border-slate-200 disabled:opacity-40`}>Bỏ điểm cuối</button>
            <button type="button" onClick={finish} disabled={cur.length < 3} className={`${btn} bg-emerald-600 text-white border-emerald-600 disabled:opacity-40`}>Xong vùng</button>
            <button type="button" onClick={() => setZones((z) => ({ ...z, [loai]: (z[loai] || []).slice(0, -1) }))} disabled={!(zones[loai] || []).length} className={`${btn} bg-white text-slate-600 border-slate-200 disabled:opacity-40`}>Xóa vùng cuối</button>
            <button type="button" onClick={() => { setZones((z) => ({ ...z, [loai]: [] })); setCur([]); }} className={`${btn} bg-white text-red-600 border-red-200`}>Xóa hết {label.toLowerCase()}</button>
            <button type="button" onClick={() => { onSave(zones); onClose(); }} className={`${btn} bg-indigo-600 text-white border-indigo-600`}>Lưu</button>
            <button type="button" onClick={onClose} className={`${btn} bg-white text-slate-600 border-slate-200`}>Đóng</button>
          </div>
        </div>
        <div className="overflow-auto p-3 bg-slate-100">
          {err ? <div className="text-red-600 text-sm">{err}</div> : !pg ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" /> : (
            <div className="qcf-pw bg-white mx-auto cursor-crosshair select-none" style={{ width: 1300, maxWidth: '100%', aspectRatio: `${pg.W} / ${pg.H}` }} onClick={click}>
              <img src={pg.src} alt="" draggable={false} />
              <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: zonesSvg(pg, zones[loai]) }} />
              <svg className="qcf-zone" viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ pointerEvents: 'none' }}>
                {cur.length > 1 && <polyline points={cur.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')} fill="rgba(255,0,0,0.12)" stroke="#ff0000" strokeWidth="3" vectorEffect="non-scaling-stroke" />}
                {cur.map(([x, y], i) => <circle key={i} cx={x * 1000} cy={y * 1000} r="4" fill="#ff0000" vectorEffect="non-scaling-stroke" />)}
              </svg>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

function PlanPages({ file, info }) {
  const [pages, setPages] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stop = false;
    setPages(null);
    setError('');
    planPages(file).then((p) => { if (!stop) setPages(p); }).catch((e) => { if (!stop) setError(String(e?.message || e)); });
    return () => { stop = true; };
  }, [file.url]);
  return (
    <div className="w-full flex flex-col items-center">
      <div className="mb-1.5 text-xs font-bold text-slate-500">Mặt bằng phạm vi — {file.name}</div>
      {error ? <div className="text-sm text-red-600">Không mở được mặt bằng: {error}</div>
        : !pages ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        : pages.map((pg, i) => (
          <div key={i} className="qcf-pw shadow-lg border border-slate-200 bg-white mb-3" style={{ width: pg.landscape ? '11.69in' : '8.2677in', maxWidth: '100%', aspectRatio: pg.W && pg.H ? `${pg.W} / ${pg.H}` : undefined }}>
            <img src={pg.src} alt={`${file.name} trang ${i + 1}`} />
            <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: planOverlayHtml(pg, info, file.zones) }} />
          </div>
        ))}
      <style>{PLAN_PRINT_CSS}</style>
    </div>
  );
}
const blankRows = (kind, n) => Array.from({ length: n }, () => newRow(kind));
const sunsetFaces = [
  ['D', 'trục 2-10/D'],
  ['A', 'trục 1-10/A'],
  ['1', 'trục A-D/1'],
  ['10', 'trục B-D/10']
];
const sunsetInputRows = () => Array.from({ length: 8 }, (_, i) => i + 3).flatMap((floor) => [
  ['Bả bột lớp 1', 'mastic1'],
  ['Bả bột lớp 2', 'mastic2'],
  ['Sơn lót', 'sonLot']
].map(([work, layer]) => ({
  id: `sunset-47-${floor}-${layer}`,
  khoi: '4.7', tang: String(floor).padStart(2, '0'), boMon: 'AR',
  tenCongViec: `${work} mặt ngoài tầng ${floor} ${sunsetFaces.map(([, axis]) => axis).join('; ')} SUNSET TOWN 4.7`,
  cauKien: '', truc: '', ngayNghiemThu: '', ngayGiaoHoSo: '', batDau: '', ketThuc: '',
  bce: 'La Trang Thái Dương', daiDienGiaoThau: 'Vũ Hồng An', daiDienQLDA: 'Ngô Quang Lập',
  tvgs: 'Ban quản lí Dự án Phú Quốc', ipc: 'IPC01',
  ngayGiaoBCE: '', tinhTrang: 'Chưa ký', ngayGiaoIDCo: '', ghiChu: '', nhatKy: '',
  listed: true, sample: false, paint: true
})));
const isOldSunsetTest = (rows) => {
  const work = rows.filter((row) => String(row.tenCongViec || '').trim());
  return work.length === 1 &&
    /bả bột lớp 1 mặt ngoài tầng 3\s*-\s*tầng 10/i.test(work[0].tenCongViec);
};
const sunsetRows = (rows) => rows.map((row) => ({
  ...Object.fromEntries(Object.entries(row).map(([key, value]) => [key, typeof value === 'string' ? value.replace(/Khu\s+Villa/gi, 'Block 4.7').replace(/Villa/gi, 'Block 4.7') : value])),
  bce: !row.bce || /công ty|phúc khang/i.test(row.bce) ? 'La Trang Thái Dương' : row.bce,
  daiDienGiaoThau: row.daiDienGiaoThau || 'Vũ Hồng An',
  daiDienQLDA: row.daiDienQLDA || 'Ngô Quang Lập',
  ipc: String(row.ipc ?? '').trim() === '4.7' ? 'IPC01' : row.ipc,
  ghiChu: /^Bản gốc\s*$/i.test(row.ghiChu || '') ? '' : row.ghiChu
}));

export default function QcRecordsView({ kind = 'material' }) {
  const meta = META[kind];
  const { activeProject, setActiveProject, openGlobalConfirm } = useStore();

  const isQcProject = (name) => String(name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().includes('khu 5 dinh hoa');
  const projects = useAllowedProjects().filter((p) => isQcProject(p.name) || (kind === 'quality' && p.name === SUNSET));
  const selectedProject = (activeProject && projects.some((p) => p.name === activeProject)) ? activeProject : projects.find(p=>isQcProject(p.name))?.name || projects[0]?.name || '';

  return <ProjectRecords key={JSON.stringify([kind,selectedProject])} {...{kind,meta,selectedProject,projects,setActiveProject,openGlobalConfirm}} />;
}

function ProjectRecords({kind,meta,selectedProject,projects,setActiveProject,openGlobalConfirm}) {
  const sunset = selectedProject === SUNSET;
  const defaults = sunset ? sunsetSettings : DEFAULT_SETTINGS;
  const [tab, setTab] = useState('input');
  const [rows, setRows] = useState([]);
  const [settings, setSettings] = useState(defaults);
  const [listsRaw, setListsRaw] = useState({});
  const [plans, setPlans] = useState([]); // mặt bằng phạm vi (hồ sơ chất lượng)
  const [scopeOpen, setScopeOpen] = useState(false);
  const [zonePlanId, setZonePlanId] = useState(null); // mặt bằng đang khoanh phạm vi
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error | missing
  const [selectedRowId, setSelectedRowId] = useState(null);
  const [search, setSearch] = useState('');
  const dirty = useRef({ rows: false, settings: false });
  const timer = useRef(null);
  const latest = useRef({});

  const lists = useMemo(() => mergeLists(sunset ? {...sunsetLists,...listsRaw} : listsRaw), [listsRaw]);
  const computed = useMemo(() => {
    const result = computeRows(kind, rows, lists, sunset && !settings.codePrefix ? {...settings,codePrefix:'ST47'} : settings);
    return sunset && kind === 'quality' ? result.map(r => ({...r, ngayKiemTra:addDays(r.ngayNghiemThu, -1)})) : result;
  }, [kind, rows, lists, settings, sunset]);
  latest.current = { rows, settings, listsRaw, plans, project: selectedProject };

  // Điền gần hết bảng thì tự thêm dòng trống ở cuối
  useEffect(() => {
    if (!rows.length) return;
    if (rows.slice(-5).some(rowHasData)) setRows((prev) => [...prev, ...blankRows(kind, EXTEND_ROWS)]);
  }, [rows, kind]);

  // ===== Tải dữ liệu =====
  useEffect(() => {
    let cancelled = false;
    if (!selectedProject) { setLoading(false); return; }
    setLoading(true);
    setSaveState('idle');
    (async () => {
      let shouldNormalizeSave = false;
      const { data, error } = await supabase.from(TABLE).select('kind,data').eq('project_name', selectedProject).in('kind', [kind, 'settings']);
      if (cancelled) return;
      if (error) {
        console.error('Lỗi tải hồ sơ QC:', error);
        setSaveState(/relation|does not exist|schema cache/i.test(error.message || '') ? 'missing' : 'error');
        setRows(blankRows(kind, MIN_ROWS));
        setSettings(defaults);
        setListsRaw({});
        setPlans([]);
      } else {
        const sheet = data?.find((d) => d.kind === kind)?.data;
        const conf = data?.find((d) => d.kind === 'settings')?.data;
        const storedRows = Array.isArray(sheet?.rows) ? sheet.rows : [];
        const resetLegacySunset = sunset && kind === 'quality' && (!sheet || isOldSunsetTest(storedRows));
        const loaded = resetLegacySunset ? sunsetInputRows() : storedRows;
        const normalized = sunset ? sunsetRows(loaded) : loaded;
        shouldNormalizeSave = resetLegacySunset || (sunset && JSON.stringify(normalized) !== JSON.stringify(loaded));
        setRows(normalized.length >= MIN_ROWS ? normalized : [...normalized, ...blankRows(kind, MIN_ROWS - normalized.length)]);
        setSettings({ ...defaults, ...(conf?.settings || {}) });
        setListsRaw(conf?.lists || {});
        setPlans(Array.isArray(conf?.plans) ? conf.plans : []);
      }
      dirty.current = { rows: shouldNormalizeSave, settings: false };
      if (shouldNormalizeSave) setTimeout(flush, 50);
      setSelectedRowId(null);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [selectedProject, kind]);

  // ===== Lưu (tự động, trễ 1 giây) =====
  const flush = async () => {
    const { rows: r, settings: st, listsRaw: ls, plans: pl, project } = latest.current;
    if (!project) return;
    const jobs = [];
    if (dirty.current.rows) jobs.push({ project_name: project, kind, data: { rows: r, ...(project === SUNSET && kind === 'quality' ? { sunsetTestVersion: 1 } : {}) }, updated_at: new Date().toISOString() });
    if (dirty.current.settings) jobs.push({ project_name: project, kind: 'settings', data: { settings: st, lists: ls, plans: pl }, updated_at: new Date().toISOString() });
    if (!jobs.length) return;
    dirty.current = { rows: false, settings: false };
    setSaveState('saving');
    const { error } = await supabase.from(TABLE).upsert(jobs, { onConflict: 'project_name,kind' });
    if (error) {
      console.error('Lỗi lưu hồ sơ QC:', error);
      setSaveState(/relation|does not exist|schema cache/i.test(error.message || '') ? 'missing' : 'error');
    } else {
      setSaveState('saved');
    }
  };
  const scheduleSave = (what) => {
    dirty.current[what] = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1000);
  };
  useEffect(() => () => { clearTimeout(timer.current); flush(); }, []); // lưu nốt khi rời trang

  const updateRows = (fn) => { setRows((prev) => fn(prev)); scheduleSave('rows'); };
  const setCell = (id, key, value) => updateRows((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  const setChecks = (id, checks) => updateRows((prev) => prev.map((r) => (r.id === id ? { ...r, checks } : r)));
  const addRows = (n = 1) => updateRows((prev) => [...prev, ...blankRows(kind, n)]);
  const insertAfter = (id) => updateRows((prev) => {
    const i = prev.findIndex((r) => r.id === id);
    const next = [...prev];
    next.splice(i + 1, 0, newRow(kind));
    return next;
  });
  const deleteRow = (id) => {
    const r = computed.find((x) => x.id === id);
    const doDelete = () => updateRows((prev) => prev.filter((x) => x.id !== id));
    if (r && r[meta.mainField]) {
      openGlobalConfirm(`Xóa dòng ${r.stt}${r.soPhieu ? ` (${r.soPhieu})` : ''}? Các dòng phía sau sẽ được đánh lại STT và số biên bản.`, doDelete, 'Xóa dòng');
    } else doDelete();
  };
  // ===== Upload phiếu (chỉ hồ sơ vật liệu): chọn đúng loại phiếu, web đọc và điền vào bảng =====
  const [slip, setSlip] = useState(null); // đang đọc: { kind, i, n, pct }
  const [slipReport, setSlipReport] = useState(null); // kết quả: [{ name, status, stt, filled, col, note }]
  const slipInputRef = useRef(null);
  const slipKindRef = useRef('dat');
  const pickSlips = (k) => { if (slip) return; slipKindRef.current = k; slipInputRef.current?.click(); };
  const SLIP_COL = { dat: 'phieuDat', nhan: 'phieuNhan', tn: 'phieuTN' };
  const onUploadSlips = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const slipKind = slipKindRef.current;
    if (!files.length || slip) return;
    const { readFileDoc, analyzeSlip } = await import('@/utils/qcImageOcr');
    const col = SLIP_COL[slipKind];
    const report = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setSlip({ kind: slipKind, i: i + 1, n: files.length, pct: 0 });
      try {
        if (!(f.type.startsWith('image/') || f.type === 'application/pdf')) { report.push({ name: f.name, status: 'error', note: 'Không phải ảnh hoặc PDF.' }); continue; }
        if (f.size > 20 * 1024 * 1024) { report.push({ name: f.name, status: 'error', note: 'File vượt quá 20MB.' }); continue; }
        // 1) lưu file lên kho
        const ext = (f.name.split('.').pop() || 'bin').toLowerCase();
        const path = `qc-docs/${safeSeg(selectedProject)}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const up = await supabase.storage.from('project-notes').upload(path, f, { contentType: f.type });
        if (up.error) throw up.error;
        const fileObj = { name: f.name, url: supabase.storage.from('project-notes').getPublicUrl(path).data.publicUrl, path, type: f.type };
        // 2) đọc phiếu theo đúng loại đã chọn
        const { text, pages } = await readFileDoc(f, (pct) => setSlip({ kind: slipKind, i: i + 1, n: files.length, pct }), { quantityCells: slipKind === 'dat' });
        const { fields } = analyzeSlip(text, lists, pages, slipKind);
        // 3) chọn dòng. Phiếu đặt hàng: dòng trống đầu tiên.
        //    Phiếu nhận hàng / thí nghiệm: dòng đã có đơn hàng mà chưa có loại phiếu này, không có thì dòng trống.
        const cur = latest.current.rows;
        const isEmpty = (r) => !r.kichThuocSoLuong && !(r.phieuDat || []).length && !(r.phieuNhan || []).length && !(r.phieuTN || []).length;
        const hasOrder = (r) => !!(r.kichThuocSoLuong || (r.phieuDat || []).length);
        let target = slipKind === 'dat' ? cur.find(isEmpty) : (cur.find((r) => hasOrder(r) && !(r[col] || []).length) || cur.find(isEmpty));
        const stt = target ? cur.indexOf(target) + 1 : cur.length + 1;
        if (!target) { target = newRow(kind); updateRows((prev) => [...prev, target]); }
        const id = target.id;
        updateRows((prev) => prev.map((x) => (x.id === id ? { ...x, ...fields, [col]: [...(x[col] || []), fileObj] } : x)));
        const filled = Object.keys(fields).filter((k) => SLIP_FIELD_LABELS[k]);
        report.push({ name: f.name, status: filled.length ? 'ok' : 'warn', stt: String(stt).padStart(4, '0'), filled, col, note: filled.length ? '' : (slipKind === 'dat' ? 'Chưa nhận ra loại hàng có số lượng. File đã được đính kèm, hãy nhập tay.' : 'Chưa đọc được thông tin. File đã được đính kèm, hãy nhập tay.') });
        await new Promise((r) => setTimeout(r, 80)); // cho state cập nhật trước khi xử lý file kế tiếp
      } catch (err) {
        console.error('Lỗi upload phiếu:', err);
        const msg = String(err?.message || err);
        report.push({ name: f.name, status: 'error', note: /bucket not found/i.test(msg) ? 'Chưa có bucket "project-notes" trên Supabase — chạy file supabase/create_project_notes_bucket.sql.' : msg });
      }
    }
    setSlip(null);
    setSlipReport(report);
  };

  const updateSettings = (key, value) => { setSettings((s) => ({ ...s, [key]: value })); scheduleSave('settings'); };
  const updatePlans = (fn) => { setPlans(fn); scheduleSave('settings'); };
  const setPlan = (id, patch) => updatePlans((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const updateList = (key, value) => { setListsRaw((l) => ({ ...l, [key]: value })); scheduleSave('settings'); };

  // ===== Biểu mẫu =====
  // Hồ sơ đã in (Đang xuất / Đang BCE) xếp xuống đáy danh sách phiếu, bảng Đầu vào vẫn giữ thứ tự STT
  const isPrinted = (r) => kind === 'material' && ['Đang xuất', 'Đang BCE'].includes(r.giaoHoSo);
  // Bộ trần + tường chung hồ sơ chỉ hiện một lần (theo dòng mở bộ); các phiếu lấy dữ liệu từ formRow
  const allFilled = computed.filter((r) => r.soPhieu);
  const filledRows = allFilled.filter((r) => !r.groupId || r.groupId === r.id).sort((x, y) => Number(isPrinted(x)) - Number(isPrinted(y)));
  const groupOf = (row) => (!sunset && kind === 'quality' ? groupMembers(allFilled, row) : null);
  const formRow = (row, formId) => { const g = groupOf(row); return (g && groupFormRow(g, formId)) || row; };
  const groupLabel = (row) => { const g = groupOf(row); return !g ? '' : g.tran && g.tuong ? ' · trần + tường' : g.tran ? ' · trần' : ' · tường'; };
  const currentFormRow = filledRows.find((r) => r.id === selectedRowId) || filledRows[0] || null;
  const formIdx = currentFormRow ? filledRows.indexOf(currentFormRow) : -1;
  // Chọn đợt để in (hồ sơ vật liệu theo cột Đợt, IPC chỉ để ghi chú; hồ sơ chất lượng vẫn theo IPC)
  const batchKey = kind === 'material' ? 'dot' : 'ipc';
  const batchName = kind === 'material' ? 'Đợt' : 'IPC';
  const batchLabel = (v) => (kind === 'material' ? `Đợt ${v}` : v);
  const [batchPick, setBatchPick] = useState('');
  const batchOptions = [...new Set(filledRows.map((r) => r[batchKey] || '').filter(Boolean))].sort((x, y) => x.localeCompare(y, 'vi', { numeric: true }));
  const batchSelected = batchPick && batchOptions.includes(batchPick) ? batchPick : (currentFormRow?.[batchKey] || batchOptions[0] || '');
  const batchRows = filledRows.filter((r) => (r[batchKey] || '') === batchSelected);

  // In theo bộ: với mỗi dòng in lần lượt các phiếu trong formIds (vd. vật liệu: 1 PYC → 2 BBNT → 3 Kiểm tra)
  const printForms = async (rowsToPrint, formIds, label, withPlans = false) => {
    if (!rowsToPrint.length || (formIds && !formIds.length)) return;
    // Mỗi phiếu có lề in riêng (trang có tên) nên khi đổi sang phiếu khác trình duyệt tự sang trang mới.
    // Chỉ chèn lệnh ngắt trang khi hai phiếu liền nhau cùng loại — chèn thêm lúc khác sẽ sinh trang trắng.
    let html = '';
    if (sunset && !formIds && kind === 'quality' && rowsToPrint.length) {
      html = renderToStaticMarkup(<QcForm sunset kind={kind} formId="catalog" row={{catalogRows:rowsToPrint}} settings={settings} lists={lists} />);
    }
    let prevFormId = null;
    // mở cửa sổ ngay (tránh bị chặn popup) rồi mới đọc mặt bằng
    const w = window.open('', '_blank');
    if (!w) { alert('Trình duyệt đã chặn cửa sổ in. Hãy cho phép popup cho trang này.'); return; }
    const planByUrl = new Map();
    const failed = [];
    if (withPlans && kind === 'quality' && !sunset) {
      w.document.write('<p style="font-family:sans-serif;padding:24px">Đang chuẩn bị mặt bằng phạm vi...</p>');
      for (const r of rowsToPrint) {
        for (const f of (formIds || formIdsFor(r)).filter(isLayerForm).flatMap((id) => filesForRow(formRow(r, id)))) {
          if (planByUrl.has(f.url)) continue;
          try { planByUrl.set(f.url, await planPages(f)); }
          catch (err) { planByUrl.set(f.url, []); failed.push(f.name); }
        }
      }
    }
    rowsToPrint.forEach((r) => (formIds || formIdsFor(r)).filter((formId) => formId !== 'catalog' || label.startsWith('DANHMUCHSNT')).forEach((formId) => {
      // Hai phiếu liền nhau cùng mẫu dùng chung trang có tên nên phải tự ngắt,
      // ngắt ngay trên phiếu sau (chèn thẻ ngắt riêng sẽ sinh trang trắng).
      const fr = formRow(r, formId);
      let page = renderToStaticMarkup(<QcForm sunset={sunset} kind={kind} formId={formId} row={fr} settings={settings} lists={lists} />);
      if (prevFormId && prevFormId.replace(/[12]$/, '') === formId.replace(/[12]$/, '')) page = page.replace('class="qcf-page', 'class="qcf-brk qcf-page');
      html += page;
      prevFormId = formId;
      // Mỗi phiếu kiểm tra (lớp 1, lớp 2...) đi kèm một tờ mặt bằng ngay sau nó
      if (!withPlans || sunset || kind !== 'quality' || !isLayerForm(formId)) return;
      filesForRow(fr).forEach((f) => (planByUrl.get(f.url) || []).forEach((pg) => {
        html += planPrintHtml(pg, planInfo(fr, formId), prevFormId === 'plan', f.zones); // hai tờ mặt bằng liền nhau thì tự ngắt trang
        prevFormId = 'plan';
      }));
    }));
    if (failed.length) alert(`Không đọc được mặt bằng: ${failed.join(', ')}. Bộ in sẽ thiếu các file này.`);
    w.document.open();
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${label} - ${selectedProject}</title>
      <style>${QC_FORM_CSS}@page{size:A4 portrait;margin:0}body{margin:0;background:#fff}.qcf-brk{break-before:page;page-break-before:always}${PLAN_PRINT_CSS}</style></head>
      <body>${html}<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
    w.document.close();
  };
  const formTabs = sunset ? [
    { id: 'pyc', label: 'PYC' }, { id: 'bbnt', label: 'NTXD' },
    { id: 'mastic1', label: 'Bả lớp 1' }, { id: 'mastic2', label: 'Bả lớp 2' },
    { id: 'sonLot', label: 'Sơn lót' }, { id: 'sonPhu1', label: 'Sơn phủ lớp 1' },
    { id: 'sonPhu2', label: 'Sơn phủ lớp 2' }
  ] : FORM_TABS[kind];
  const allFormIds = formTabs.map((f) => f.id);
  // Phiếu kiểm tra từng lớp (mastic, sơn lót, sơn phủ) — mỗi phiếu kèm một tờ mặt bằng
  const isLayerForm = (id) => /^(mastic|sonLot|sonPhu)/.test(id);
  // Chữ điền lên mặt bằng: công tác (theo lớp của phiếu), tầng, ngày nghiệm thu của dòng
  const rowScopeKey = row => scopeKey(row.khoi, row.tang, [row.tenCongViec,row.cauKien].filter(Boolean).join(' · '));
  const recordBlock = row => {
    const blocks = String(row.khoi || '').split(',').map(b => b.trim());
    if (blocks.every(b=>/^H(?:9|10|11|12)$/.test(b))) return blocks[0];
    return blocks.length===1 && ['G8','G9','H9-H12'].includes(blocks[0]) ? blocks[0] : '';
  };
  const rowScope = row => {
    if (sunset) return undefined;
    const saved = settings.scopeSelections || {};
    const legacy = saved[scopeKey(row.khoi,row.tang,row.tenCongViec)];
    const scope = saved['record:'+row.id] || saved[rowScopeKey(row)] || (legacy?.mode === (/trần|dầm/i.test(row.cauKien) ? 'tran':'tuong') ? legacy : undefined);
    const block = recordBlock(row);
    if (scope && scope.block === block) return scope;
    if (kind !== 'quality' || planFilesFor(plans,row).some(f=>f.zones?.tuong?.length || f.zones?.tran?.length || !/^(G8|G9|H9-H12)-MB-T2-20-MAU-NT\.pdf$/i.test(f.name))) return;
    return defaultScope(selectedProject,row,block);
  };
  const filesForRow = row => {
    if (sunset) return [];
    const scope = rowScope(row);
    if (!scope) return planFilesFor(plans, row);
    const block = scope.block;
    const name = block.startsWith('H') ? 'H9-H12' : block;
    return [{ name: name + '.pdf', url: '/qc-plans/' + name + '.pdf', type: 'application/pdf', scope }];
  };
  const planInfo = (row, formId) => {
    const n = (String(formId).match(/([12])$/) || [])[1];
    const ck = String(row.cauKien || '').toLowerCase();
    const vi = /dầm|trần/.test(ck) ? 'dầm trần' : /tường/.test(ck) ? 'tường' : '';
    const nameTxt = `${row.tenCongViec || ''} ${row.cauKien || ''}`.toLowerCase();
    const viec = /mastic|bả|bã/.test(nameTxt) ? 'Bả bột' : /lót/.test(nameTxt) ? 'Sơn lót' : /phủ/.test(nameTxt) ? 'Sơn phủ' : 'Thi công sơn';
    const cong = [viec, vi].filter(Boolean).join(' ');
    return { cong, outside:/ngoài nhà/i.test(nameTxt), scope: rowScope(row), loai: rowScope(row)?.mode || (/dầm|trần/.test(ck || nameTxt) ? 'tran' : 'tuong'), tang: row.tang || '', ngay: row.ngayNghiemThu || '', tvgs: row.tvgs || '', bce: row.bce || '' };
  };
  // Bộ phiếu theo nội dung Cấu kiện: PYC, BBNT + bả mastic / sơn lót / sơn phủ (không nhận ra thì in đủ).
  // Mastic và sơn phủ tách theo lớp: "lớp 1-2" → cả hai, "lớp 1" → chỉ lớp 1; không ghi lớp → cả hai.
  const formIdsFor = (row) => {
    if (sunset) {
      const t = String(row?.tenCongViec || '').toLowerCase();
      const ids = [];
      if (/(?:bả|bã|ba\s*bột|mastic)/.test(t)) {
        if (/lớp\s*1/.test(t)) ids.push('mastic1');
        if (/lớp\s*2/.test(t)) ids.push('mastic2');
        if (!ids.some((id) => id.startsWith('mastic'))) ids.push('mastic1', 'mastic2');
      }
      if (/(?:sơn\s*)?lót|son\s*lot/.test(t)) ids.push('sonLot');
      if (/(?:sơn\s*)?phủ|son\s*phu/.test(t)) {
        if (/phủ\s*(?:lớp\s*)?1|phu\s*(?:lop\s*)?1/.test(t)) ids.push('sonPhu1');
        if (/phủ\s*(?:lớp\s*)?2|phu\s*(?:lop\s*)?2/.test(t)) ids.push('sonPhu2');
        if (!ids.some((id) => id.startsWith('sonPhu'))) ids.push('sonPhu1', 'sonPhu2');
      }
      return ['pyc', 'bbnt', ...allFormIds.filter((id) => ids.includes(id))];
    }
    if (kind !== 'quality' || !row) return allFormIds;
    const g = groupOf(row);
    if (g) return groupFormIds(g);
    const t = `${row.cauKien || ''} ${row.tenCongViec || ''}`.toLowerCase();
    const m = String(row.cauKien || '').toLowerCase().match(/l[ớo]p\s*((?:\d\s*(?:[-–,&+]|và)?\s*)+)/);
    const found = ['1', '2'].filter((n) => m && m[1].includes(n));
    const lops = found.length ? found : ['1', '2'];
    const third = /mastic|bả|ba bot/.test(t) ? lops.map((n) => `mastic${n}`)
      : /lót|lot/.test(t) ? ['sonLot']
      : /phủ|phu/.test(t) ? lops.map((n) => `sonPhu${n}`) : null;
    return third ? ['pyc', 'bbnt', ...third] : allFormIds;
  };
  const currentFormLabel = isHsqcTabId(tab) ? 'Bộ phiếu' : (formTabs.find((f) => f.id === tab)?.label || 'Phiếu');

  // Cột cam (số phiếu, BBNT, checklist, mã, số BB, đợt, hạng mục) tự tính — không hiện trong bảng
  // Cột Tên vật liệu co vừa khít theo tên dài nhất đang chọn trong bảng
  const vlWidth = Math.min(240, Math.max(84, computed.reduce((n, r) => Math.max(n, (r.tenVatLieu || '').length), 0) * 7 + 30));
  const visibleCols = meta.columns
    .filter((col) => col.type !== 'hidden' && !(sunset && kind === 'quality' && ['soPhieu','bbnt','checklist','khoi','truc','cauKien','tvgs','ngayGiaoBCE','ngayGiaoIDCo'].includes(col.key)))
    .map((col) => {
      if (sunset && col.key === 'ngayKiemTra') return {...col, label:'Ngày kiểm tra', type:'computedDate'};
      if (sunset && col.key === 'tenCongViec') return {...col, label:'Nội dung yêu cầu nghiệm thu', type:'textarea', w:380};
      if (sunset && col.key === 'bce') return {...col, label:'Đại diện nhà thầu', type:'text'};
      if (sunset && col.key === 'ipc') return {...col, free:true};
      if (sunset && col.key === 'tinhTrang') return {...col, label:'Bên giao thầu', key:'daiDienGiaoThau', type:'text'};
      return col.key === 'tenVatLieu' ? {...col,w:vlWidth} : sunset ? {...col,label:sunsetLabel(col.label)} : col;
    })
    .flatMap(col => sunset && col.key === 'daiDienGiaoThau'
      ? [col,{key:'daiDienQLDA',label:'Ban QLDA',type:'text',w:140}] : [col]);
  const Icon = meta.icon;
  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return computed;
    return computed.filter((r) => Object.values(r).some((v) => typeof v === 'string' && v.toLowerCase().includes(q)));
  }, [computed, search]);

  // Giống Sheet: mỗi bộ trần + tường có một dòng đầu (chỉ xem) mang số phiếu, khối, tầng, cấu kiện gộp;
  // bên dưới là dòng trần rồi dòng tường (để trống số phiếu). Chỉ đổi cách hiển thị, dữ liệu giữ nguyên.
  const tableRows = useMemo(() => {
    if (sunset || kind !== 'quality') return visibleRows;
    const out = [];
    const done = new Set();
    for (const r of visibleRows) {
      if (!r.groupId) { out.push(r); continue; }
      if (done.has(r.groupId)) continue;
      done.add(r.groupId);
      const members = visibleRows.filter((x) => x.groupId === r.groupId).sort((a, b) => Number(a.part === 'tuong') - Number(b.part === 'tuong'));
      const g = { tran: members.find((x) => x.part === 'tran') || null, tuong: members.find((x) => x.part === 'tuong') || null };
      out.push({ ...groupFormRow(g, 'pyc'), id: `group:${r.groupId}`, stt: '', groupHead: true }, ...members.map((m) => ({ ...m, groupSub: true })));
    }
    return out;
  }, [visibleRows, sunset, kind]);
  const GROUP_HEAD_KEYS = new Set(['soPhieu', 'bbnt', 'checklist', 'khoi', 'tang', 'tenCongViec', 'maCongTac', 'cauKien', 'truc', 'ngayNghiemThu', 'batDau', 'ketThuc', 'bce', 'tvgs', 'ipc']);

  // ===== Ô nhập trong bảng =====
  const renderCell = (col, r) => {
    const v = r[col.key] ?? '';
    if (r.groupHead) {
      if (!GROUP_HEAD_KEYS.has(col.key)) return null;
      return <div className="px-1.5 py-1 text-[12px] whitespace-pre-wrap">{col.type === 'date' ? fmtDMY(v) : String(v)}</div>;
    }
    if (r.groupSub && ['soPhieu', 'bbnt', 'checklist'].includes(col.key)) return null;
    if (col.type === 'files') {
      return <FilesCell files={r[col.key] || []} title={col.title || col.label} folder={`qc-docs/${safeSeg(selectedProject)}/${kind}/${r.id}`} onChange={(next) => setCell(r.id, col.key, next)} />;
    }
    const base = 'w-full bg-transparent px-1.5 py-1 text-[12px] focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-400 rounded';
    if (col.type === 'computedDate') return <div title="Ngày nghiệm thu trừ 1 ngày" className="px-1.5 py-1 text-[12px] whitespace-nowrap">{fmtDMY(v).replaceAll('-', '/')}</div>;
    if (col.type === 'stt' || col.type === 'computed') {
      return <div className="px-1.5 py-1 text-[12px] whitespace-nowrap">{v}</div>;
    }
    if (col.type === 'date') {
      return <DateCell className={base} value={v} onChange={(val) => setCell(r.id, col.key, val)} />;
    }
    if (col.type === 'textarea') {
      return <AutoTextarea className={`${base} leading-snug`} value={v} onChange={(e) => setCell(r.id, col.key, e.target.value)} />;
    }
    if (col.type === 'select') {
    const raw = sunset && col.key === 'ipc' ? Array.from({length:100}, (_, i) => String(i+1)) : lists[col.list] || [];
      if (col.key === 'khoi') return <BlocksCell value={v} options={raw} onChange={(next) => setCell(r.id, col.key, next)} />;
      const opts = raw.map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: o[col.optValue], label: col.optValue === 'code' ? `${o.code} — ${o.name}` : o.name }));
      if (col.free) {
        const dl = `dl-${col.key}`;
        return <>
          <input list={dl} className={base} value={v} onChange={(e) => setCell(r.id, col.key, e.target.value)} />
          <datalist id={dl}>{opts.map((o) => <option key={o.value} value={o.value} />)}</datalist>
        </>;
      }
      return (
        <select className={`${base} cursor-pointer`} value={v} onChange={(e) => setCell(r.id, col.key, e.target.value)}>
          <option value="" />
          {v && !opts.some((o) => o.value === v) && <option value={v}>{v}</option>}
          {opts.map((o) => <option key={o.value} value={o.value}>{col.optValue === 'code' ? o.value : o.label}</option>)}
        </select>
      );
    }
    return <input className={base} value={v} onChange={(e) => setCell(r.id, col.key, e.target.value)} />;
  };

  const SaveBadge = () => {
    const map = {
      saving: [<Loader2 key="i" className="w-3.5 h-3.5 animate-spin" />, 'Đang lưu...', 'text-slate-500'],
      saved: [<CheckCircle2 key="i" className="w-3.5 h-3.5" />, 'Đã lưu', 'text-emerald-600'],
      error: [<AlertTriangle key="i" className="w-3.5 h-3.5" />, 'Lỗi lưu dữ liệu', 'text-red-600'],
      missing: [<AlertTriangle key="i" className="w-3.5 h-3.5" />, 'Chưa có bảng qc_sheets', 'text-red-600']
    };
    const m = map[saveState];
    if (!m) return null;
    return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${m[2]}`}>{m[0]}{m[1]}</span>;
  };


  // Phạm vi mặt bằng: đang xem checklist .2 thì sửa phạm vi dòng tường, còn lại theo dòng đang chọn
  const scopeRow = currentFormRow && isLayerForm(tab) ? formRow(currentFormRow, tab) : currentFormRow;
  const isHsqc = tab === 'hsqc'; // HSQC = tổng cả bộ phiếu 1-2-3 của dòng đang chọn
  const isFormTab = isHsqc || FORM_TABS[kind].some((f) => f.id === tab);

  return (
    <div className="flex flex-col h-full min-h-0">
      <style>{QC_FORM_CSS}</style>
      {slipReport && (() => {
        const ok = slipReport.filter((r) => r.status === 'ok').length;
        const warn = slipReport.filter((r) => r.status === 'warn').length;
        const err = slipReport.filter((r) => r.status === 'error').length;
        return (
          <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setSlipReport(null)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
              <div className="p-5 pb-3">
                <h3 className="text-lg font-bold text-slate-900">Kết quả upload phiếu</h3>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                  {ok > 0 && <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">{ok} phiếu đã điền</span>}
                  {warn > 0 && <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">{warn} phiếu cần nhập tay</span>}
                  {err > 0 && <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">{err} phiếu lỗi</span>}
                </div>
              </div>
              <div className="flex-1 overflow-auto px-5 space-y-2.5">
                {slipReport.map((r, i) => (
                  <div key={i} className={`rounded-xl border p-3 ${r.status === 'ok' ? 'border-emerald-200 bg-emerald-50/50' : r.status === 'warn' ? 'border-amber-200 bg-amber-50/50' : 'border-red-200 bg-red-50/50'}`}>
                    <div className="flex items-start gap-2.5">
                      {r.status === 'ok' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" /> : r.status === 'warn' ? <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" /> : <X className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-800 truncate" title={r.name}>{r.name}</div>
                        {r.stt && <div className="text-xs text-slate-500 mt-0.5">Điền vào dòng <b className="text-slate-700">{r.stt}</b>{r.col ? ` · đính kèm vào ${SLIP_COL_LABELS[r.col]}` : ''}</div>}
                        {r.filled?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {r.filled.map((k) => <span key={k} className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-medium text-emerald-800">{SLIP_FIELD_LABELS[k]}</span>)}
                          </div>
                        )}
                        {r.note && <div className={`mt-1.5 text-xs ${r.status === 'error' ? 'text-red-700' : 'text-amber-700'}`}>{r.note}</div>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-5 pt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">Hãy đối chiếu các ô đã điền với phiếu gốc.</p>
                <button type="button" autoFocus onClick={() => setSlipReport(null)} className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">Đã hiểu</button>
              </div>
            </div>
          </div>
        );
      })()}
      {saveState === 'missing' && (
        <div className="mx-4 md:mx-6 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          Chưa có bảng <b>qc_sheets</b> trên Supabase nên dữ liệu <b>chưa được lưu</b>. Hãy chạy file <code>supabase/create_qc_sheets.sql</code> trong Supabase SQL Editor rồi tải lại trang.
        </div>
      )}

      <QcToolbar inputLabel={meta.inputLabel} sunset={sunset} forms={formTabs} {...{tab,setTab,search,setSearch,projects,selectedProject}} setActiveProject={name=>{flush();setActiveProject(name)}}>
          {kind === 'material' && (
            <>
              <input ref={slipInputRef} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={onUploadSlips} />
              {[
                { k: 'dat', label: 'Phiếu đặt hàng' },
                { k: 'nhan', label: 'Phiếu nhận hàng' },
                { k: 'tn', label: 'Phiếu thí nghiệm' }
              ].map((b) => {
                const active = slip?.kind === b.k;
                return (
                  <button key={b.k} type="button" onClick={() => pickSlips(b.k)} disabled={!!slip}
                    title={`Chọn ảnh hoặc PDF ${b.label.toLowerCase()} — web tự đọc và điền vào bảng`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap">
                    {active ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {active ? `Đang đọc ${slip.i}/${slip.n} — ${slip.pct}%` : b.label}
                  </button>
                );
              })}
            </>
          )}
          {saveState === 'error' && <SaveBadge />}
      </QcToolbar>

      <div className="flex-1 min-h-0 overflow-auto bg-slate-50 p-3 md:p-5">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500 gap-2"><Loader2 className="w-5 h-5 animate-spin" />Đang tải...</div>
        ) : !selectedProject ? (
          <div className="text-center py-20 text-slate-500">Chưa có công trình nào.</div>
        ) : tab === 'input' ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col min-h-0">
            <div className="overflow-auto max-h-[calc(100vh-260px)]">
              <table className="border-collapse text-slate-800" style={{ minWidth: visibleCols.reduce((a, c) => a + c.w, 70) }}>
                <thead className="sticky top-0 z-20">
                  <tr>
                    {visibleCols.map((c) => (
                      <th key={c.key} style={{ width: c.w, minWidth: c.w }} title={c.title || c.label} className="bg-sky-200 border border-slate-700 px-1.5 py-2 text-[11px] font-bold text-left align-bottom leading-tight">{c.label}</th>
                    ))}
                    <th className="bg-sky-200 border border-slate-700 w-[70px]" />
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((r) => {
                    // Hồ sơ vật liệu: đã xuất / đã ký là chốt sổ, làm xám cả dòng
                    const closed = kind === 'material' && ['Đang xuất', 'Đã ký'].includes(r.giaoHoSo);
                    return (
                    <tr key={r.id} className={`group hover:bg-indigo-50/40${r.groupHead ? ' font-medium' : ''}`} title={r.groupHead ? 'Dòng đầu bộ hồ sơ (tự tính từ dòng trần và tường bên dưới)' : undefined}>
                      {visibleCols.map((c) => (
                        <td key={c.key} className={`border ${closed ? 'border-slate-400' : 'border-slate-300'} align-top p-0 ${closed ? 'bg-slate-300' : c.type === 'computed' || c.type === 'stt' ? 'bg-orange-100/70' : 'bg-white'} ${c.key === 'stt' ? 'text-right' : ''}`}>
                          {renderCell(c, r)}
                        </td>
                      ))}
                      <td className={`border ${closed ? 'border-slate-400' : 'border-slate-300'} px-1 align-top ${closed ? 'bg-slate-300' : 'bg-white'}`}>
                        {!r.groupHead && <div className="flex items-center gap-0.5 opacity-40 group-hover:opacity-100">
                          <button type="button" title="Chèn dòng bên dưới" onClick={() => insertAfter(r.id)} className="p-1 rounded hover:bg-emerald-100 text-emerald-600"><Plus className="w-3.5 h-3.5" /></button>
                          <button type="button" title="Xóa dòng" onClick={() => deleteRow(r.id)} className="p-1 rounded hover:bg-red-100 text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : sunset && tab === 'catalog' ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-2">
              <select aria-label="Kỳ IPC" value={batchSelected} onChange={e => setBatchPick(e.target.value)}>
                {!batchOptions.length && <option value="">Chưa có IPC</option>}
                {batchOptions.map(ipc => <option key={ipc} value={ipc}>{batchLabel(ipc)}</option>)}
              </select>
              <button type="button" disabled={!batchSelected || !batchRows.length}
                onClick={() => printForms([{catalogRows:batchRows}], ['catalog'], 'DANHMUCHSNT · '+batchLabel(batchSelected))}>
                In danh mục IPC
              </button>
            </div>
            {batchSelected && <QcForm sunset kind={kind} formId="catalog" row={{catalogRows:batchRows}} />}
          </div>
        ) : isFormTab ? (
          <div className="flex flex-col gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-600">Phiếu:</span>
              <button type="button" disabled={formIdx <= 0} onClick={() => setSelectedRowId(filledRows[formIdx - 1].id)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
              <select value={currentFormRow?.id || ''} onChange={(e) => setSelectedRowId(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-xl text-sm font-semibold max-w-[520px] focus:outline-none focus:ring-2 focus:ring-indigo-400">
                {filledRows.length === 0 && <option value="">Chưa có dòng nào được nhập</option>}
                {filledRows.map((r) => (
                  <option key={r.id} value={r.id}>{r.stt} · {r[meta.mainField]}{kind === 'quality' ? ` · ${r.khoi || ''} T${r.tang || ''}${groupLabel(r)}` : ` · đợt ${r.dot}`} · NT {fmtDMY(r.ngayNghiemThu) || '—'} · {r.ipc || 'chưa có IPC'}{isPrinted(r) ? ' · Đã in' : ''}</option>
                ))}
              </select>
              <button type="button" disabled={formIdx < 0 || formIdx >= filledRows.length - 1} onClick={() => setSelectedRowId(filledRows[formIdx + 1].id)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
              <span className="text-xs text-slate-400">{filledRows.length ? `${formIdx + 1}/${filledRows.length}` : ''}</span>
              <div className="ml-auto flex gap-2">
                {kind === 'quality' && !sunset && currentFormRow && <button type="button" onClick={() => recordBlock(currentFormRow) ? setScopeOpen(true) : alert('Vui lòng chọn khối có cùng mặt bằng trong hồ sơ.')} className="rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-700">Phạm vi / Light trần</button>}
                {!isHsqc && (
                  <button type="button" disabled={!currentFormRow || !formIdsFor(currentFormRow).includes(tab)} onClick={() => printForms([currentFormRow], [tab], currentFormLabel)} title="In riêng phiếu đang xem" className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"><Printer className="w-4 h-4" />In phiếu này</button>
                )}
                <button type="button" disabled={!currentFormRow} onClick={() => printForms([currentFormRow], formIdsFor(currentFormRow), 'Bộ phiếu', true)} title="In bộ phiếu của dòng đang xem theo nội dung công việc" className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"><Printer className="w-4 h-4" />In bộ phiếu này ({sunset ? `${formIdsFor(currentFormRow).reduce((n, id) => n + formPageCount({ sunset, settings, kind, formId: id, row: currentFormRow }), 0)} trang` : `${formIdsFor(currentFormRow).length} phiếu`})</button>
                <select value={batchSelected} onChange={(e) => setBatchPick(e.target.value)} disabled={!batchOptions.length} className="px-3 py-2 border border-indigo-300 rounded-xl text-sm font-semibold text-indigo-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50" title={`Chọn ${batchName} cần in`}>
                  {!batchOptions.length && <option value="">Chưa có {batchName}</option>}
                  {batchOptions.map((o) => <option key={o} value={o}>{batchLabel(o)}</option>)}
                </select>
                <button type="button" disabled={!batchRows.length} onClick={() => printForms(batchRows, null, `In theo ${batchLabel(batchSelected)}`, true)} title={`In danh mục và toàn bộ các bộ phiếu của ${batchName} đã chọn`} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><Printer className="w-4 h-4" />In theo {batchName} ({batchRows.length} bộ)</button>
              </div>
            </div>
            {currentFormRow ? (
              <div className="overflow-auto">
                {isHsqc ? (
                  <div className="flex flex-col items-center gap-6">
                    {formTabs.filter((f) => formIdsFor(currentFormRow).includes(f.id)).map((f, i, arr) => (
                      <React.Fragment key={f.id}>
                        {sunset ? (
                          <QcForm sunset kind={kind} formId={f.id} row={currentFormRow} settings={settings} lists={lists} interactive onChecksChange={(c) => setChecks(currentFormRow.id, c)}
                            wrapPage={(page, p) => {
                              const count = (x) => formPageCount({ sunset, settings, kind, formId: x.id, row: currentFormRow });
                              const before = arr.slice(0, i).reduce((n, x) => n + count(x), 0);
                              const total = arr.reduce((n, x) => n + count(x), 0);
                              return (
                                <div key={p}>
                                  <div className="mb-1.5 text-xs font-bold text-slate-500">Trang {before + p + 1}/{total} — {f.label}</div>
                                  <div className="shadow-lg w-fit border border-slate-200">{page}</div>
                                </div>
                              );
                            }} />
                        ) : (
                          <div>
                            <div className="mb-1.5 text-xs font-bold text-slate-500">Phiếu {i + 1}/{arr.length} — {f.label}</div>
                            <div className="shadow-lg w-fit border border-slate-200">
                              <QcForm sunset={sunset} kind={kind} formId={f.id} row={formRow(currentFormRow, f.id)} settings={settings} lists={lists} interactive onChecksChange={(c) => setChecks(formRow(currentFormRow, f.id).id, c)} />
                            </div>
                          </div>
                        )}
                        {kind === 'quality' && !sunset && isLayerForm(f.id) && filesForRow(formRow(currentFormRow, f.id)).map((pf) => <PlanPages key={`${f.id}-${pf.path}`} file={pf} info={planInfo(formRow(currentFormRow, f.id), f.id)} />)}
                      </React.Fragment>
                    ))}
                    {kind === 'quality' && !sunset && !filesForRow(currentFormRow).length && (
                      <div className="text-xs text-slate-400">Chưa có mặt bằng cho khối {currentFormRow.khoi || '—'} tầng {currentFormRow.tang || '—'} (thêm ở tab Cấu hình).</div>
                    )}
                  </div>
                ) : !formIdsFor(currentFormRow).includes(tab) ? (
                  // phiếu không thuộc hạng mục của dòng này (vd. dòng bả bột thì sơn lót / sơn phủ để trống)
                  <div className="shadow-lg mx-auto border border-slate-200 bg-white flex flex-col items-center justify-center text-center p-8" style={{ width: '8.2677in', maxWidth: '100%', minHeight: 420 }}>
                    <div className="text-sm font-semibold text-slate-500">Trống</div>
                    <div className="text-xs text-slate-400 mt-1">Dòng {currentFormRow.stt} ({currentFormRow.cauKien || 'chưa ghi cấu kiện'}) không có phiếu {currentFormLabel}.</div>
                  </div>
                ) : (
                  <div className="shadow-lg mx-auto w-fit border border-slate-200">
                    <QcForm sunset={sunset} kind={kind} formId={tab} row={formRow(currentFormRow, tab)} settings={settings} lists={lists} interactive onChecksChange={(c) => setChecks(formRow(currentFormRow, tab).id, c)} />
                  </div>
                )}
                <p className="text-center text-xs text-slate-400 mt-2">Bấm vào ô vuông để đánh dấu Đạt / Không đạt — được lưu cùng dòng dữ liệu.</p>
              </div>
            ) : (
              <div className="text-center py-16 text-slate-500">Chưa có dòng nào có {kind === 'material' ? 'tên vật liệu' : 'tên công việc'} ở tab {meta.inputLabel}.</div>
            )}
          </div>
        ) : (
          // ===== Cấu hình (tab Dữ liệu) =====
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="flex flex-col gap-4 min-w-0">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <h3 className="font-bold text-slate-800 mb-1">{sunset ? 'Cấu hình phiếu SUNSET TOWN 4.7' : 'Cài đặt chung (dùng cho 2 hồ sơ)'}</h3>
              <p className="text-xs text-slate-500 mb-3">{sunset ? 'Kiểm tra mã phiếu, thông tin dự án và người ký trước khi in.' : 'Tiền tố mã phiếu và giá trị mặc định cho dòng mới. Nội dung cố định của phiếu (tên công ty, người ký, số hợp đồng...) lấy đúng như file Sheet gốc.'}</p>
              <div className="grid gap-2">
                {(sunset ? sunsetFields : SETTINGS_FIELDS).map((f) => (
                  <label key={f.key} className="grid grid-cols-[190px_1fr] items-center gap-2 text-sm">
                    <span className="font-semibold text-slate-600">{f.label}</span>
                    <input value={settings[f.key] || ''} onChange={(e) => updateSettings(f.key, e.target.value)} className="px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                  </label>
                ))}
              </div>
            </div>
            {kind === 'quality' && !sunset && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-slate-800">Mặt bằng phạm vi <span className="text-xs font-normal text-slate-400">({plans.length})</span></h3>
                  <button type="button" onClick={() => updatePlans((prev) => [...prev, { id: `plan-${Date.now()}`, khoi: '', from: '', to: '', files: [] }])} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded-lg"><Plus className="w-3.5 h-3.5" />Thêm</button>
                </div>
                <p className="text-xs text-slate-500 mb-3">Tải PDF mặt bằng cho một khoảng tầng (vd. tầng 02 đến 09 dùng chung, tầng 01 riêng). Mặt bằng khớp khối và tầng sẽ đi kèm bộ hồ sơ khi xem HSQC và in theo bộ.</p>
                {!plans.length ? <div className="text-sm text-slate-400 py-3 text-center">Chưa có mặt bằng nào. Bấm "Thêm".</div> : (
                  <table className="w-full text-sm">
                    <thead><tr>{['Khối', 'Từ tầng', 'Đến tầng', 'File PDF', 'Phạm vi tô', ''].map((h) => <th key={h} className="text-left text-xs text-slate-500 font-semibold px-1 pb-1">{h}</th>)}</tr></thead>
                    <tbody>
                      {plans.map((pl) => (
                        <tr key={pl.id}>
                          <td className="p-0.5">
                            <select value={pl.khoi} onChange={(e) => setPlan(pl.id, { khoi: e.target.value })} className="w-full px-2 py-1 border border-slate-200 rounded-md">
                              <option value="">Mọi khối</option>
                              {(lists.khoi || []).map((k) => <option key={k.code} value={k.code}>{k.code}</option>)}
                            </select>
                          </td>
                          {['from', 'to'].map((key) => (
                            <td key={key} className="p-0.5">
                              <select value={pl[key]} onChange={(e) => setPlan(pl.id, { [key]: e.target.value })} className="w-full px-2 py-1 border border-slate-200 rounded-md">
                                <option value="">—</option>
                                {(lists.tang || []).map((t) => <option key={t.code} value={t.code}>{t.code}</option>)}
                              </select>
                            </td>
                          ))}
                          <td className="p-0.5 text-center">
                            <FilesCell files={pl.files || []} title="Mặt bằng" folder={`qc-docs/${safeSeg(selectedProject)}/plans`} onChange={(next) => setPlan(pl.id, { files: next })} />
                          </td>
                          <td className="p-0.5 text-center whitespace-nowrap">
                            <button type="button" disabled={!(pl.files || []).length} onClick={() => setZonePlanId(pl.id)} className="px-2 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200 rounded-md hover:bg-indigo-50 disabled:opacity-40">
                              Khoanh phạm vi{(pl.zones?.tuong?.length || pl.zones?.tran?.length) ? ` (${pl.zones?.tuong?.length || 0}/${pl.zones?.tran?.length || 0})` : ''}
                            </button>
                          </td>
                          <td className="w-8 text-center">
                            <button type="button" title="Xóa mục" onClick={() => openGlobalConfirm('Xóa mục mặt bằng này cùng file đã tải?', () => { const paths = (pl.files || []).map((f) => f.path); if (paths.length) supabase.storage.from('project-notes').remove(paths).catch(console.error); updatePlans((prev) => prev.filter((x) => x.id !== pl.id)); }, 'Xóa mặt bằng')} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {zonePlanId && plans.find((x) => x.id === zonePlanId) && (
                  <ZoneEditor plan={plans.find((x) => x.id === zonePlanId)} onClose={() => setZonePlanId(null)} onSave={(zones) => setPlan(zonePlanId, { zones })} />
                )}
              </div>
            )}
            </div>
            <div className="flex flex-col gap-4">
              {LIST_DEFS.map((def) => {
                const items = lists[def.key] || [];
                return (
                  <div key={def.key} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-bold text-slate-800">{sunset ? sunsetLabel(def.label) : def.label} <span className="text-xs font-normal text-slate-400">({items.length})</span></h3>
                      <button type="button" onClick={() => updateList(def.key, [...items, def.simple ? '' : Object.fromEntries(def.fields.map((f) => [f.k, '']))])} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded-lg"><Plus className="w-3.5 h-3.5" />Thêm</button>
                    </div>
                    <div className="max-h-64 overflow-auto">
                      <table className="w-full text-sm">
                        {!def.simple && <thead><tr>{def.fields.map((f) => <th key={f.k} className="text-left text-xs text-slate-500 font-semibold px-1 pb-1">{f.l}</th>)}<th /></tr></thead>}
                        <tbody>
                          {items.map((it, i) => (
                            <tr key={i}>
                              {def.simple ? (
                                <td className="p-0.5"><input value={it} onChange={(e) => updateList(def.key, items.map((x, j) => (j === i ? e.target.value : x)))} className="w-full px-2 py-1 border border-slate-200 rounded-md" /></td>
                              ) : def.fields.map((f) => (
                                <td key={f.k} className="p-0.5"><input value={it[f.k] || ''} onChange={(e) => updateList(def.key, items.map((x, j) => (j === i ? { ...x, [f.k]: e.target.value } : x)))} className="w-full px-2 py-1 border border-slate-200 rounded-md" /></td>
                              ))}
                              <td className="w-8 text-center"><button type="button" onClick={() => updateList(def.key, items.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {scopeOpen && currentFormRow && createPortal(
        <div className="fixed inset-0 z-[90] overflow-auto bg-slate-900/60 p-4">
          <div className="mx-auto max-w-[1600px] rounded-xl bg-slate-50 shadow-xl">
            <ScopeWorkspace currentId={scopeRow.id}
              records={allFilled.filter(r => recordBlock(r) === recordBlock(currentFormRow))}
              key={scopeRow.id} block={recordBlock(currentFormRow)} info={planInfo(scopeRow,tab)}
              onClose={() => setScopeOpen(false)}
              onSave={(value, ids) => {
                const selected = allFilled.filter(r => ids.includes(r.id) && recordBlock(r) === value.block && recordScopeMode(r) === value.mode);
                if (!selected.length || selected.length !== ids.length) return;
                const next = {...settings.scopeSelections};
                for (const r of selected) next['record:'+r.id] = value;
                updateSettings('scopeSelections', next);
                setScopeOpen(false);
              }} />
          </div>
        </div>, document.body)}
    </div>
  );
}

function QcToolbar({inputLabel,sunset,forms,tab,setTab,search,setSearch,projects,selectedProject,setActiveProject,disabled,children}){
  const tabs = [{ id: 'input', label: inputLabel, icon: Table2 }, ...(sunset ? [{ id: 'catalog', label: 'DANHMUCHSNT', icon: Files }] : []), { id: '__forms', label: 'Phiếu', icon: FileText, group: true }, { id: 'config', label: sunset ? 'THÔNG TIN' : 'Cấu hình', icon: Settings2 }, { id: 'hsqc', label: 'HSQC', icon: Files }];
  return (
      <div className="px-4 md:px-6 pt-3 flex items-end gap-2 border-b border-slate-200 bg-slate-50">
        <div className="flex gap-1 overflow-x-auto min-w-0">
        {tabs.map((t) => {
          const TIcon = t.icon;
          if (t.group) return <FormsMenu key={t.id} items={forms} tab={tab} onPick={setTab} />;
          const active = tab === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-t-lg border border-b-0 whitespace-nowrap transition ${active ? 'bg-white text-indigo-700 border-slate-200 -mb-px' : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800'}`}>
              <TIcon className="w-4 h-4" />{t.label}
            </button>
          );
        })}
        </div>
        <div className="ml-auto flex items-center gap-3 pb-2 shrink-0">
          {children}
          {tab === 'input' && (
            <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm số phiếu, vật liệu, ghi chú..." className="pl-8 pr-3 py-2 text-sm border border-slate-200 rounded-xl w-64 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </div>
          )}
          <select
            aria-label="Công trình" disabled={disabled} value={selectedProject}
            onChange={(e) => { setActiveProject(e.target.value); }}
            className="px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-xl text-sm font-bold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {projects.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
          </select>
        </div>
      </div>

  );
}
