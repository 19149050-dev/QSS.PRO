import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {
  MASTIC_PACKAGES, completeMasticPairs, computeRows, groupMembers, groupFormRow,
  masticDossierFormIds, masticPackageFor, masticPackageModes, makeMasticPackageRows
} from './qcConfig.js';
const lists={congTac:[{name:'Bả mastic (trong nhà)',code:21},{name:'Bả mastic (ngoài nhà)',code:22}]};
const settings={masticPackagesEnabled:true};
const rowsFor=(key,work)=>makeMasticPackageRows(key,work).map((r,i)=>({
  ...r,khoi:'G8',tang:'02',ngayKiemTra:i?'2026-12-02':'2026-12-01',ngayNghiemThu:'2026-12-02',
}));
test('QSS generates four dossier headings with five checklists, without modifying raw data',()=>{
  const input=Object.keys(MASTIC_PACKAGES).flatMap(key=>rowsFor(key,lists.congTac[key==='loggia'||key==='outside'?1:0].name));
  const initial=JSON.stringify(input);
  const computed=computeRows('quality',completeMasticPairs(input,lists,settings),lists,settings);
  assert.equal(computed.length,5);
  const heads=computed.filter(r=>!r.groupId || r.groupId===r.id);
  assert.equal(heads.length,4);
  assert.equal(new Set(heads.map(r=>r.bbnt)).size,4);
  const forms=heads.map(r=>masticDossierFormIds(r,groupMembers(computed,r)));
  assert.deepEqual(forms,[['pyc','bbnt','mastic1','mastic2'],...Array.from({length:3},()=>['pyc','bbnt','mastic'])]);
  assert.deepEqual(heads.map(masticPackageModes),[[],['tuong','tran'],['tran'],['tuong']]);
  assert.equal(groupFormRow(groupMembers(computed,heads[0]),'bbnt').ngayNghiemThu,'2026-12-02');
  assert.equal(JSON.stringify(input),initial);
});
test('only apartment can receive a missing paired component; draft rows are not printable',()=>{
  const r=(id,cauKien,work=lists.congTac[0].name)=>({id,cauKien,tenCongViec:work,khoi:'G8',tang:'03',boMon:'AR'});
  const rows=[r('apart','Dầm trần căn hộ'),r('hall','Tường, dầm trần hành lang, WC, PKT, CTB'),r('lg','Dầm, trần lô gia'),r('out','Tường ngoài nhà')];
  assert.deepEqual(rows.map(masticPackageFor),['apartment','common','loggia','outside']);
  const computed=computeRows('quality',completeMasticPairs(rows,lists,settings),lists,settings);
  assert.deepEqual(computed.filter(r=>r.groupId).map(r=>r.id),['apart','apart-wall']);
  assert.equal(computeRows('quality',makeMasticPackageRows('loggia',lists.congTac[1].name),lists,settings)[0].soPhieu,'');
  assert.equal(computeRows('quality',[rows[2]],lists,{})[0].masticDossier,undefined);
});
test('single checklist uses the existing inspection template without .1/.2 or layer rewrite',async()=>{
  const layout=readFileSync(new URL('./formLayouts.json',import.meta.url),'utf8');
  const engine=readFileSync(new URL('./formEngine.js',import.meta.url),'utf8').replace("import LAYOUTS from './formLayouts.json';",'const LAYOUTS = '+layout+';');
  const {evaluateForm,isoToSerial}=await import('data:text/javascript;base64,'+Buffer.from(engine).toString('base64'));
  const r=computeRows('quality',rowsFor('common',lists.congTac[0].name),lists,settings)[0];
  const {values}=evaluateForm('quality','mastic',r);
  assert.equal(values['6,12'],r.checklist);
  assert.equal(values['8,4'],r.cauKien);
  assert.equal(values['42,1'],isoToSerial('2026-12-01'));
});
