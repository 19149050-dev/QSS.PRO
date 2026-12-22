import React from 'react';
import { ExternalLink, Presentation } from 'lucide-react';

// Bài trình chiếu viết sẵn, file tĩnh trong public/trinh-chieu.
export const DANH_SACH = [
  { mon: 'triet', ten: 'Dưới tán đa, trước ngày bàn giao', mota: 'Triết · Nhóm 11 · 6 cặp phạm trù · 22 cảnh, 20 phút', href: '/trinh-chieu/triet-nhom11/index.html' },
];

// Không truyền mon thì hiện tất cả.
export default function BaiTrinhChieu({ mon }) {
  return DANH_SACH.filter((b) => !mon || b.mon === mon).map((b) => (
    <a key={b.href} href={b.href} target="_blank" rel="noreferrer"
      className="group flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm hover:bg-zinc-50">
      <Presentation className="w-5 h-5 shrink-0 text-zinc-500" />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium text-zinc-900">{b.ten}</span>
        <span className="text-xs text-zinc-500">{b.mota}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-zinc-600 group-hover:text-black">
        <ExternalLink className="w-4 h-4" />Trình chiếu
      </span>
    </a>
  ));
}
