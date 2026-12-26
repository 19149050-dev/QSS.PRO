import { diem } from '@/lib/examLive';

// Bảng xếp hạng các đội; đội của người đang xem (me) được tô nổi.
// soDong: số đội mỗi cột trên màn chiếu, nhiều hơn thì sang cột bên phải (tối đa 4 cột).
export default function BangHang({ ds, tong, soDong }) {
  const cot = soDong ? Math.min(4, Math.ceil(ds.length / soDong)) : 1, nhieu = cot > 1;
  return (
    <ol className={nhieu ? 'grid grid-flow-col gap-2' : 'space-y-2'} style={nhieu ? { gridTemplateRows: `repeat(${Math.max(soDong, Math.ceil(ds.length / cot))}, auto)`, gridTemplateColumns: `repeat(${cot}, minmax(0, 1fr))` } : undefined}>
      {ds.map((b) => (
        <li key={b.id} className={`flex items-center rounded-lg px-4 font-bold ${nhieu ? 'gap-2 py-2 text-lg' : 'gap-4 py-3 text-lg md:text-xl'} ${b.me ? 'bg-amber-300 text-zinc-950' : 'bg-white text-zinc-950'}`}>
          <span className="w-8 shrink-0 text-center text-xl font-black tabular-nums">{b.hang}</span>
          <span className={`min-w-0 flex-1 ${nhieu ? 'truncate' : 'break-words'}`}>{b.name}</span>
          {tong && <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-600">{nhieu ? '' : 'đúng '}{b.correct}/{tong}</span>}
          <span className="shrink-0 text-right font-black tabular-nums">{diem(b.points)}</span>
        </li>
      ))}
    </ol>
  );
}
