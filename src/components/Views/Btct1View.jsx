'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, FileText, Loader2, PencilRuler, RotateCcw } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { laAdmin } from '@/lib/roles';
import { KIEU_RAI, MAT_BANG, goi, svgRaPng, taiXuong } from '@/components/btct1/engine';

const KHOA = 'btct1-nhap';
const TU_CHON = { hb: '', bdp: '', hdp: '', bdc: '', hdc: '', chon: {} };
const RONG = {
  mat_bang: MAT_BANG[0].id, nhip_l2: '5', nhip_3l1: '3', ban_de: '', stt: '', ma_de: '', L1: '', L2: '', ptc: '', n: '1,2',
  sv: '', mssv: '', gvhd: '', ngay: '',
  cadScaleRev: 5, cad_auto_layout: true, cad_tl_dam: '20', cad_tl_mc_dc: '20', cad_tl_san: '15', cad_tl_mb: '', cad_tl_bp: '25', cad_tl_bc: '25', cad_tl_treo: '20', cad_co_bang: '100',
  cad_truong: '', cad_khoa: '', cad_bo_mon: '', cad_ten: '', cad_nhom: '', cad_nhan: '', cad_xong: '',
  bo_tri: { kieu: 'gom', mau: 1 }, ...TU_CHON,
};
const PAPER_SCALES = [
  ['cad_tl_mb', 'Mặt bằng sàn', '100', '100'],
  ['cad_tl_dam', 'Mặt cắt dầm phụ', '20', '20'],
  ['cad_tl_mc_dc', 'Mặt cắt dầm chính', '20', '20'],
  ['cad_tl_san', 'Mặt cắt sàn', '15', '15'],
  ['cad_tl_bp', 'Biểu đồ bao dầm phụ', '25', '25'],
  ['cad_tl_bc', 'Biểu đồ bao dầm chính', '25', '25'],
  ['cad_tl_treo', 'Chi tiết cốt treo', '20', '20'],
];
const CAD_FIELDS = [
  ['cad_truong', 'Trường'], ['cad_khoa', 'Khoa'], ['cad_bo_mon', 'Bộ môn'],
  ['cad_ten', 'Tên bản vẽ'], ['cad_nhom', 'Nhóm'], ['cad_nhan', 'Ngày nhận đề'],
  ['cad_xong', 'Ngày hoàn thành'],
];
const TEN_HINH = {
  '01': 'Mặt bằng kết cấu', '02': 'Cấu tạo sàn', '03': 'Nhịp bản', '04': 'Mô men bản', '05': 'Mặt bằng thép sàn', '06': 'Mặt cắt sàn 1-1',
  '07': 'Mặt cắt sàn 2-2', '08': 'Uốn móc', '09': 'Thống kê thép sàn', 10: 'Sơ đồ dầm phụ', 11: 'Bao mô men dầm phụ', 12: 'Bao lực cắt dầm phụ',
  13: 'Tiết diện tính dầm phụ', 14: 'Bố trí thép dầm phụ', 16: 'Điểm cắt dầm phụ', 17: 'Biểu đồ vật liệu, thép dầm phụ', 18: 'Mặt cắt dầm phụ',
  33: 'Thống kê dầm phụ', 19: 'Sơ đồ dầm chính', 20: 'Trường hợp tải', '21a': 'M trường hợp tải (1)', '21b': 'M trường hợp tải (2)',
  '22a': 'M tổ hợp (1)', '22b': 'M tổ hợp (2)', 23: 'Bao mô men dầm chính', 24: 'Mô men mép gối', '25a': 'Q tổ hợp (1)', '25b': 'Q tổ hợp (2)',
  26: 'Bao lực cắt dầm chính', 27: 'Tiết diện tính dầm chính', 28: 'Bố trí thép dầm chính', 29: 'Cốt treo', 30: 'Điểm cắt dầm chính',
  31: 'Biểu đồ vật liệu, thép dầm chính', 32: 'Mặt cắt dầm chính', 34: 'Thống kê dầm chính',
};
const DAM = [
  { nhom: 'dp', ten: 'Dầm phụ', dk: [14, 16, 18, 20, 22, 25], thanh: [['nb', 'Nhịp biên'], ['gb', 'Gối B'], ['ng', 'Nhịp giữa'], ['gc', 'Gối C']],
    dai: [['s1', 'Đai gần gối'], ['s2', 'Đai giữa nhịp']] },
  { nhom: 'dc', ten: 'Dầm chính', dk: [16, 18, 20, 22, 25, 28], thanh: [['nb', 'Nhịp biên'], ['g', 'Gối B, C'], ['ng', 'Nhịp giữa']],
    dai: [['s1', 'Đai gần gối B, C'], ['sA', 'Đai gần gối biên'], ['s2', 'Đai giữa nhịp']] },
];
const BUOC_SAN = [70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200];
const BUOC_DAI = [80, 100, 120, 150, 200, 250, 300];
const O = 'w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-black/20 focus:border-zinc-400';

const so = (v) => String(v ?? '').replace(',', '.').trim();
const vn = (v, n) => Number(v).toLocaleString('vi-VN', n === undefined ? {} : { minimumFractionDigits: n, maximumFractionDigits: n });

