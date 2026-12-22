import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groupFormRow, masticAcceptanceDate, withQcBceSigner } from './qcConfig.js';
const layoutJson = readFileSync(new URL('./formLayouts.json', import.meta.url), 'utf8');
const engine = readFileSync(new URL('./formEngine.js', import.meta.url), 'utf8')
  .replace("import LAYOUTS from './formLayouts.json';", 'const LAYOUTS = ' + layoutJson + ';');
const { evaluateForm, isoToSerial, displayValue, layerText, normalizeMasticWording } = await import('data:text/javascript;base64,' + Buffer.from(engine).toString('base64'));
const group = () => ({
  tran: { stt: '0017', khoi: 'G8', tang: '15', cauKien: 'Dam, tran', ngayKiemTra: '2026-12-11', ngayNghiemThu: '2026-12-16', batDau: '14h00', ketThuc: '17h00' },
  tuong: { stt: '0036', khoi: 'G8', tang: '15', cauKien: 'Tuong', ngayKiemTra: '', ngayNghiemThu: '', batDau: '09h00', ketThuc: '11h00' }
});
const placeholder = ', ngày ...... tháng ..... năm .......';
test('PYC and BBNT with incomplete inspections leave both time and date for hand filling', () => {
  const g=group(), before=JSON.stringify(g);
  const pyc=groupFormRow(g,'pyc');
  assert.equal(pyc.ngayNghiemThu,'');
  const { values }=evaluateForm('quality','pyc',pyc);
  assert.equal(values['19,1'],'.....');
  assert.equal(values['19,2'],placeholder);
  assert.equal(JSON.stringify(g),before);
  const bbnt=evaluateForm('quality','bbnt',groupFormRow(g,'bbnt'));
  assert.equal(bbnt.values['22,2'],'.....');
  assert.equal(bbnt.values['23,2'],'.....');
  for(const key of ['4,6','22,3','23,3','33,6']) assert.match(bbnt.values[key],/ngày \.{6} tháng \.{5} năm \.{7}/);
  assert.ok(bbnt.layout.merges.some(m=>m.join(',')==='33,6,33,9'));
  assert.match(values['3,7'],/TP\. Hồ Chí Minh, ngày/);
  const material=evaluateForm('material','pyc',{stt:'1',batDau:'14h00'});
  assert.ok(!Object.values(material.values).includes(placeholder));
});

test('PYC with a real combined date preserves the existing day/month/year format', () => {
  const g=group();
  Object.assign(g.tran,{ngayKiemTra:'2026-12-01',ngayNghiemThu:'2026-12-12'});
  Object.assign(g.tuong,{ngayKiemTra:'2026-12-02',ngayNghiemThu:'2026-12-16'});
  const pyc=groupFormRow(g,'pyc');
  const {layout,values}=evaluateForm('quality','pyc',pyc);
  assert.equal(values['19,1'],'09h00');
  const bbnt=evaluateForm('quality','bbnt',groupFormRow(g,'bbnt'));
  assert.equal(bbnt.values['22,2'],'09h00');
  assert.equal(bbnt.values['23,2'],'11h00');
  assert.equal(values['19,2'],isoToSerial('2026-12-02'));
  const dateCell=layout.cells.find(({r,c})=>r===19&&c===2);
  assert.match(String(displayValue(values['19,2'],layout.styles[dateCell.s]?.nf||dateCell.nf)),/02.*12.*2026/);
});
test('component inspection dates populate both checklist signatures before and after common acceptance', () => {
  const g=group();
  Object.assign(g.tran,{ngayKiemTra:'2026-12-01',ngayNghiemThu:'2026-12-02'});
  Object.assign(g.tuong,{ngayKiemTra:'2026-12-02',ngayNghiemThu:'2026-12-02'});
  assert.equal(groupFormRow(g,'pyc').ngayNghiemThu,'2026-12-02');
  const checks = [['mastic1',42,g.tran],['mastic2',42,g.tuong],
    ['sonLot',44,g.tran],['sonPhu1',45,g.tran],['sonPhu2',45,g.tran]];
  for(const [form,r,record] of checks) {
    const source=form.startsWith('mastic')?groupFormRow(g,form):record;
    const {values}=evaluateForm('quality',form,source);
    for(const c of [1,11]) assert.equal(values[r+','+c],isoToSerial(record.ngayKiemTra));
  }
  g.tran.ngayNghiemThu='';
  const incomplete=groupFormRow(g,'mastic1');
  assert.equal(evaluateForm('quality','mastic1',incomplete).values['42,1'],isoToSerial('2026-12-01'));
  assert.equal(groupFormRow(g,'pyc').ngayNghiemThu,'2026-12-02');
  g.tran.ngayKiemTra='';
  assert.equal(groupFormRow(g,'pyc').ngayNghiemThu,'');
  const {values}=evaluateForm('quality','mastic1',groupFormRow(g,'mastic1'));
  assert.equal(displayValue(values['42,1'],'dd-mm-yyyy'),'');
  assert.equal(displayValue(values['42,11'],'dd-mm-yyyy'),'');
});

