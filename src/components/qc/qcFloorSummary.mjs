const sortCode = (a, b) => a.localeCompare(b, 'vi', { numeric: true });

export function summarizeQcFloors(rows, { packageOf, partOf, validDate }) {
  const blocks = new Map();
  let unassigned = 0;
  for (const row of rows) {
    const work = String(row.tenCongViec || '').trim();
    if (!work) continue;
    const block = String(row.khoi || '').trim().toUpperCase();
    const floor = String(row.tang ?? '').trim().toUpperCase().replace(/^\d+$/, n => String(Number(n)).padStart(2, '0'));
    if (!block || !floor) { unassigned++; continue; }
    if (!blocks.has(block)) blocks.set(block, { block, floors: new Set(), groups: new Map() });
    const item = blocks.get(block);
    if (!['ZZ', 'XX'].includes(floor)) item.floors.add(floor);
    const dossier = packageOf(row) || '';
    const part = dossier === 'apartment' ? partOf(row.cauKien) : '';
    const key = JSON.stringify([work, dossier, part]);
    if (!item.groups.has(key)) item.groups.set(key, { key, work, dossier, part, floors: new Map() });
    const group = item.groups.get(key);
    if (!group.floors.has(floor)) group.floors.set(floor, { floor, entries: 0, dated: 0 });
    const entry = group.floors.get(floor);
    entry.entries++;
    if (validDate(row.ngayKiemTra)) entry.dated++;
  }
  return {
    unassigned,
    blocks: [...blocks.values()].sort((a, b) => sortCode(a.block, b.block)).map(b => ({
      block: b.block,
      floorCount: b.floors.size,
      groups: [...b.groups.values()].sort((a, b) => sortCode(a.work, b.work) || sortCode(a.dossier, b.dossier) || sortCode(a.part, b.part)).map(g => ({
        ...g,
        floors: [...g.floors.values()].sort((a, b) => sortCode(a.floor, b.floor)),
      })),
    })),
  };
}
