import { diem } from '@/lib/examLive';

// Bảng xếp hạng các đội; đội của người đang xem (me) được tô nổi.
export default function BangHang({ ds, tong }) {
  return (
    <ol className="space-y-2">
      {ds.map((b) => (
        <li key={b.id} className={`flex items-center gap-4 rounded-lg px-4 py-3 text-lg font-bold md:text-xl ${b.me ? 'bg-amber-300 text-zinc-950' : 'bg-white text-zinc-950'}`}>
          <span className="w-8 shrink-0 text-center text-xl font-black tabular-nums">{b.hang}</span>
          <span className="min-w-0 flex-1 break-words">{b.name}</span>
          {tong && <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-600">đúng {b.correct}/{tong}</span>}
          <span className="shrink-0 text-right font-black tabular-nums">{diem(b.points)}</span>
        </li>
      ))}
    </ol>
  );
}