test('mặt bằng Light passes the component inspection date, never the acceptance date', () => {
  const src=readFileSync(new URL('../Views/QcRecordsView.jsx',import.meta.url),'utf8');
  const planInfoSource=src.slice(src.indexOf('  const planInfo ='),src.indexOf('  const formIdsFor =',src.indexOf('  const planInfo =')));
  const makePlanInfo=new Function('rowScope','layerText','normalizeMasticWording','bcePrintRow',planInfoSource+'; return planInfo;')(()=>null,layerText,normalizeMasticWording,r=>withQcBceSigner('KHU 5 ĐỊNH HÒA','quality',r));
  const row={cauKien:'Dầm, trần căn hộ tầng 02',tenCongViec:'Bả mastic',tang:'02',
    ngayKiemTra:'2026-12-01',ngayNghiemThu:'2026-12-02'};
  assert.equal(makePlanInfo(row,'mastic1').ngay,'2026-12-01');
  const wall=makePlanInfo({...row,cauKien:'Tường, cột, trụ căn hộ tầng 04',tang:'04'},'mastic2');
  assert.equal(wall.cong,'Bả mastic');
  assert.equal(wall.cauKien,'Tường, cột, trụ căn hộ tầng 04');
  const layered=makePlanInfo({...row,cauKien:'Tường căn hộ lớp 1-2 tầng 04'},'mastic2');
  assert.equal(layered.cauKien,'Tường căn hộ lớp 2 tầng 04');
  assert.equal(makePlanInfo({...row,ngayKiemTra:''},'mastic1').ngay,'');
  assert.equal(makePlanInfo({...row,khoi:'G9',bce:'Nguyễn Viết Phước'},'mastic1').bce,'Nguyễn Huỳnh Hữu Phúc');
  assert.equal(makePlanInfo({...row,khoi:'G8',bce:'Nguyễn Viết Phước'},'mastic1').bce,'Nguyễn Viết Phước');
});

test('two valid inspection dates are required even if old acceptance dates exist', () => {
  const g=group();
  g.tuong.ngayNghiemThu='2026-12-18';
  for(const missing of ['',undefined,'2026-02-30']) {
    g.tuong.ngayKiemTra=missing;
    const snapshot=JSON.stringify(g);
    assert.equal(masticAcceptanceDate(g),'');
    assert.equal(groupFormRow(g,'pyc').ngayNghiemThu,'');
    assert.equal(groupFormRow(g,'bbnt').ngayNghiemThu,'');
    assert.equal(evaluateForm('quality','bbnt',groupFormRow(g,'bbnt')).values['22,3'],placeholder);
    assert.equal(JSON.stringify(g),snapshot);
  }
  assert.equal(groupFormRow({tran:g.tran,tuong:null},'pyc').ngayNghiemThu,'');
  g.tuong.ngayKiemTra='2026-12-07';
  g.tran.ngayNghiemThu='';
  g.tuong.ngayNghiemThu='';
  assert.equal(masticAcceptanceDate(g),'2026-12-11');
  assert.equal(groupFormRow(g,'pyc').ngayNghiemThu,'2026-12-11');
  assert.equal(evaluateForm('quality','bbnt',groupFormRow(g,'bbnt')).values['22,3'],isoToSerial('2026-12-11'));
});

test('unconfirmed time is a presentation placeholder and does not touch stored hours', () => {
  const row={stt:'1',ngayKiemTra:'2026-02-30',ngayNghiemThu:'',batDau:'14h00',ketThuc:'17h00'};
  assert.equal(evaluateForm('quality','pyc',row).values['19,1'],'.....');
  assert.equal(evaluateForm('quality','pyc',row,{hideUnconfirmedTime:false}).values['19,1'],'14h00');
  assert.equal(row.batDau,'14h00');
  assert.equal(row.ketThuc,'17h00');
});

