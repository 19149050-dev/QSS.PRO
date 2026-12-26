import { diem } from '@/lib/examLive';

const HUY = ['bg-[#E0AE45] text-[#33240C]', 'bg-[#B4C7D2] text-[#1F3440]', 'bg-[#C98F60] text-[#2B1807]'];

// Bảng xếp hạng trên máy đội thi: ba hạng đầu có huy hiệu vàng, bạc, đồng; đội của người xem (me) được tô nổi.
export default function BangHang({ ds }) {
  return (
    <ol className="space-y-2">
      {ds.map((b) => (
        <li key={b.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-lg font-semibold sm:text-xl ${b.me ? 'bg-[#23863A] text-white' : 'bg-white text-[#0F4229]'}`}>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-extrabold tabular-nums ${HUY[b.hang - 1] || ''}`}>{b.hang}</span>
          <span className="min-w-0 flex-1 break-words">{b.name}{b.me && <span className="ml-2 text-base font-normal">đội bạn</span>}</span>
          <span className="shrink-0 pr-1 font-extrabold tabular-nums">{diem(b.points)}</span>
        </li>
      ))}
    </ol>
  );
}
