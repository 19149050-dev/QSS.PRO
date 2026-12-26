import { Trophy } from 'lucide-react';
import { diem, HINH } from '@/lib/examLive';

// Màn trao giải cuối cuộc thi trên màn chiếu: hạng ba, hạng nhì, rồi quán quân lần lượt bước lên bục.
export const HUY = [
  { la: '#C8931F', bac: 'linear-gradient(180deg,#F8E3A1,#D3A03A)', mat: '#FDF0C4', cao: [17.5, 9.5], len: 0.34, luc: 2.4 },
  { la: '#7E98A6', bac: 'linear-gradient(180deg,#EDF4F8,#A9BECA)', mat: '#FFFFFF', cao: [12.5, 7.75], len: 0.24, luc: 1.2 },
  { la: '#AD6E3E', bac: 'linear-gradient(180deg,#EDC8A4,#BD8152)', mat: '#F8E2CC', cao: [9, 6.5], len: 0.16, luc: 0.2 },
];
// Mỗi nhánh nguyệt quế là một cung từ đáy vòng lên, lá mọc so le hai bên và nhỏ dần về ngọn.
const LA = Array.from({ length: 13 }, (_, i) => { const g = 100 + i * 11, a = (g * Math.PI) / 180; return { x: 100 + 74 * Math.cos(a), y: 100 + 74 * Math.sin(a), xoay: g + 90 + (i === 12 ? 0 : i % 2 ? 38 : -38), to: 1 - i * 0.025 }; });
const MAU_GIAY = ['#23863A', '#0277BD', '#E0AE45', '#7CC8EE', '#8CC152', '#C8931F'];

export function VongNguyetQue({ mau, className, children }) {
  return (
    <div className={`relative mx-auto ${className}`}>
      <svg viewBox="0 0 200 200" className="h-full w-full" fill={mau} aria-hidden="true">
        {[1, -1].map((ben) => (
          <g key={ben} transform={ben < 0 ? 'translate(200 0) scale(-1 1)' : undefined}>
            <path d="M100 174 A74 74 0 0 1 55 41" fill="none" stroke={mau} strokeWidth="3" />
            {LA.map((l, i) => <path key={i} d="M0 0C7 -10 20 -11 33 0C20 11 7 10 0 0Z" transform={`translate(${l.x} ${l.y}) rotate(${l.xoay}) scale(${l.to})`} />)}
          </g>
        ))}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center" style={{ color: mau }}>{children}</div>
    </div>
  );
}

export const PhaoGiay = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden="true">
    {Array.from({ length: 48 }, (_, i) => {
      const H = HINH[i % 4];
      return <H key={i} className="absolute -top-8 fill-current" style={{ left: `${(i * 37 + 5) % 100}%`, width: `${1 + (i % 3) * 0.4}rem`, color: MAU_GIAY[i % MAU_GIAY.length], opacity: 0, animation: `kq-roi ${5 + (i % 5) * 0.8}s linear ${3 + (i % 12) * 0.45}s 4` }} />;
    })}
  </div>
);