function Nhap({ nhan, donVi, ...p }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-zinc-600 mb-1">{nhan}{donVi && <span className="font-normal text-zinc-500"> ({donVi})</span>}</span>
      <input className={O} {...p} />
    </label>
  );
}

function Khoi({ ten, children, moSan = true }) {
  const [mo, setMo] = useState(moSan);
  return (
    <section className="border-b border-zinc-200 last:border-0">
      <button type="button" aria-expanded={mo} onClick={() => setMo(!mo)} className="w-full flex items-center justify-between py-3 text-sm font-bold text-zinc-900">
        {ten}<ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${mo ? 'rotate-180' : ''}`} />
      </button>
      {mo && <div className="pb-4 space-y-3">{children}</div>}
    </section>
  );
}

function Bang({ ten, cot, dong }) {
  return (
    <div>
      <h3 className="text-sm font-bold text-zinc-900 mb-2">{ten}</h3>
      <div className="overflow-x-auto border border-zinc-200 rounded-xl">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-zinc-600 text-xs">
            <tr>{cot.map((c, i) => <th key={c} className={`px-3 py-2 font-semibold whitespace-nowrap ${i ? 'text-right' : 'text-left'}`}>{c}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 tabular-nums">
            {dong.map((r) => (
              <tr key={r[0]}>{r.map((v, i) => <td key={cot[i]} className={`px-3 py-2 whitespace-nowrap ${i ? 'text-right text-zinc-900' : 'text-left text-zinc-700'}`}>{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Chon({ value, ds, onChange, nhan }) {
  const muc = ds.includes(value) ? ds : [...ds, value].sort((a, b) => a - b);
  return (
    <select aria-label={nhan} value={value} onChange={(e) => onChange(Number(e.target.value))} className="px-1 py-1 border border-zinc-200 rounded-md text-sm bg-white">
      {muc.map((d) => <option key={d} value={d}>{d}</option>)}
    </select>
  );
}

function Dong({ ten, children }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-zinc-600">{ten}</span>
      <span className="whitespace-nowrap">{children}</span>
    </div>
  );
}

function Cho({ children }) {
  return <p role="status" className="flex items-center gap-2 text-sm text-zinc-600"><Loader2 className="w-4 h-4 animate-spin" />{children}</p>;
}

function ChinhThep({ chon, sua }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-bold text-zinc-700 pt-1">Thép sàn</p>
      {[['s1', 'Nhịp biên, gối 2'], ['s2', 'Nhịp giữa, gối giữa']].map(([k, t]) => {
        const v = chon.san[k];
        return (
          <Dong key={k} ten={t}>
            Ø<Chon nhan={`${t}: đường kính`} ds={[8, 10]} value={v[0]} onChange={(x) => sua('san', k, [x, v[1]])} />
            {' a'}<Chon nhan={`${t}: khoảng cách`} ds={BUOC_SAN} value={v[1]} onChange={(x) => sua('san', k, [v[0], x])} />
          </Dong>
        );
      })}
      {DAM.map(({ nhom, ten, dk, thanh, dai }) => (
        <React.Fragment key={nhom}>
          <p className="text-xs font-bold text-zinc-700 pt-1">{ten}</p>
          {thanh.map(([k, t]) => {
            const v = chon[nhom][k];
            const haiLop = nhom === 'dc' && k !== 'ng';
            const doi = (i, x) => sua(nhom, k, v.map((a, j) => (j === i ? x : a)));
            return (
              <Dong key={k} ten={t}>
                {haiLop ? 4 : 2}Ø<Chon nhan={`${ten}, ${t}: đường kính thanh chính`} ds={dk} value={v[0]} onChange={(x) => doi(0, x)} />
                {' + '}<Chon nhan={`${ten}, ${t}: số thanh thêm`} ds={haiLop ? [2, 3, 4] : [1, 2]} value={v[1]} onChange={(x) => doi(1, x)} />
                Ø<Chon nhan={`${ten}, ${t}: đường kính thanh thêm`} ds={dk} value={v[2]} onChange={(x) => doi(2, x)} />
              </Dong>
            );
          })}
          {dai.map(([k, t]) => (
            <Dong key={k} ten={t}>a<Chon nhan={`${ten}, ${t}`} ds={BUOC_DAI} value={chon[nhom][k]} onChange={(x) => sua(nhom, k, x)} /></Dong>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
}

function KetQua({ kq }) {
  const { tiet_dien: td, tai } = kq;
  const bt = kq.khoi_luong.reduce((a, r) => a + r.bt, 0);
  const thep = kq.khoi_luong.reduce((a, r) => a + r.thep, 0);
  const cotUon = ['Tiết diện', 'M (kNm)', 'As tính (mm²)', 'Chọn', 'As chọn (mm²)'];
  const uon = (r) => [r.ten, vn(r.M, 1), vn(r.As, 0), r.chon, vn(r.Asc, 0)];
  return (
    <div className="p-4 md:p-6 space-y-6">
      <dl className="grid grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-3 text-sm">
        {[['Sàn dày', `${td.hb} mm`], ['Dầm phụ', `${td.bdp}×${td.hdp} mm`], ['Dầm chính', `${td.bdc}×${td.hdc} mm`], ['Tải bản qs', `${vn(tai.qs, 2)} kN/m²`],
          ['Dầm phụ g / p', `${vn(tai.gdp, 2)} / ${vn(tai.pdp, 2)} kN/m`], ['Dầm chính G / P', `${vn(tai.G, 1)} / ${vn(tai.P, 1)} kN`],
          ['Bê tông', `${vn(bt, 1)} m³`], ['Cốt thép', `${vn(thep, 0)} kg`]].map(([a, b]) => (
            <div key={a}><dt className="text-xs text-zinc-500">{a}</dt><dd className="font-bold text-zinc-900 tabular-nums">{b}</dd></div>
        ))}
      </dl>
      <Bang ten="Thép sàn" cot={cotUon} dong={kq.san.map(uon)} />
      <Bang ten="Thép dọc dầm phụ" cot={[...cotUon, '[M] (kNm)']} dong={kq.dp.map((r) => [...uon(r), vn(r.Mu, 1)])} />
      <Bang ten="Thép dọc dầm chính" cot={[...cotUon, '[M] (kNm)']} dong={kq.dc.map((r) => [...uon(r), vn(r.Mu, 1)])} />
      <Bang ten="Cốt đai và cốt treo" cot={['Đoạn', 'Lực (kN)', 'Chọn', 'Mức sử dụng']} dong={kq.dai.map((r) => [r.ten, vn(r.Q, 1), r.chon, `${vn(r.ti_so * 100, 0)}%`])} />
      <Bang ten="Khối lượng" cot={['Cấu kiện', 'Bê tông (m³)', 'Cốt thép (kg)']} dong={kq.khoi_luong.map((r) => [r.ten, vn(r.bt, 2), vn(r.thep, 0)])} />
    </div>
  );
}

const NHOM_HINH = {
  'bao-dam-chinh': ['23_bao_M_dam_chinh', '31_vat_lieu_dam_chinh'],
  'mat-cat-san': ['06_mat_cat_1_1', '07_mat_cat_2_2'],
};

function XemHinh({ hinh, i, setI, nhom }) {
  const ds = !hinh ? [] : NHOM_HINH[nhom]?.filter((k) => hinh[k]) || Object.keys(hinh);
  const viTri = Math.min(i, Math.max(0, ds.length - 1));
  if (!ds[viTri]) return <div className="p-4 md:p-6"><Cho>Đang vẽ…</Cho></div>;
  const nut = 'p-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 disabled:opacity-30';
  return (
    <div className="p-4 md:p-6">
      <div className="flex items-center gap-2 mb-4">
        <button type="button" aria-label="Hình trước" disabled={viTri === 0} onClick={() => setI(viTri - 1)} className={nut}><ChevronLeft className="w-4 h-4" /></button>
        <select aria-label="Chọn hình" className={`${O} max-w-sm`} value={viTri} onChange={(e) => setI(Number(e.target.value))}>
          {ds.map((k, j) => <option key={k} value={j}>{`${j + 1}. ${TEN_HINH[k.split('_')[0]] || k}`}</option>)}
        </select>
        <button type="button" aria-label="Hình sau" disabled={viTri === ds.length - 1} onClick={() => setI(viTri + 1)} className={nut}><ChevronRight className="w-4 h-4" /></button>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[640px] [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: hinh[ds[viTri]].svg }} />
      </div>
    </div>
  );
}

const TRANG_THAI_PDF = {
  ready: 'Chuẩn bị số liệu', compute: 'Tính theo đề đang chọn', figures: 'Đã dựng các hình',
  guide: 'Đang soạn hướng dẫn', layout: 'Đã dàn tờ A1', plot: 'AutoCAD đang in PDF', illustrations: 'Đang dựng hình minh họa',
  word: 'Word đang khởi động', opening: 'Word đang mở thuyết minh', contents: 'Word đang cập nhật mục lục',
  save: 'Word đang xuất từng nhóm trang', merge: 'Đang ghép các trang PDF', verify: 'Đang kiểm tra tệp', done: 'PDF đã sẵn sàng',
};

async function docLuongPdf(response, onProgress) {
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) return response.blob();
  const reader = response.body.getReader();
  const decode = new TextDecoder();
  let pending = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw Error('Luồng tạo PDF kết thúc trước khi có tệp.');
    pending += decode.decode(value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.error) throw Error(event.error);
      if (event.pdf) {
        const bytes = Uint8Array.from(atob(event.pdf), (c) => c.charCodeAt(0));
        return new Blob([bytes], { type: 'application/pdf' });
      }
      if (Number.isInteger(event.progress)) onProgress({ value: event.progress, stage: event.stage });
    }
  }
}

function XemPdf({ kind, data, ten, khoa }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ value: 0, stage: 'ready' });
  const [error, setError] = useState('');
  const ctrl = useRef(null);
  const fileUrl = useRef('');
  useEffect(() => () => {
    ctrl.current?.abort();
    if (fileUrl.current) URL.revokeObjectURL(fileUrl.current);
  }, []);
  const file = kind === 'cad' ? 'Bản vẽ' : kind === 'guide' ? 'Hướng dẫn' : 'Thuyết minh';
  const tao = async () => {
    if (ctrl.current) return;
    const req = new AbortController();
    ctrl.current = req;
    setBusy(true);
    setProgress({ value: 0, stage: 'ready' });
    setError('');
    try {
      const res = await fetch('/api/btct1/pdf', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
        body: JSON.stringify({ kind, data }), signal: req.signal,
      });
      if (!res.ok) throw Error((await res.json().catch(() => ({}))).message || 'Chưa tạo được PDF.');
      const b = await docLuongPdf(res, (next) => { if (!req.signal.aborted) setProgress(next); });
      if (req.signal.aborted) return;
      if (fileUrl.current) URL.revokeObjectURL(fileUrl.current);
      fileUrl.current = URL.createObjectURL(b);
      setUrl(fileUrl.current);
      setProgress({ value: 100, stage: 'done' });
    } catch (e) {
      if (!req.signal.aborted) setError(e.message);
    } finally {
      if (!req.signal.aborted) setBusy(false);
      ctrl.current = null;
    }
  };
  return (
    <section className="space-y-4 p-4 md:p-6" aria-label={file + ' PDF'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">{kind === 'guide' ? 'Hướng dẫn hiểu đồ án BTCT1' : 'PDF ' + file.toLowerCase()}</h2>
          <p className="mt-1 text-sm text-zinc-600">{kind === 'cad' ? 'Tờ A1 ngang, đúng layout BTCT1-A1 và thông tin khung tên đang điền.' : kind === 'guide' ? 'Giải thích nguồn gốc số liệu, công thức thay số, lý do chọn thép và cách đọc bản vẽ. PDF A4 theo đề đang chọn.' : 'Thuyết minh theo đề đang chọn, có công thức, bảng tính và hình vẽ.'}</p>
        </div>
        {url ? (
          <a download={file + ' ' + ten + '.pdf'} href={url} className="rounded-xl bg-black px-4 py-2 text-sm font-bold text-white">Tải PDF</a>
        ) : (
          <button type="button" disabled={khoa || busy} onClick={tao} className="rounded-xl bg-black px-4 py-2 text-sm font-bold text-white disabled:opacity-40">{busy ? 'Đang tạo PDF…' : 'Tạo PDF để xem'}</button>
        )}
      </div>
      {(busy || url || error) && (
        <div className="w-full max-w-md space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span role="status" className="text-zinc-600">{error ? 'Chưa hoàn tất' : TRANG_THAI_PDF[progress.stage]}</span>
            <span className="font-semibold tabular-nums text-zinc-800">{progress.value}%</span>
          </div>
          <progress aria-label="Tiến trình tạo PDF" value={progress.value} max="100" className="block h-2 w-full overflow-hidden rounded-full" style={{ accentColor: error ? '#be123c' : '#4f46e5' }} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {url && <iframe title={file + ' PDF'} src={url} className="w-full rounded-xl border border-zinc-200" style={{ height: '75vh', minHeight: 460 }} />}
    </section>
  );
}

function MatBangNhapNhip({ f }) {
  const x = Number(f.nhip_l2), y = Number(f.nhip_3l1);
  const l1 = Number(so(f.L1)), l2 = Number(so(f.L2));
  if (![x, y].every((n) => Number.isInteger(n) && n >= 1 && n <= 12) || ![l1, l2].every((n) => Number.isFinite(n) && n > 0 && n <= 100)) {
    return <p role="status" className="p-5 text-sm text-amber-800">Nhập số nhịp nguyên từ 1 đến 12 cho mỗi phương và chiều dài L1, L2 lớn hơn 0, tối đa 100 m.</p>;
  }
  const dx = x * l2, dy = y * 3 * l1;
  const s = Math.min(640 / dx, 360 / dy);
  const w = dx * s, h = dy * s, left = (760 - w) / 2, top = (470 - h) / 2;
  const xs = Array.from({ length: x + 1 }, (_, i) => left + i * w / x);
  const ys = Array.from({ length: y + 1 }, (_, i) => top + i * h / y);
  const phu = Array.from({ length: y * 3 + 1 }, (_, i) => i).filter((i) => i % 3 !== 0);
  return (
    <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5" aria-label="Sơ đồ nhịp tùy chỉnh">
      <h2 className="text-lg font-bold">Sơ đồ nhịp tùy chỉnh</h2>
      <p className="text-sm text-zinc-700">{x} nhịp L2 × {y} nhịp 3L1 · Kích thước tổng: {vn(dx)} × {vn(dy)} m.</p>
      <p className="text-sm text-amber-800">Chỉ dựng lưới trục. Chưa tính mô men, cốt thép hoặc xuất hồ sơ cho dạng tùy chỉnh.</p>
      <svg viewBox="0 0 760 470" role="img" aria-label="Lưới trục mặt bằng tùy chỉnh" className="max-h-[65vh] w-full rounded-lg border border-zinc-200 bg-white">
        {phu.map((i) => <line key={i} x1={left} x2={left + w} y1={top + i * h / (y * 3)} y2={top + i * h / (y * 3)} stroke="#94a3b8" strokeDasharray="4 3" />)}
        {xs.map((px, i) => <g key={i}><line x1={px} x2={px} y1={top} y2={top + h} stroke="#172554" strokeWidth="1.4" /><text x={px} y={top + h + 22} textAnchor="middle" fontSize="13">{String.fromCharCode(65 + i)}</text></g>)}
        {ys.map((py, i) => <g key={i}><line x1={left} x2={left + w} y1={py} y2={py} stroke="#172554" strokeWidth="1.4" /><text x={left - 17} y={py + 4} textAnchor="end" fontSize="13">{y + 1 - i}</text></g>)}
        {ys.flatMap((py, j) => xs.map((px, i) => <circle key={i + ':' + j} cx={px} cy={py} r="2.2" fill="#172554" />))}
      </svg>
    </section>
  );
}

function BoTinhBtct1() {
  const [f, setF] = useState(RONG);
  const [daDoc, setDaDoc] = useState(false);
  const [de, setDe] = useState([]);
  const [sanSang, setSanSang] = useState(false);
  const [kq, setKq] = useState(null);
  const [loi, setLoi] = useState('');
  const [dangTinh, setDangTinh] = useState(false);
  const [xuat, setXuat] = useState('');
  const [loiXuat, setLoiXuat] = useState('');
  const [tab, setTab] = useState('kq');
  const [hinh, setHinh] = useState(null);
  const [iHinh, setIHinh] = useState(0);
  const [moHinh, setMoHinh] = useState('');
  const luot = useRef(0);
  const cuoi = useRef(null); // kết quả hợp lệ gần nhất, để còn chỗ chỉnh thép khi số vừa nhập bị báo lỗi

  const dat = (o) => setF((c) => ({ ...c, ...o }));
  const o = (k) => ({ value: f[k], onChange: (e) => dat({ [k]: e.target.value }) });
  const oDe = (k) => ({ value: f[k], onChange: (e) => dat({ [k]: e.target.value, ban_de: '' }) });

  useEffect(() => {
    try {
      const cu = JSON.parse(localStorage.getItem(KHOA) || 'null');
      if (cu) {
        const f = { ...RONG, ...cu };
        if (cu.cadScaleRev !== 5) {
          if (!cu.cad_tl_san || cu.cad_tl_san === '20') f.cad_tl_san = '15';
          f.cad_auto_layout = true;
          f.cadScaleRev = 5;
        }
        setF(f);
      }
    } catch { /* dữ liệu lưu cũ hỏng thì dùng form trống */ }
    setDaDoc(true);
    fetch('/btct1/de_bai.json').then((r) => r.json()).then(setDe).catch(() => setDe([]));
    goi('san_sang').then(() => setSanSang(true)).catch((e) => setLoi(e.message));
  }, []);

  useEffect(() => {
    if (daDoc) localStorage.setItem(KHOA, JSON.stringify(f));
  }, [f, daDoc]);

  // Thông tin sinh viên tách riêng để gõ tên không phải tính lại.
  const tuyChinh = f.mat_bang === 'tuy-chinh';
  const { mat_bang, bo_tri, chon, L1, L2, ptc, n, hb, bdp, hdp, bdc, hdc } = f;
  const soLieu = useMemo(() => {
    const s = { L1, L2, ptc, n, hb, bdp, hdp, bdc, hdc };
    Object.keys(s).forEach((k) => { s[k] = so(s[k]); });
    return { mat_bang, bo_tri, chon, ...s };
  }, [mat_bang, bo_tri, chon, L1, L2, ptc, n, hb, bdp, hdp, bdc, hdc]);
  const du = Boolean(soLieu.L1 && soLieu.L2 && soLieu.ptc);

  useEffect(() => {
    luot.current += 1;
    const id = luot.current;
    setHinh(null);
    setLoiXuat('');
    if (!sanSang) return undefined;
    const { mat_bang: _m, bo_tri: _b, chon: _c, ...s } = soLieu;
    const sai = Object.values(s).some((v) => v !== '' && !(Number(v) > 0));
    if (tuyChinh || !du || sai) {
      setKq(null);
      setDangTinh(false);
      setLoi(!tuyChinh && sai ? 'Có ô nhập chưa phải là số dương.' : '');
      return undefined;
    }
    setDangTinh(true);
    const t = setTimeout(async () => {
      let r;
      try {
        r = await goi('tinh', soLieu);
      } catch (e) {
        r = { ok: false, loi: e.message };
      }
      if (id !== luot.current) return;
      if (r.ok) cuoi.current = r;
      setKq(r.ok ? r : null);
      setLoi(r.ok ? '' : r.loi);
      setDangTinh(false);
    }, 350);
    return () => clearTimeout(t);
  }, [soLieu, sanSang, du, tuyChinh]);

  const dangXemHinh = tab === 'hinh' || tab === 'bao-dam-chinh' || tab === 'mat-cat-san';
  useEffect(() => {
    if (!dangXemHinh || !kq || dangTinh || hinh) return;
    const id = luot.current;
    goi('hinh', soLieu).then((h) => { if (id === luot.current) setHinh(h); }).catch((e) => setLoiXuat(e.message));
  }, [dangXemHinh, kq, dangTinh, hinh, soLieu]);

  // Đổi cách rải thép thì mở luôn hình mặt bằng thép sàn
  useEffect(() => {
    if (!hinh || !moHinh) return;
    setIHinh(Math.max(0, Object.keys(hinh).findIndex((k) => k.startsWith(moHinh))));
    setMoHinh('');
  }, [hinh, moHinh]);

  const chonDe = (stt) => {
    const r = de.find((x) => String(x[0]) === stt);
    dat(r ? { ban_de: stt, ma_de: String(r[1]), L1: vn(r[2], 1), L2: vn(r[3], 1), ptc: String(r[4]), bo_tri: { kieu: KIEU_RAI[1 + (r[0] % 3)].id, mau: r[0] }, ...TU_CHON } : { ban_de: '' });
  };
  // Chỉnh thép thì giữ tiết diện đang có, không để phần tự chọn đổi tiết diện theo
  const suaThep = (nhom, k, v) => setF((c) => {
    const giu = {};
    Object.entries(cuoi.current.tiet_dien).forEach(([t, x]) => { if (c[t] === '') giu[t] = String(x); });
    return { ...c, ...giu, chon: { ...c.chon, [nhom]: { ...c.chon[nhom], [k]: v } } };
  });
  const kieuRai = KIEU_RAI.find((k) => k.id === f.bo_tri.kieu) || KIEU_RAI[0];
  const doiRai = (kieu, mau) => {
    const { so: max } = KIEU_RAI.find((k) => k.id === kieu);
    dat({ bo_tri: { kieu, mau: ((mau - 1 + max) % max) + 1 } });
    setTab('hinh');
    setMoHinh('05');
  };
  const coSua = Object.keys(f.chon).length > 0 || ['hb', 'bdp', 'hdp', 'bdc', 'hdc'].some((k) => f[k] !== '');

  const hoSo = (choCad) => {
    const tt = {};
    ['stt', 'ma_de', 'sv', 'mssv', 'gvhd', 'ngay'].forEach((k) => { tt[k] = String(f[k] ?? '').trim(); });
    if (choCad) {
      if (!tt.stt) tt.stt = String(f.ban_de ?? '').trim();
      CAD_FIELDS.forEach(([key]) => { tt[key] = String(f[key] ?? '').trim(); });
      PAPER_SCALES.forEach(([key, , , fallback]) => {
        const value = String(f[key] ?? '').trim() || fallback;
        if (value) tt[key] = value;
      });
      tt.cad_co_bang = String(f.cad_co_bang || '100').trim();
      tt.cad_auto_layout = f.cad_auto_layout;
    }
    const d = { ...soLieu, ...tt };
    const ten = `BTCT1${tt.stt && ` - STT ${tt.stt}`}${tt.ma_de && ` - Mã đề ${tt.ma_de}`}`.replace(/[\\/:*?"<>|]/g, '-');
    return { d, ten };
  };
  const xuatFile = async (loai) => {
    const { d, ten } = hoSo(loai === 'dxf');
    setLoiXuat('');
    try {
      if (loai === 'dxf') {
        setXuat('Đang tạo bản vẽ…');
        taiXuong(await goi('dxf', d), `Hình vẽ ${ten}.dxf`, 'application/dxf');
        return;
      }
      setXuat('Đang vẽ hình…');
      const h = await goi('hinh', d);
      const ds = Object.keys(h);
      const png = {};
      for (let i = 0; i < ds.length; i += 1) {
        setXuat(`Đang dựng hình ${i + 1}/${ds.length}…`);
        png[ds[i]] = await svgRaPng(h[ds[i]]);
      }
      setXuat('Đang soạn Word…');
      taiXuong(await goi('word', { d, png }), `Thuyết minh ${ten}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    } catch (e) {
      setLoiXuat(`Chưa xuất được: ${e.message.replace('QSS_SCALE_FIT: ', '')}`);
    } finally {
      setXuat('');
    }
  };

  const khoa = !kq || dangTinh || Boolean(xuat);
  const td = kq?.tiet_dien;
  const chonThep = kq?.chon || (coSua && Object.keys(f.chon).length > 0 && cuoi.current
    ? Object.fromEntries(Object.entries(cuoi.current.chon).map(([g, v]) => [g, { ...v, ...f.chon[g] }])) : null);

  return (
    <div className="min-h-full bg-zinc-50">
      <div className="p-4 md:p-6 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
        <div className="bg-white border border-zinc-200 rounded-2xl px-4">
          <Khoi ten="Số liệu đề bài">
            <label className="block">
              <span className="block text-xs font-semibold text-zinc-600 mb-1">Dạng mặt bằng</span>
              <select className={O} value={f.mat_bang} onChange={(e) => { setTab('kq'); dat({ mat_bang: e.target.value }); }}>
                {MAT_BANG.map((m) => <option key={m.id} value={m.id}>{m.ten}</option>)}
                <option value="tuy-chinh">Tự nhập số nhịp</option>
              </select>
            </label>
            {tuyChinh && <div className="grid grid-cols-2 gap-3">
              <Nhap nhan="Số nhịp L2" type="number" min="1" max="12" step="1" {...o('nhip_l2')} />
              <Nhap nhan="Số nhịp 3L1" type="number" min="1" max="12" step="1" {...o('nhip_3l1')} />
            </div>}
            <label className="block">
              <span className="block text-xs font-semibold text-zinc-600 mb-1">Lấy số từ bảng đề</span>
              <select className={O} value={f.ban_de} onChange={(e) => chonDe(e.target.value)}>
                <option value="">Tự nhập</option>
                {[['STT 1–51', 0, 51], ['STT 52–102', 51, 102]].map(([t, a, b]) => (
                  <optgroup key={t} label={t}>
                    {de.slice(a, b).map((r) => <option key={r[0]} value={r[0]}>{`STT ${r[0]} (mã đề ${r[1]}): ${vn(r[2], 1)} × ${vn(r[3], 1)} m, ${r[4]}`}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Nhap nhan="L1" donVi="m" inputMode="decimal" placeholder="2,7" {...oDe('L1')} />
              <Nhap nhan="L2" donVi="m" inputMode="decimal" placeholder="6,2" {...oDe('L2')} />
              <Nhap nhan="Ptc" donVi="daN/m²" inputMode="decimal" placeholder="1000" {...oDe('ptc')} />
              <Nhap nhan="Hệ số n" inputMode="decimal" {...o('n')} />
            </div>
          </Khoi>

          <Khoi ten="Thông tin bìa">
            <Nhap nhan="Sinh viên" {...o('sv')} />
            <div className="grid grid-cols-2 gap-3">
              <Nhap nhan="MSSV" {...o('mssv')} />
              <Nhap nhan="STT" {...o('stt')} />
              <Nhap nhan="Mã đề" {...o('ma_de')} />
              <Nhap nhan="GVHD" {...o('gvhd')} />
            </div>
            <Nhap nhan="Dòng ngày tháng" placeholder="TP. Hồ Chí Minh, tháng 12 năm 2026" {...o('ngay')} />
          </Khoi>

          <Khoi ten="Cách rải thép trên mặt bằng sàn">
            <p className="text-xs text-zinc-500">Chỉ đổi ô vẽ từng thanh, không đổi số thép. Chọn đề trong bảng thì mỗi STT tự có một cách rải riêng.</p>
            <select aria-label="Kiểu rải thép" className={O} value={kieuRai.id} onChange={(e) => doiRai(e.target.value, 1)}>
              {KIEU_RAI.map((k) => <option key={k.id} value={k.id}>{k.ten}</option>)}
            </select>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Mẫu trước" onClick={() => doiRai(kieuRai.id, f.bo_tri.mau - 1)} className="p-2 rounded-lg border border-zinc-200 hover:bg-zinc-50"><ChevronLeft className="w-4 h-4" /></button>
              <span className="flex-1 text-center text-sm text-zinc-700 tabular-nums">Mẫu {f.bo_tri.mau}</span>
              <button type="button" aria-label="Mẫu sau" onClick={() => doiRai(kieuRai.id, f.bo_tri.mau + 1)} className="p-2 rounded-lg border border-zinc-200 hover:bg-zinc-50"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </Khoi>

          <Khoi ten="Tiết diện và cốt thép" moSan={false}>
            <p className="text-xs text-zinc-500">Ô để trống là tự chọn. Sửa số nào thì kết quả được kiểm tra lại theo số đó.</p>
            <Nhap nhan="Chiều dày sàn hb" donVi="mm" inputMode="numeric" placeholder={td?.hb} {...o('hb')} />
            <div className="grid grid-cols-2 gap-3">
              <Nhap nhan="b dầm phụ" donVi="mm" inputMode="numeric" placeholder={td?.bdp} {...o('bdp')} />
              <Nhap nhan="h dầm phụ" donVi="mm" inputMode="numeric" placeholder={td?.hdp} {...o('hdp')} />
              <Nhap nhan="b dầm chính" donVi="mm" inputMode="numeric" placeholder={td?.bdc} {...o('bdc')} />
              <Nhap nhan="h dầm chính" donVi="mm" inputMode="numeric" placeholder={td?.hdc} {...o('hdc')} />
            </div>
            {chonThep && <ChinhThep chon={chonThep} sua={suaThep} />}
            {coSua && (
              <button type="button" onClick={() => dat(TU_CHON)} className="flex items-center gap-2 text-sm font-semibold text-zinc-700 hover:text-black">
                <RotateCcw className="w-4 h-4" />Trả về tự chọn
              </button>
            )}
          </Khoi>

          <Khoi ten="Tỷ lệ bản vẽ A1" moSan={false}>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
              <input type="checkbox" checked={f.cad_auto_layout} onChange={(e) => dat({ cad_auto_layout: e.target.checked })} />
              Tự cân bố cục theo kích thước đề
            </label>
            <div className="grid grid-cols-2 gap-3">
              {PAPER_SCALES.map(([key, nhan, hint]) => (
                <Nhap key={key} nhan={nhan} donVi="1 : n" type="number" min="5" max="250" step="1" placeholder={hint.split(' ')[0]} {...o(key)} />
              ))}
              <Nhap nhan="Cỡ bảng thống kê" donVi="%" type="number" min="50" max="100" step="1" placeholder="100" {...o('cad_co_bang')} />
            </div>
            <p className="text-xs text-zinc-500">Ưu tiên mặt cắt sàn 1:15. Khi bật tự cân, mặt bằng và cả hai biểu đồ bao luôn giữ tỷ lệ đã nhập, các hình còn lại có thể tự điều chỉnh khi khổ A1 không đủ chỗ và ghi tỷ lệ thực tế trên bản vẽ. Tắt tự cân để giữ cố định tỷ lệ.</p>
          </Khoi>

          <Khoi ten="Khung tên bản vẽ CAD" moSan={false}>
            <p className="text-xs text-zinc-500">Họ tên, MSSV, GVHD, STT và mã đề lấy từ Thông tin bìa. Các ô dưới chỉ áp dụng cho DXF.</p>
            {CAD_FIELDS.map(([key, nhan]) => <Nhap key={key} nhan={nhan} maxLength={76} {...o(key)} />)}
          </Khoi>
        </div>

        <div className="min-w-0 space-y-4">
          {(loi || loiXuat) && (
            <div role="alert" className="flex gap-3 items-start p-4 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                {loi || loiXuat}
                {loi && coSua && <button type="button" className="block mt-1 font-bold underline" onClick={() => dat(TU_CHON)}>Trả tiết diện và thép về tự chọn</button>}
              </div>
            </div>
          )}
          {!tuyChinh && kq?.canh_bao.length > 0 && (
            <ul className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900 space-y-1">
              {kq.canh_bao.map((c) => <li key={c}>{c}</li>)}
            </ul>
          )}
          {!tuyChinh && !sanSang && !loi && <Cho>Đang tải bộ tính, lần đầu hơi lâu…</Cho>}
          {!tuyChinh && sanSang && !du && !loi && <p className="text-sm text-zinc-600">Chọn một đề trong bảng hoặc nhập L1, L2, Ptc để tính.</p>}
          {!tuyChinh && sanSang && dangTinh && !kq && <Cho>Đang tính…</Cho>}
          {tuyChinh && <MatBangNhapNhip f={f} />}
          {!tuyChinh && kq && (
            <div id="btct1-khu-ket-qua" className={`bg-white border border-zinc-200 rounded-2xl transition-opacity ${dangTinh ? 'opacity-50' : ''}`}>
              <div role="tablist" className="flex flex-wrap gap-1 px-4 pt-3 border-b border-zinc-200">
                {[['kq', 'Kết quả'], ['hinh', 'Hình vẽ'], ['bao-dam-chinh', 'Biểu đồ bao dầm chính'], ['mat-cat-san', 'Mặt cắt thép sàn'], ['pdf-cad', 'PDF bản vẽ'], ['pdf-word', 'PDF thuyết minh'], ['xuat', 'Xuất hồ sơ'], ['pdf-guide', 'Hướng dẫn']].map(([k, t]) => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { if (tab !== k) { setIHinh(0); setTab(k); } }} className={`px-4 py-2 text-sm font-bold border-b-2 -mb-px ${tab === k ? 'border-black text-black' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}>{t}</button>
                ))}
              </div>
              {tab === 'kq' ? <KetQua kq={kq} /> : dangXemHinh ? <XemHinh key={tab} hinh={hinh} i={iHinh} setI={setIHinh} nhom={tab} /> : tab === 'xuat' && (
                <section className="p-4 md:p-6" aria-label="Gói xuất hồ sơ BTCT1">
                  <h2 className="text-lg font-bold text-zinc-900">Chọn gói xuất hồ sơ</h2>
                  <div className="mt-4 grid gap-4 xl:grid-cols-2">
                    <article className="rounded-2xl border border-zinc-200 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-zinc-900">Gói Free</h3>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">Miễn phí</span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-600">Bản vẽ DXF (layout BTCT1-A1) và thuyết minh Word, tạo từ số liệu đang chọn.</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" disabled={khoa} onClick={() => xuatFile('dxf')} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-sm font-bold text-zinc-800 hover:bg-zinc-100 disabled:opacity-40">
                          <PencilRuler className="h-4 w-4" />Tải bản vẽ DXF
                        </button>
                        <button type="button" disabled={khoa} onClick={() => xuatFile('word')} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-sm font-bold text-zinc-800 hover:bg-zinc-100 disabled:opacity-40">
                          <FileText className="h-4 w-4" />Tải thuyết minh Word
                        </button>
                      </div>
                    </article>
                    <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-zinc-900">Gói chỉnh tay</h3>
                        <span className="rounded-full bg-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-800">100 USD</span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-600">Bản CAD và thuyết minh Word được chỉnh tay trước khi bàn giao.</p>
                      <p className="mt-4 text-sm font-semibold text-zinc-700">Chưa mở tải hoặc thanh toán.</p>
                    </article>
                  </div>
                  {xuat && <div role="status" className="mt-4"><Cho>{xuat}</Cho></div>}
                </section>
              )}
              {['cad', 'word', 'guide'].map((kind) => {
                const { d, ten } = hoSo(kind === 'cad'); if (kind === 'guide' && !d.stt) d.stt = String(f.ban_de ?? '').trim();
                return (
                  <div key={kind} hidden={tab !== 'pdf-' + kind}>
                    <XemPdf key={JSON.stringify(d)} kind={kind} data={d} ten={ten} khoa={khoa} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Btct1View() {
  const currentUser = useStore((s) => s.currentUser);
  if (!laAdmin(currentUser)) {
    return <div className="flex items-center justify-center h-full text-zinc-500">Bạn không có quyền truy cập trang này.</div>;
  }
  return <BoTinhBtct1 />;
}
