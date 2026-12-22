'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, ChevronLeft, ChevronRight, Download, ImagePlus, Loader2, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useStore } from '@/store/useStore';
import SlideStage from '@/components/study/SlideStage';
import { DANH_SACH } from '@/components/study/BaiTrinhChieu';
import { BO_CUC, CHUYEN, GIAO_DIEN, HIEU_UNG, danTrang, docMa } from '@/components/study/deck';
import { taoPptx } from '@/components/study/pptx';
import { BAI_MAU, DOAN_MAU, MAU_MOI, docBai, luuBai, xoaBai } from '@/components/study/deckStore';

const NUT = 'h-10 inline-flex items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:opacity-50';
const NUT_VIEN = `${NUT} border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100`;
const taoBai = (ma) => ({ id: crypto.randomUUID(), ma, anh: {}, sua: Date.now() });

async function docAnh(file) {
  const im = await createImageBitmap(file);
  const k = Math.min(1, 1920 / Math.max(im.width, im.height));
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * k);
  c.height = Math.round(im.height * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}

function TrinhChieu({ deck, anh, dau, onThoat }) {
  const [vt, setVt] = useState({ i: dau, buoc: 0 });
  const [hienGhiChu, setHienGhiChu] = useState(false);
  const goc = useRef(null);
  const thoat = useRef(null);
  thoat.current = () => onThoat(vt.i);

  const di = useCallback((huong) => setVt((v) => {
    const s = deck.slides[v.i];
    const tong = s.bam === 'co' && s.hieuung !== 'khong' ? danTrang(deck, v.i, anh).soBuoc : 0;
    if (huong > 0) {
      if (v.buoc < tong) return { ...v, buoc: v.buoc + 1 };
      return v.i < deck.slides.length - 1 ? { i: v.i + 1, buoc: 0 } : v;
    }
    if (tong && v.buoc > 0) return { ...v, buoc: v.buoc - 1 };
    return v.i > 0 ? { i: v.i - 1, buoc: 99 } : v;
  }), [deck, anh]);

  useEffect(() => {
    const el = goc.current;
    el.focus();
    let daMo = false;
    el.requestFullscreen?.().then(() => { daMo = true; }).catch(() => {});
    const doi = () => { if (daMo && !document.fullscreenElement) thoat.current(); };
    const phim = (e) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) di(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) di(-1);
      else if (e.key === 'Home') setVt({ i: 0, buoc: 0 });
      else if (e.key === 'End') setVt({ i: deck.slides.length - 1, buoc: 0 });
      else if (e.key.toLowerCase() === 'n') setHienGhiChu((x) => !x);
      else if (e.key === 'Escape') thoat.current();
      else return;
      e.preventDefault();
    };
    document.addEventListener('fullscreenchange', doi);
    window.addEventListener('keydown', phim);
    return () => {
      document.removeEventListener('fullscreenchange', doi);
      window.removeEventListener('keydown', phim);
      if (document.fullscreenElement === el) document.exitFullscreen().catch(() => {});
    };
  }, [deck, di]);

  // Lùi về slide trước thì hiện đủ các bước của slide đó.
  const soBuoc = danTrang(deck, vt.i, anh).soBuoc;
  useEffect(() => { if (vt.buoc > soBuoc) setVt((v) => ({ ...v, buoc: soBuoc })); }, [vt.buoc, soBuoc]);
  const ghiChu = deck.slides[vt.i].ghichu;

  return (
    <div ref={goc} tabIndex={-1} role="dialog" aria-label="Trình chiếu" onClick={() => di(1)}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black outline-none cursor-default">
      <div style={{ width: 'min(100vw, 177.78vh)' }}><SlideStage deck={deck} i={vt.i} anh={anh} buoc={vt.buoc} /></div>
      {hienGhiChu && (
        <div className="absolute inset-x-0 bottom-0 max-h-[35vh] overflow-auto bg-black/90 px-8 py-5 text-lg text-white whitespace-pre-wrap">
          {ghiChu.length ? ghiChu.join('\n') : 'Slide này chưa có ghi chú.'}
        </div>
      )}
    </div>
  );
}