// Tia sáng sau lưng người thắng, kèm các chuyển động của màn trao giải.
export const TiaSang = ({ className }) => (
  <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 [mask-image:radial-gradient(closest-side,black_15%,transparent_75%)] ${className}`} aria-hidden="true">
    <style>{'@keyframes kq-len{from{transform:translateY(75%);opacity:0}}@keyframes kq-hien{from{transform:scale(.3);opacity:0}}@keyframes kq-xoay{to{transform:rotate(360deg)}}@keyframes kq-roi{0%{opacity:1;transform:translateY(0) rotate(0)}85%{opacity:1}100%{opacity:0;transform:translateY(105vh) rotate(540deg)}}'}</style>
    <div className="h-full w-full motion-safe:animate-[kq-xoay_120s_linear_infinite]" style={{ background: 'repeating-conic-gradient(rgba(240,196,92,.42) 0deg 9deg, transparent 9deg 20deg)' }} />
  </div>
);

export default function KetQua({ ds, tong, ten, Dau }) {
  const buc = ds.slice(0, 3), sau = ds.slice(3), gon = sau.length > 10 ? 1 : 0, cot = Math.min(5, sau.length);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <TiaSang className="top-[38%] h-[130rem] w-[130rem]" />
      <header className={`relative px-16 text-center ${gon ? 'pt-5' : 'pt-7'}`}>
        <h1 className="text-[2.9rem] font-extrabold leading-none">Bảng vàng thành tích</h1>
        <p className="mt-2 truncate text-xl">{ten}</p>
      </header>
      {ds.length ? (
        <ol className="relative mx-auto flex min-h-0 w-full max-w-[58rem] flex-1 items-end gap-3">
          {[1, 0, 2].map((k) => {
            const b = buc[k];
            if (!b) return ds.length > 1 ? <li key={k} className="flex-1" aria-hidden="true" /> : null;
            const h = HUY[b.hang - 1] || HUY[2], nhat = b.hang === 1;
            return (
              <li key={b.id} className={`min-w-0 text-center ${ds.length === 1 ? 'mx-auto w-[24rem]' : nhat ? 'flex-[1.25]' : 'flex-1'} motion-safe:animate-[kq-len_.8s_cubic-bezier(.2,.8,.3,1)_both]`} style={{ animationDelay: `${h.luc}s` }}>
                <div className="motion-safe:animate-[kq-hien_.5s_cubic-bezier(.3,1.6,.6,1)_both]" style={{ animationDelay: `${h.luc + 0.6}s` }}>
                  <VongNguyetQue mau={h.la} className={nhat ? (gon ? 'h-[7.5rem] w-[7.5rem]' : 'h-[10rem] w-[10rem]') : gon ? 'h-[5rem] w-[5rem]' : 'h-[6.5rem] w-[6.5rem]'}>
                    {nhat ? <><Trophy className="h-[42%] w-[42%] fill-[#F6D77E]" strokeWidth={1.6} aria-hidden="true" /><span className="sr-only">Hạng 1</span></> : <span className={`font-extrabold leading-none ${gon ? 'text-[2rem]' : 'text-[2.75rem]'}`}><span className="sr-only">Hạng </span>{b.hang}</span>}
                  </VongNguyetQue>
                </div>
                {nhat && <p className="text-xl font-bold text-[#8A5A00]">Quán quân</p>}
                <p className={`line-clamp-2 break-words font-extrabold leading-tight ${nhat ? (b.name.length > 14 || gon ? 'text-[2.1rem]' : 'text-[3rem]') : b.name.length > 16 ? 'text-[1.4rem]' : 'text-[1.8rem]'}`}>{b.name}</p>
                <div className="relative mt-3">
                  <div className="absolute inset-x-[-.4rem] top-0 z-10 h-[.9rem] rounded-md" style={{ background: h.mat }} aria-hidden="true" />
                  <div className="pt-[1.7rem] text-[#33240C]" style={{ background: h.bac, height: `calc(${h.cao[gon]}rem + (100vh - 45rem) * ${h.len})` }}>
                    <p className={`font-extrabold leading-none tabular-nums ${nhat ? 'text-[3.25rem]' : 'text-[2.25rem]'}`}>{diem(b.points)}</p>
                    <p className="mt-1.5 text-lg font-semibold">điểm, đúng {b.correct}/{tong} câu</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="relative m-auto text-2xl">Không có đội nào tham gia.</p>}
      <div className={`relative z-10 shrink-0 bg-[#23863A] px-12 ${sau.length ? 'py-4' : 'h-[3rem]'}`}>
        {sau.length > 0 && (
          <ol className="mx-auto grid max-h-[15rem] gap-1.5 overflow-y-auto" style={{ gridTemplateColumns: `repeat(${cot}, minmax(0, 1fr))`, maxWidth: `${cot * 19}rem` }}>
            {sau.map((b) => <li key={b.id} className={`flex items-center gap-2 rounded-lg bg-white px-3 font-semibold ${gon ? 'py-1 text-lg' : 'py-2 text-xl'}`}><span className="w-7 shrink-0 text-right font-extrabold tabular-nums">{b.hang}</span><Dau id={b.id} className="h-5 w-5" /><span className="min-w-0 flex-1 truncate">{b.name}</span><span className="shrink-0 font-extrabold tabular-nums">{diem(b.points)}</span></li>)}
          </ol>
        )}
      </div>
      <PhaoGiay />
    </div>
  );
}
