import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeQcFloors } from './qcFloorSummary.mjs';

test('groups entered floors by tower, work and component, never treating one date as all', () => {
  const make = (khoi, tang, cauKien, ngayKiemTra, tenCongViec='Bả mastic') => ({khoi,tang,cauKien,ngayKiemTra,tenCongViec});
  const result = summarizeQcFloors([
    make('G9','10','tran','2026-12-01'), make('g9','2','tran','2026-12-01'),
    make('G9','02','tran',''), make('G9','02','tuong',''),
    make('G9','04','tran','',''), make('','04','tran',''), make('H10','07','tran',''),
    make('G9','ZZ','tran',''), make('G9','10','tran','','Sơn lót'),
  ], {packageOf:r=>r.tenCongViec==='Bả mastic'?'apartment':'',
    partOf:t=>t, validDate:d=>d==='2026-12-01'});
  assert.equal(result.unassigned,1);
  assert.deepEqual(result.blocks.map(b=>[b.block,b.floorCount]),[['G9',2],['H10',1]]);
  assert.deepEqual(result.blocks[0].groups.find(g=>g.part==='tran').floors,[
    {floor:'02',entries:2,dated:1}, {floor:'10',entries:1,dated:1}, {floor:'ZZ',entries:1,dated:0},
  ]);
  assert.deepEqual(result.blocks[0].groups.find(g=>g.part==='tuong').floors,[{floor:'02',entries:1,dated:0}]);
  assert.equal(result.blocks[0].groups.find(g=>g.part==='').floors[0].dated,0);
});
