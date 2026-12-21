import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const mod = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
const geometryUrl = mod((await read('./scopeGeometry.js'))
  .replace('./dinhHoaPlans', mod(await read('./dinhHoaPlans.js')))
  .replace('./g8Zones.json', mod('export default ' + await read('./g8Zones.json')))
  .replace('./loggiaZones.json', mod('export default ' + await read('./loggiaZones.json'))));
const { emptyScope, scopeStyleKey, scopeZones, scopeSvg, loggiaWallMarks } = await import(geometryUrl);
const { planPrintHtml, planOverlayHtml, planCaption } = await import(mod((await read('./floorPlans.js'))
  .replace('./scopeGeometry', geometryUrl)
  .replace('./planPrintFit', mod(await read('./planPrintFit.js')))));

test('wall categories keep distinct line patterns and legends in preview and A4 print', () => {
  const scope = {...emptyScope('H9'),groups:['rooms','hall','pkt','ctb','loggia','outside']};
  assert.deepEqual(['rooms-0','hall-0','pkt-0','ctb-0','loggia-tuong-0','outside-0'].map(id=>scopeStyleKey('tuong',id)),
    ['roomWall','hallWall','serviceWall','serviceWall','loggiaWall','outsideWall']);
  const pg = {W:1191,H:842,src:'plan.png',landscape:true,fields:{}};
  assert.ok(scopeSvg('H9',scope).includes('stroke="#e11d26" stroke-width="5" stroke-dasharray="14 4 3 4"'));
  assert.ok(scopeSvg('H9',scope,true).includes('#e11d26'));
  for (const html of [scopeSvg('H9',scope),planPrintHtml(pg,{scope},false)]) {
    for(const pattern of ['9 4','16 6','3 5','14 4 3 4']) assert.ok(html.includes('stroke-dasharray="'+pattern+'"'));
    for(const label of ['Tường căn hộ','Tường hành lang','Tường PKT / cầu thang bộ','Tường lô gia / ban công','Tường ngoài nhà']) assert.ok(html.includes(label));
  }
});

test('loggia ceiling hatches independently and wall segments never self-close', () => {
  for (const [block,count] of [['G8',23],['G9',23],['H9',19],['H10',19],['H11',19],['H12',19]]) {
    const ceiling = {...emptyScope(block),mode:'tran',groups:['loggia']};
    const wall = {...emptyScope(block),groups:['loggia']};
    const areas = scopeZones(block,ceiling);
    assert.equal(areas.length,count);
    assert.ok(areas.every(z=>z.closed && z.points.length===4 && z.id.startsWith('loggia-tran-')));
    const sides = scopeZones(block,wall);
    assert.ok(sides.length>=count*2);
    assert.ok(sides.every(z=>!z.closed && z.points.length===2 && z.id.startsWith('loggia-tuong-')));
    const svg = scopeSvg(block,ceiling,true);
    assert.ok(svg.includes('Trần lô gia / ban công'));
    assert.ok(!svg.includes('Trần trong nhà'));
    assert.ok((svg.match(/<line /g)||[]).length > count*8);
    assert.ok(!scopeSvg(block,wall).includes('<polygon'));
  }
});

test('H9-H12 dashed wall outline extends past the beam to the wall', () => {
  for(const block of ['H9','H10','H11','H12']) {
    const scope = {...emptyScope(block),groups:['rooms']};
    const outline = scopeZones(block,scope).find(z=>z.id==='rooms-32');
    assert.ok(Math.abs(Math.min(...outline.points.map(p=>p[0]))*3600-1333)<.01);
    assert.ok(!outline.points.some(p=>Math.abs(p[0]*3600-1388)<.01));
  }
});

test('G8 upper-left loggia uses both returns and the rear edge, leaving the façade edge clear', async () => {
  const data=JSON.parse(await read('./loggiaZones.json')).G8;
  const shape=data.ceilings.at(-4);
  assert.deepEqual(shape,[415.2,306.4,449.5,306.4,449.5,316.8,415.2,316.8]);
  const [x,y,r,,,b]=shape;
  const sides=[ [x,y,x,b],[x,b,r,b],[r,b,r,y] ];
  const match=(a,e)=>a.join(',')===e.join(',')||a.join(',')===[e[2],e[3],e[0],e[1]].join(',');
  for(const edge of sides) assert.ok(data.walls.some(a=>match(a,edge)));
  assert.ok(!data.walls.some(a=>match(a,[x,y,r,y])));
});

test('red slash stays within selected loggias in wall preview and A4 print only', () => {
  const scope={...emptyScope('G8'),groups:['loggia']};
  const marks=loggiaWallMarks('G8',scope);
  assert.equal(marks.length,23);
  for(const [[x,y],[r,b]] of marks){assert.ok(r>x && y>b);}
  assert.equal(loggiaWallMarks('G8',{...scope,skip:scopeZones('G8',scope).map(z=>z.id)}).length,0);
  assert.equal(loggiaWallMarks('G8',{...scope,mode:'tran'}).length,0);
  for(const html of [scopeSvg('G8',scope),planPrintHtml({W:1191,H:842,src:'plan.png',landscape:true},{scope},false)]) {
    assert.equal((html.match(/data-qc-loggia-mark="1"/g)||[]).length,1);
    assert.match(html,/data-qc-loggia-mark="1" stroke="#e11d26"/);
  }
});

test('hallway walls have their own orange dashed line on screen and A4; hallway ceiling stays unchanged', () => {
  const scope={...emptyScope('G8'),groups:['hall']};
  const pg = {W:1191,H:842,src:'plan.png',landscape:true,fields:{}};
  for(const html of [scopeSvg('G8',scope),planPrintHtml(pg,{scope},false)]) {
    assert.match(html,/stroke="#d96b00"[^>]*stroke-dasharray="16 6"/);
    assert.ok(html.includes('Tường hành lang'));
    assert.ok(!html.includes('Tường căn hộ'));
  }
  const ceiling=scopeSvg('G8',{...scope,mode:'tran'});
  assert.ok(ceiling.includes('Trần trong nhà'));
  assert.ok(!ceiling.includes('#d96b00'));
});

test('Light preview and print show the complete named checklist component without a second floor', () => {
  const pg = {W:1191,H:842,src:'plan.png',landscape:true,fields:{cong:{x:104,y:72,w:411,h:14},stopX:596}};
  const info={cong:'Bả mastic',cauKien:'Tường, cột, trụ căn hộ tầng 04',tang:'04'};
  const title='Mặt bằng nghiệm thu công tác <b>Bả mastic - Tường, cột, trụ căn hộ tầng 04</b>';
  for(const html of [planOverlayHtml(pg,info),planPrintHtml(pg,info,false)]) {
    assert.ok(html.includes(title));
    assert.equal((html.match(/tầng 04/gi)||[]).length,1);
  }
  assert.equal(planCaption({...info,cauKien:'Dầm, trần căn hộ'}),'Bả mastic - Dầm, trần căn hộ Tầng 04');
  assert.equal(planCaption({...info,cauKien:'Bả mastic lớp 1 tường tầng 04'}),'Bả mastic lớp 1 tường tầng 04');
});
