'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, ExternalLink, File, FileAudio, FileImage, FileSpreadsheet, FileText, Folder, Loader2, Presentation, RefreshCw, Search, Upload } from 'lucide-react';
import BaiTrinhChieu from '@/components/study/BaiTrinhChieu';

const TEN_MON = {
  triet: 'Triết học',
  ppnc: 'Phương pháp nghiên cứu',
  qltcdnxd: 'QLTCDNXD',
};

const LOAI = [
  [/\.(pdf|docx?|txt|md)$/i, FileText],
  [/\.pptx?$/i, Presentation],
  [/\.(xlsx?|csv)$/i, FileSpreadsheet],
  [/\.(png|jpe?g|webp|gif)$/i, FileImage],
  [/\.(mp3|m4a)$/i, FileAudio],
];
const XEM_DUOC = /\.(pdf|png|jpe?g|webp|gif|mp3|m4a|mp4|txt|md)$/i;

const co = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const khongDau = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export default function StudyDocsView({ mon }) {
  const [data, setData] = useState(null);
  const [loi, setLoi] = useState('');
  const [tim, setTim] = useState('');
  const [dich, setDich] = useState('');
  const [dangTai, setDangTai] = useState(false);
  const [keo, setKeo] = useState(false);
  const chonFile = useRef(null);

  const nap = useCallback(async () => {
    setLoi('');
    try {
      const r = await fetch(`/api/study?mon=${mon}`, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message);
      setData(j);
    } catch (e) {
      setData(null);
      setLoi(e.message || 'Không đọc được thư mục tài liệu.');
    }
  }, [mon]);

  useEffect(() => { nap(); }, [nap]);

  const nhom = useMemo(() => {
    const k = khongDau(tim.trim());
    const m = new Map(k ? [] : [['', []], ...(data?.dirs || []).map((d) => [d, []])]);
    for (const f of data?.files || []) {
      if (k && !khongDau(f.path).includes(k)) continue;
      if (!m.has(f.dir)) m.set(f.dir, []);
      m.get(f.dir).push(f);
    }
    return [...m]
      .filter(([d, fs]) => d || fs.length)
      .sort(([a], [b]) => a.localeCompare(b, 'vi', { numeric: true }))
      .map(([d, fs]) => [d, fs.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))]);
  }, [data, tim]);

  const them = async (files) => {
    if (!files.length || dangTai) return;
    setDangTai(true);
    let xong = 0;
    for (const f of files) {
      try {
        const q = new URLSearchParams({ mon, dir: dich, name: f.name });
        const r = await fetch(`/api/study?${q}`, { method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } });
        if (!r.ok) throw new Error((await r.json()).message);
        xong += 1;
      } catch (e) {
        toast.error(e.message || `Không thêm được ${f.name}`, { duration: 6000 });
      }
    }
    if (xong) toast.success(`Đã thêm ${xong} tài liệu`);
    setDangTai(false);
    nap();
  };

  const link = (f) => `/api/study?${new URLSearchParams({ mon, file: f.path })}`;

  return (
    <div className="min-h-full p-5 md:p-8 space-y-5"
      onDragOver={(e) => { if (data) { e.preventDefault(); setKeo(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setKeo(false); }}
      onDrop={(e) => { if (data) { e.preventDefault(); setKeo(false); them([...e.dataTransfer.files]); } }}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-zinc-900">{TEN_MON[mon]}</h1>
          <p className="mt-1 text-sm text-zinc-600 break-all">{data ? `${data.files.length} tài liệu trong ${data.thuMuc}` : 'Học kỳ 1'}</p>
        </div>
        {data && (
          <div className="flex flex-wrap items-center gap-2">
            {data.dirs.length > 0 && (
              <select aria-label="Thư mục sẽ thêm tài liệu vào" value={dich} onChange={(e) => setDich(e.target.value)}
                className="h-10 max-w-56 rounded-lg border border-zinc-300 bg-white px-3 text-sm">
                <option value="">Thêm vào thư mục gốc</option>
                {data.dirs.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            )}
            <button type="button" onClick={() => chonFile.current.click()} disabled={dangTai}
              className="h-10 inline-flex items-center gap-2 rounded-lg bg-black px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50">
              {dangTai ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}{dangTai ? 'Đang thêm…' : 'Thêm tài liệu'}
            </button>
            <input ref={chonFile} type="file" multiple className="hidden" onChange={(e) => { const fs = [...e.target.files]; e.target.value = ''; them(fs); }} />
          </div>
        )}
      </header>

      <BaiTrinhChieu mon={mon} />

      {loi && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {loi}<button type="button" onClick={nap} className="font-bold underline">Thử lại</button>
        </div>
      )}
      {!data && !loi && <p className="flex items-center gap-2 text-sm text-zinc-600"><Loader2 className="w-4 h-4 animate-spin" />Đang đọc thư mục…</p>}

      {data && data.files.length > 0 && (
        <div className="flex items-center gap-2">
          <label className="relative block flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3 w-4 h-4 text-zinc-500" />
            <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm tài liệu" aria-label="Tìm tài liệu"
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 text-sm" />
          </label>
          <button type="button" onClick={nap} title="Đọc lại thư mục" aria-label="Đọc lại thư mục" className="h-10 w-10 grid place-items-center rounded-lg border border-zinc-300 hover:bg-zinc-100"><RefreshCw className="w-4 h-4" /></button>
        </div>
      )}

      {data && (
        <div className={`rounded-2xl ${keo ? 'outline outline-2 outline-offset-4 outline-blue-600' : ''}`}>
          {data.files.length === 0 && (
            <div className="rounded-2xl border border-dashed border-zinc-300 px-6 py-14 text-center text-sm text-zinc-600">
              Môn này chưa có tài liệu. Kéo file vào đây hoặc bấm Thêm tài liệu.
            </div>
          )}
          {data.files.length > 0 && nhom.length === 0 && <p className="text-sm text-zinc-600">Không có tài liệu nào khớp “{tim}”.</p>}
          {data.files.length > 0 && nhom.map(([dir, files]) => (
            <section key={dir} className="mb-6">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-zinc-800"><Folder className="w-4 h-4 text-zinc-500" />{dir ? dir.split('/').join(' / ') : 'Thư mục gốc'}</h2>
              {files.length === 0 ? <p className="pl-6 text-sm text-zinc-500">Chưa có file.</p> : (
                <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                  {files.map((f) => {
                    const Icon = LOAI.find(([re]) => re.test(f.name))?.[1] || File;
                    const xem = XEM_DUOC.test(f.name);
                    return (
                      <li key={f.path}>
                        <a href={link(f)} {...(xem ? { target: '_blank', rel: 'noreferrer' } : { download: f.name })}
                          className="group flex items-center gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                          <Icon className="w-5 h-5 shrink-0 text-zinc-500" />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words font-medium text-zinc-900">{f.name}</span>
                            <span className="text-xs text-zinc-500">{co(f.size)}, sửa ngày {new Date(f.mtime).toLocaleDateString('vi-VN')}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-zinc-600 group-hover:text-black">
                            {xem ? <><ExternalLink className="w-4 h-4" />Xem</> : <><Download className="w-4 h-4" />Tải về</>}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