export default function StudyPptView() {
  const openGlobalConfirm = useStore((s) => s.openGlobalConfirm);
  const [ds, setDs] = useState(null);
  const [id, setId] = useState(null);
  const [san, setSan] = useState(DANH_SACH[0].href); // href của bài viết sẵn đang chọn, rỗng là bài soạn bằng mã
  const khung = useRef(null);
  const [i, setI] = useState(0);
  const [luot, setLuot] = useState(0);
  const [chieu, setChieu] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);
  const [luu, setLuu] = useState('Đã lưu');
  const oMa = useRef(null);
  const chonAnh = useRef(null);
  const cho = useRef(null); // bản đang chờ ghi xuống IndexedDB

  useEffect(() => {
    let huy = false;
    docBai().catch(() => { toast.error('Trình duyệt không cho lưu. Bài soạn sẽ mất khi đóng tab.'); return []; }).then((bai) => {
      if (huy) return;
      const b = bai.length ? bai.sort((x, y) => y.sua - x.sua) : [taoBai(BAI_MAU)];
      setDs(b);
      setId(b[0].id);
    });
    return () => { huy = true; };
  }, []);

  const ghi = useCallback(() => {
    const b = cho.current;
    if (!b) return;
    clearTimeout(b.hen);
    cho.current = null;
    luuBai(b.bai).then(() => setLuu('Đã lưu')).catch(() => setLuu('Chưa lưu được'));
  }, []);
  useEffect(() => {
    window.addEventListener('pagehide', ghi);
    return () => { window.removeEventListener('pagehide', ghi); ghi(); };
  }, [ghi]);

  const bai = ds?.find((b) => b.id === id);
  const deck = useMemo(() => docMa(bai?.ma || ''), [bai?.ma]);
  const vt = Math.min(i, Math.max(0, deck.slides.length - 1));
  const canh = useMemo(() => [
    ...deck.loi.map((l) => ({ khoa: `Dòng ${l.dong}`, tin: l.tin })),
    ...deck.slides.flatMap((_, k) => danTrang(deck, k, bai?.anh).canh.map((tin) => ({ khoa: `Slide ${k + 1}`, tin, slide: k }))),
  ], [deck, bai?.anh]);

  if (!bai) return <p className="flex items-center gap-2 p-8 text-sm text-zinc-600"><Loader2 className="w-4 h-4 animate-spin" />Đang mở bài thuyết trình…</p>;

  const sua = (doi) => {
    const moi = { ...bai, ...doi, sua: Date.now() };
    setDs((x) => x.map((b) => (b.id === moi.id ? moi : b)));
    setLuu('Đang lưu…');
    clearTimeout(cho.current?.hen);
    cho.current = { bai: moi, hen: setTimeout(ghi, 500) };
  };
  const mo = (bId) => {
    ghi();
    if (DANH_SACH.some((b) => b.href === bId)) { setSan(bId); return; }
    setSan(''); setId(bId); setI(0);
  };
  const them = (ma) => { ghi(); setSan(''); const b = taoBai(ma); setDs((x) => [b, ...x]); setId(b.id); setI(0); luuBai(b).catch(() => setLuu('Chưa lưu được')); };
  const xoa = () => openGlobalConfirm(`Xóa bài "${deck.chung.ten}"? Không khôi phục lại được.`, async () => {
    clearTimeout(cho.current?.hen);
    cho.current = null;
    await xoaBai(bai.id).catch(() => {});
    const con = ds.filter((b) => b.id !== bai.id);
    const b = con.length ? con : [taoBai(MAU_MOI)];
    setDs(b);
    setId(b[0].id);
    setI(0);
  }, 'Xóa bài thuyết trình');

  // Đưa con trỏ tới slide k trong ô mã.
  const toiSlide = (k) => {
    setI(k);
    const o = oMa.current;
    if (!o || !deck.slides[k]) return;
    const dong = bai.ma.split('\n');
    const pos = dong.slice(0, deck.slides[k].dong).join('\n').length + 1;
    o.setSelectionRange(pos, pos);
    o.scrollTop = (deck.slides[k].dong - 1) * 22;
  };
  const theoConTro = (e) => {
    const dong = e.target.value.slice(0, e.target.selectionStart).split('\n').length;
    const k = deck.slides.findLastIndex((s) => s.dong <= dong);
    if (k >= 0 && k !== vt) setI(k);
  };
  const themSlide = (bc) => {
    const dong = bai.ma.replace(/\s+$/, '').split('\n');
    const sau = deck.slides[vt + 1] ? deck.slides[vt + 1].dong - 1 : dong.length;
    const truoc = dong.slice(0, sau).join('\n').replace(/\s+$/, '');
    sua({ ma: `${truoc}\n\n---\nbố cục: ${BO_CUC[bc]}\n${DOAN_MAU[bc]}\n\n${dong.slice(sau).join('\n')}` });
    setI(deck.slides.length ? vt + 1 : 0);
  };
  const datChung = (khoa, nhan, giaTri) => {
    const dong = bai.ma.split('\n');
    const het = deck.slides[0] ? deck.slides[0].dong - 1 : dong.length;
    const k = dong.slice(0, het).findIndex((d) => d.trim().toLowerCase().normalize('NFC').startsWith(`${nhan}:`));
    if (k >= 0) dong[k] = `${nhan}: ${giaTri}`; else dong.unshift(`${nhan}: ${giaTri}`);
    sua({ ma: dong.join('\n') });
    if (khoa !== 'giaodien') setLuot((x) => x + 1);
  };
  const chen = async (files) => {
    const anh = { ...bai.anh };
    let cuoi = '';
    for (const f of files) {
      try { cuoi = f.name.normalize('NFC'); anh[cuoi] = await docAnh(f); } catch { toast.error(`Không đọc được ảnh ${f.name}`); cuoi = ''; }
    }
    if (!cuoi) return;
    // Gắn ảnh cuối vào slide đang chọn, thay dòng ảnh cũ nếu có.
    const dong = bai.ma.split('\n');
    const s = deck.slides[vt];
    if (s) {
      const het = deck.slides[vt + 1] ? deck.slides[vt + 1].dong - 1 : dong.length;
      const k = dong.findIndex((d, j) => j >= s.dong && j < het && /^\s*ảnh\s*:/i.test(d.normalize('NFC')));
      if (k >= 0) dong[k] = `ảnh: ${cuoi}`; else dong.splice(s.dong, 0, `ảnh: ${cuoi}`);
    }
    sua({ anh, ma: dong.join('\n') });
    if (s && !['bia', 'y', 'anh'].includes(s.bocuc)) toast('Ảnh chỉ hiện ở bố cục bìa, ý và ảnh.');
  };
  const xuat = async () => {
    setDangXuat(true);
    try {
      const url = URL.createObjectURL(await taoPptx(deck, bai.anh));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${deck.chung.ten.replace(/[<>:"/\\|?*]/g, ' ').trim() || 'Bài thuyết trình'}.pptx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast.success('Đã xuất file PowerPoint');
    } catch (e) {
      console.error(e);
      toast.error(e.message || 'Không xuất được file PowerPoint', { duration: 7000 });
    } finally { setDangXuat(false); }
  };

  // Bài viết sẵn chạy trong khung riêng, phím bấm phải vào đúng khung đó.
  const chieuSan = () => {
    const k = khung.current;
    k.requestFullscreen?.().catch(() => {});
    k.contentWindow.focus();
  };
  const oChon = (
    <select aria-label="Chọn bài thuyết trình" value={san || id} onChange={(e) => mo(e.target.value)} className="h-10 min-w-0 flex-1 basis-60 max-w-md rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold">
      {DANH_SACH.map((b) => <option key={b.href} value={b.href}>{b.ten}</option>)}
      {ds.map((b) => <option key={b.id} value={b.id}>{docMa(b.ma).chung.ten}</option>)}
    </select>
  );

  if (san) {
    return (
      <div className="p-4 md:p-6 space-y-4">
        <header className="flex flex-wrap items-center gap-2">
          <h1 className="sr-only">Trình chiếu bài viết sẵn</h1>
          {oChon}
          <button type="button" onClick={() => them(MAU_MOI)} className={NUT_VIEN}><Plus className="w-4 h-4" />Bài mới</button>
          <button type="button" onClick={chieuSan} className={`${NUT} ml-auto bg-black text-white hover:bg-zinc-800`}><Play className="w-4 h-4" />Trình chiếu</button>
        </header>
        <iframe ref={khung} key={san} src={san} allow="fullscreen; autoplay" title={DANH_SACH.find((b) => b.href === san).ten}
          className="block aspect-video w-full rounded-xl border border-zinc-300 bg-black" />
        <p className="text-sm text-zinc-600">{DANH_SACH.find((b) => b.href === san).mota}. Esc để thoát toàn màn hình.</p>
      </div>
    );
  }

  const co = deck.slides.length > 0;
  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="sr-only">Soạn PPT bằng mã</h1>
        {oChon}
        <button type="button" onClick={() => them(MAU_MOI)} className={NUT_VIEN}><Plus className="w-4 h-4" />Bài mới</button>
        <button type="button" onClick={() => them(BAI_MAU)} className={NUT_VIEN}>Mở bài mẫu</button>
        <button type="button" onClick={xoa} title="Xóa bài này" aria-label="Xóa bài này" className={NUT_VIEN}><Trash2 className="w-4 h-4" /></button>
        <span role="status" className={`text-xs ${luu === 'Chưa lưu được' ? 'font-bold text-rose-700' : 'text-zinc-500'}`}>{luu}</span>
        <div className="ml-auto flex gap-2">
          <button type="button" disabled={!co} onClick={() => setChieu(true)} className={NUT_VIEN}><Play className="w-4 h-4" />Trình chiếu</button>
          <button type="button" disabled={!co || dangXuat} onClick={xuat} className={`${NUT} bg-black text-white hover:bg-zinc-800`}>
            {dangXuat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}{dangXuat ? 'Đang xuất…' : 'Xuất PPTX'}
          </button>
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(340px,2fr)_3fr]">
        <section className="order-2 xl:order-1 min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2">
            <select aria-label="Thêm slide" value="" onChange={(e) => themSlide(e.target.value)} className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold">
              <option value="" disabled>Thêm slide…</option>
              {Object.entries(BO_CUC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button type="button" onClick={() => chonAnh.current.click()} className={NUT_VIEN}><ImagePlus className="w-4 h-4" />Chèn ảnh</button>
            <input ref={chonAnh} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; chen(f); }} />
          </div>
          <textarea ref={oMa} value={bai.ma} spellCheck={false} aria-label="Mã bài thuyết trình"
            onChange={(e) => sua({ ma: e.target.value })} onClick={theoConTro} onKeyUp={theoConTro}
            style={{ fontFamily: 'Consolas, "Cascadia Mono", monospace', lineHeight: '22px', tabSize: 2 }}
            className="block h-[60vh] w-full resize-y rounded-xl border border-zinc-300 bg-zinc-950 p-4 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600" />
          <details className="rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700">
            <summary className="cursor-pointer font-semibold text-zinc-900">Cách viết mã</summary>
            <ul className="mt-3 space-y-1.5">
              <li><code>---</code> bắt đầu slide mới</li>
              <li><code># Tiêu đề</code>, <code>## Dòng phụ</code>, <code>### Tên cột</code></li>
              <li><code>- Ý chính | Giải thích</code> cho ý, thẻ, số, mốc, biểu đồ</li>
              <li><code>&gt; Câu trích</code> và <code>| ô | ô |</code> cho bảng</li>
              <li><code>bố cục:</code> {Object.values(BO_CUC).join(', ')}</li>
              <li><code>chuyển:</code> {Object.values(CHUYEN).join(', ')}</li>
              <li><code>hiệu ứng:</code> {Object.values(HIEU_UNG).join(', ')}</li>
              <li><code>bấm: có</code> để từng ý hiện theo mỗi lần bấm</li>
              <li><code>kiểu:</code> cột, đường, tròn. <code>nhãn: A | B</code> đặt tên từng chuỗi số liệu</li>
              <li><code>ghi chú:</code> lời nói, <code>nguồn:</code> dòng nguồn, <code>ảnh:</code> tên ảnh đã chèn hoặc link</li>
            </ul>
            <p className="mt-3">Khi trình chiếu: phím mũi tên hoặc bấm chuột để chuyển, N để xem ghi chú, Esc để thoát.</p>
          </details>
        </section>

        <section className="order-1 xl:order-2 min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2">
            {[['giaodien', 'giao diện', 'Giao diện', Object.fromEntries(Object.entries(GIAO_DIEN).map(([k, v]) => [k, v.ten]))], ['chuyen', 'chuyển', 'Chuyển slide', CHUYEN], ['hieuung', 'hiệu ứng', 'Hiệu ứng', HIEU_UNG]].map(([k, nhan, ten, chon]) => (
              <label key={k} className="flex items-center gap-2 text-sm text-zinc-700">{ten}
                <select value={deck.chung[k]} onChange={(e) => datChung(k, nhan, chon[e.target.value])} className="h-10 rounded-lg border border-zinc-300 bg-white px-2 text-sm font-semibold text-zinc-900">
                  {Object.entries(chon).map(([a, b]) => <option key={a} value={a}>{b}</option>)}
                </select>
              </label>
            ))}
          </div>
          {co ? (
            <>
              <div className="overflow-hidden rounded-xl border border-zinc-300"><SlideStage deck={deck} i={vt} anh={bai.anh} luot={luot} /></div>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Slide trước" disabled={vt === 0} onClick={() => toiSlide(vt - 1)} className={NUT_VIEN}><ChevronLeft className="w-4 h-4" /></button>
                <span className="text-sm tabular-nums text-zinc-700">{vt + 1} / {deck.slides.length}</span>
                <button type="button" aria-label="Slide sau" disabled={vt >= deck.slides.length - 1} onClick={() => toiSlide(vt + 1)} className={NUT_VIEN}><ChevronRight className="w-4 h-4" /></button>
                <button type="button" onClick={() => setLuot((x) => x + 1)} className={`${NUT_VIEN} ml-auto`}><RotateCcw className="w-4 h-4" />Xem lại hiệu ứng</button>
              </div>
            </>
          ) : <p className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-600">Chưa có slide nào. Chọn Thêm slide để bắt đầu.</p>}
          {canh.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              {canh.map((c) => (
                <li key={c.khoa + c.tin} className="flex gap-2"><AlertTriangle className="mt-0.5 w-4 h-4 shrink-0" /><span>
                  {c.slide === undefined ? <b>{c.khoa}</b> : <button type="button" className="font-bold underline" onClick={() => toiSlide(c.slide)}>{c.khoa}</button>}: {c.tin}
                </span></li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {deck.slides.map((s, k) => (
              <button key={k} type="button" onClick={() => toiSlide(k)} aria-label={`Slide ${k + 1}: ${s.tieuDe || BO_CUC[s.bocuc]}`} aria-current={k === vt}
                className={`overflow-hidden rounded-lg border-2 ${k === vt ? 'border-blue-600' : 'border-zinc-200 hover:border-zinc-400'}`}>
                <SlideStage deck={deck} i={k} anh={bai.anh} tinh />
              </button>
            ))}
          </div>
        </section>
      </div>
      {chieu && <TrinhChieu deck={deck} anh={bai.anh} dau={vt} onThoat={(k) => { setChieu(false); setI(k); }} />}
    </div>
  );
}