test('only Định Hòa G9 QC uses the BCE technician Phúc in forms without changing sign-off leadership', () => {
  const project='KHU 5 ĐỊNH HÒA', name='Nguyễn Huỳnh Hữu Phúc';
  const record={khoi:'G9',stt:'0001',bce:'Nguyễn Viết Phước',tvgs:'Cù Chính Sỹ'};
  const renderedRow=withQcBceSigner(project,'quality',record);
  assert.equal(renderedRow.bce,name);
  assert.equal(record.bce,'Nguyễn Viết Phước');
  assert.equal(withQcBceSigner(project,'material',record),record);
  assert.equal(withQcBceSigner('DỰ ÁN KHÁC','quality',record),record);
  for(const khoi of ['G8','H9','H10','G8, G9']) {
    const other={...record,khoi};
    assert.equal(withQcBceSigner(project,'quality',other),other);
  }
  assert.equal(evaluateForm('quality','pyc',renderedRow).values['28,6'],name);
  const bbnt=evaluateForm('quality','bbnt',renderedRow).values;
  assert.ok(bbnt['20,0'].includes(name));
  assert.equal(bbnt['46,6'],'Trương Công Bình');
  assert.equal(bbnt['46,1'],'Đặng Quang Lệ');
  const checklist=evaluateForm('quality','mastic1',renderedRow).values;
  assert.equal(checklist['39,1'],name);
  assert.equal(checklist['39,11'],'Cù Chính Sỹ');
});

test('bảng Đầu vào dùng đúng cùng quy tắc tên BCE với phiếu G9', async () => {
  const {withQcBceSigner} = await import('./qcConfig.js');
  const {createRequire} = await import('node:module');
  const require = createRequire(import.meta.url);
  const {transformSync} = require('next/dist/build/swc');
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const src=readFileSync(new URL('../Views/QcRecordsView.jsx',import.meta.url),'utf8');
  const expression=src.slice(src.indexOf('  const renderCell ='),src.indexOf('  const SaveBadge ='));
  const f=transformSync(expression,{jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'classic'}}}}).code;
  const render = new Function('React','sunset','kind','bcePrintRow','lists',f+'; return renderCell;')(
    React,false,'quality',r => withQcBceSigner('KHU 5 ĐỊNH HÒA','quality',r),{ bce:['Nguyễn Viết Phước'] }
  );
  const col = { key:'bce',type:'select',list:'bce' };
  const row = { khoi:'G9',bce:'Nguyễn Viết Phước',tenCongViec:'Bả mastic' };
  for(const flags of [{},{groupHead:true},{groupSub:true}]){
    const original={...row,...flags};
    const markup=renderToStaticMarkup(render(col,original));
    assert.match(markup,/Nguyễn Huỳnh Hữu Phúc/);
    assert.doesNotMatch(markup,/Nguyễn Viết Phước/);
    assert.equal(original.bce,'Nguyễn Viết Phước');
  }
  assert.match(renderToStaticMarkup(render(col,{...row,khoi:'G8'})),/Nguyễn Viết Phước/);
});

test('ô STT của dòng đầu bộ hiện số thứ tự bộ, dòng trần/tường để trống', async () => {
  const {createRequire} = await import('node:module');
  const require = createRequire(import.meta.url);
  const {transformSync} = require('next/dist/build/swc');
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const src=readFileSync(new URL('../Views/QcRecordsView.jsx',import.meta.url),'utf8');
  const setNo=src.slice(src.indexOf('  const setNoOf ='),src.indexOf('  const rowNo ='));
  const expression=setNo+src.slice(src.indexOf('  const renderCell ='),src.indexOf('  const SaveBadge ='));
  const f=transformSync(expression,{jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'classic'}}}}).code;
  const render = new Function('React','sunset','kind','splitMastic','filledRows','GROUP_HEAD_KEYS',f+'; return renderCell;')(
    React,false,'quality',true,[{id:'a'},{id:'b'}],new Set()
  );
  const text=r=>renderToStaticMarkup(render({key:'stt',type:'stt'},r)).replace(/<[^>]*>/g,'');
  assert.equal(text({id:'group:a',groupHead:true,stt:''}),'1');
  assert.equal(text({id:'group:b',groupHead:true,stt:''}),'2');
  assert.equal(render({key:'stt',type:'stt'},{id:'a',groupSub:true,stt:'0002'}),null);
  assert.equal(text({id:'trong',stt:'0070'}),'0070');
});

test('nhập số bộ cần in: khoảng, số lẻ, đảo chiều, rỗng', async () => {
  const {parseSetNumbers} = await import('./qcConfig.js');
  assert.deepEqual([...parseSetNumbers('1-3, 5')],[1,2,3,5]);
  assert.deepEqual([...parseSetNumbers('3 - 2 7')],[2,3,7]);
  assert.deepEqual([...parseSetNumbers('')],[]);
});
