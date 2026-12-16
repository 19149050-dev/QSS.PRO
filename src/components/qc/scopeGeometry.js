import {hPlan,g9Plan,g8Stairs,g8WC} from './dinhHoaPlans';
import baseZones from './g8Zones.json';

// Tọa độ cục bộ G8, gốc (380,490). Các đường hành lang mở
// có đa giác trần riêng để tránh nối chéo qua lõi thang.
const hallAreas = [
  [352,161,945,161,945,190,352,190],
  [564,190,593,190,593,553,564,553],
  [593,382,697,382,697,434,593,434],
  [172,553,764,553,764,581,172,581]
];
const outside = [];
export const axisNames = [];
function facade(axis, fixed, marks, vertical=false) {
  for(let i=1;i<marks.length;i++) {
    const [a,x]=marks[i-1], [b,y]=marks[i];
    axisNames.push(axis+' · '+a+'–'+b);
    outside.push(vertical ? [fixed,x,fixed,y] : [x,fixed,y,fixed]);
  }
}
const cols=[18,198,377,556,735,914,1100].map((x,i)=>['C'+(i+1),x]);
const topCols=cols.map(([id,x])=>[id,({198:186,1100:1112})[x]??x]);
const bottomCols=cols.map(([id,x])=>[id,({18:6,914:926})[x]??x]);
const upper=[['CH',5],['CG',157],['CF',190],['CE',314]];
const lower=[['CD',426],['CC',549],['CB',582],['CA',737]];
facade('CH',5,topCols.slice(1));
facade('C7',1112,upper,true);
facade('CE',314,[['Lõi',720],...topCols.slice(4)]);
facade('C2',186,upper,true);
facade('CE',314,[...topCols.slice(1,3),['Lõi',460]]);
facade('CA',737,bottomCols.slice(0,6));
facade('C1',6,lower,true);
facade('C6',926,lower,true);
facade('CD',426,[...bottomCols.slice(0,3),['Lõi',460]]);
facade('CD',426,[['Lõi',720],...bottomCols.slice(4,6)]);
facade('C3–C4',460,[['CE',314],['CD',426]],true);
facade('C4–C5',720,[['CE',314],['CD',426]],true);
export const zones = {...baseZones, wc:g8WC, hall:hallAreas, ctb:g8Stairs, outside, pkt:[
  [601,511,648,511,648,545,601,545],
  [656,511,701,511,701,545,656,545]
]};
const g9 = g9Plan(zones);
export const planZones = block => block==='G8' ? zones : block==='G9' ? g9 : hPlan;
// Phân nhóm theo hồ sơ gốc, độc lập với chế độ Light đã lưu.
export function recordScopeMode(row) {
  for (const field of [row.cauKien, row.tenCongViec]) {
    const text = String(field || '').normalize('NFC').toLowerCase();
    const ceiling = /dầm|trần/.test(text);
    const wall = /tường|cột|trụ|ngoài nhà/.test(text);
    if (wall && ceiling) return null;
    if (ceiling || wall) return ceiling ? 'tran' : 'tuong';
  }
  return null;
}

export function defaultScope(project,row,block) {
  if(project!=='KHU 5 ĐỊNH HÒA' || !block || !/^\d+$/.test(row.tang) || +row.tang<(block==='G9'?3:2) || +row.tang>20) return;
  const text=[row.tenCongViec,row.cauKien].join(' ').toLowerCase();
  if(!/mastic|bả|bã|sơn/.test(text)) return;
  const exterior=/ngoài nhà/.test(text);
  const ceiling=/trần|dầm/.test(text);
  if(exterior && ceiling) return;
  if(!exterior && !ceiling && !/tường|cột|trụ|trong nhà/.test(text)) return;
  return {...emptyScope(block), mode:ceiling?'tran':'tuong',groups:exterior?['outside']:ceiling?['rooms','hall','ctb']:['rooms','hall','pkt','ctb']};
}
export const zoneName = id => {
  const [g,i]=id.split('-');
  return g==='wc' ? 'Trần WC '+(Number(i)+1) : g==='ctb' ? ['Cầu thang bộ A','Cầu thang bộ B'][i] : g==='outside' ? axisNames[i] : g==='pkt' ? ['P. Nước','P. Điện'][i] :
    ({hall:'Hành lang',rooms:'Căn hộ · vùng',custom:'Vùng vẽ'}[g] || g)+' '+(Number(i)+1);
};
export const scopeKey = (block, floor, work) => JSON.stringify([block || '', String(floor || '').trim(), String(work || '').trim()]);
export const planSource = (block) => block === 'G8' || block === 'G9' ? '/qc-plans/' + block + '.pdf' : '/qc-plans/H9-H12.pdf';
export const emptyScope = (block = 'G8') => ({
  groups: ['rooms', 'hall'], skip: [], custom: { tuong: [], tran: [] }, mode: 'tuong', block
});
export function scopeGroups(scope) {
  return (scope.groups || []).filter(g => scope.mode === 'tuong' ? g !== 'wc' : g !== 'outside' && g !== 'pkt');
}
export function scopeZones(block, scope) {
  const groups = scopeGroups(scope);
  const result = [];
  const zones = planZones(block);
  if (block) {
    for (const group of Object.keys(zones)) {
      if (!groups.includes(group)) continue;
      zones[group].forEach((a, i) => {
        const id = group + '-' + i;
        if ((scope.skip || []).includes(id)) return;
        const points = [];
        for (let j = 0; j < a.length; j += 2) points.push([(a[j] + 380) / 2000, (a[j + 1] + 490) / 1414.286]);
        result.push({ id, points: scope.edits?.[id] || points, closed: group !== 'outside' });
      });
    }
  }
  (scope.custom?.tuong || []).concat(scope.mode === 'tran' ? (scope.custom?.tran || []) : []).forEach((points, i) => result.push({ id: 'custom-' + i, points, closed: true }));
  return result;
}

// Giao của các đường chéo với đa giác, dùng chung cho SVG và PDF.
export function diagonalSegments(points, spacing = 0.014, ratio = 1414.286 / 2000) {
  if (points.length < 3) return [];
  const projected = points.map(([x, y]) => [x + y * ratio, y * ratio]);
  const values = projected.map(p => p[0]);
  const min = Math.min(...values), max = Math.max(...values);
  const lines = [];
  for (let c = Math.ceil(min / spacing) * spacing; c < max; c += spacing) {
    const hits = [];
    for (let i = 0; i < projected.length; i++) {
      const [a, y] = projected[i], [b, z] = projected[(i + 1) % projected.length];
      if ((a <= c && b > c) || (b <= c && a > c)) hits.push(y + (z - y) * (c - a) / (b - a));
    }
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const y = hits[i], z = hits[i + 1];
      lines.push([[c - y, y / ratio], [c - z, z / ratio]]);
    }
  }
  return lines;
}
// Nét bao và nét chéo dùng chung đa giác trên màn hình và bản in.
function outlinedCeiling({id,points}) {
  const edges = points.map((p,i) => [p, points[(i+1)%points.length]]);
  if (!id.startsWith('wc-')) return [...edges, ...diagonalSegments(points)];
  // Căn hai hướng hatch theo tâm WC để ô nhỏ vẫn có giao điểm.
  const cx = points.reduce((sum,p)=>sum+p[0],0)/points.length;
  const cy = points.reduce((sum,p)=>sum+p[1],0)/points.length;
  const hatch = sign => diagonalSegments(points.map(([x,y])=>[(x-cx)*sign,y-cy]),0.009)
    .map(segment=>segment.map(([x,y])=>[cx+x*sign,cy+y]));
  return [...edges,...hatch(1),...hatch(-1)];
}
const outsideOnly = scope => scope.groups?.length===1 && scope.groups[0]==='outside';
function legendPath(scope) {
  return scope.mode === 'tran'
    ? 'M176 235H216V275H176Z M176 255L196 235 M176 275L216 235 M196 275L216 255'
    : 'M176 255H231';
}
function legend(scope) {
  const names={wc:'WC',rooms:'Căn hộ',hall:'Hành lang',pkt:'PKT',ctb:'CTB',outside:'Ngoài nhà'};
  return (scope.mode==='tran'?'Trần':'Tường')+' — '+(scopeGroups(scope).map(g=>names[g]).filter(Boolean).join(', ') || 'Vùng vẽ');
}
function legendItems(scope,list) {
  const items=[];
  if (list.some(z=>!z.id.startsWith('wc-'))) {
    items.push({path:legendPath(scope),label:legend({...scope,groups:scopeGroups(scope).filter(g=>g!=='wc')})});
  }
  if (list.some(z=>z.id.startsWith('wc-'))) {
    items.push({path:legendPath(scope)+' M176 255L196 275 M176 235L216 275 M196 235L216 255',wc:true,label:'Trần WC'});
  }
  return items;
}
export function scopeSvg(block, scope, mono = false) {
  const W = 2000, H = 1414.286;
  const pts = p => p.map(([x,y]) => (x*W).toFixed(2) + ',' + (y*H).toFixed(2)).join(' ');
  const list = scopeZones(block, scope);
  if (!list.length) return '';
  const wcColor = '#e65c00';
  const color = mono ? '#111' : '#006bd6';
  const line = (a,b) => '<line x1="'+a[0]*W+'" y1="'+a[1]*H+'" x2="'+b[0]*W+'" y2="'+b[1]*H+'"/>';
  let art = '', band = '';
  for (const z of list) {
    if (z.id.startsWith('outside-')) {
      band += '<polyline points="'+pts(z.points)+'"/>';
    } else if (scope.mode === 'tran') {
      art += '<g stroke-linecap="round"'+(!mono && z.id.startsWith('wc-') ? ' stroke="'+wcColor+'"' : '')+'>'+outlinedCeiling(z).map(([a,b]) => line(a,b)).join('')+'</g>';
    } else art += '<' + (z.closed ? 'polygon' : 'polyline') + ' points="' + pts(z.points) + '"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">' +
    (mono && list.length ? '<rect x="372" y="478" width="1135" height="760" fill="white" opacity=".4"/><g fill="none" stroke="white" stroke-width="5" stroke-linejoin="round">'+art+'</g>' : '') +
    '<g fill="none" stroke="'+color+'" stroke-width="'+(mono ? 3.3 : 2.45)+'" stroke-linejoin="round" '+(scope.mode !== 'tran' ? 'stroke-dasharray="9 4"' : '')+'>'+art+'</g>' +
    (band ? '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="white" stroke-width="13">'+band+'</g><g stroke="'+color+'" stroke-width="9">'+band+'</g></g>' : '') +
    legendItems(scope,list).map(({path,label,wc},i)=>
      '<g transform="translate(0 '+(i*56)+')"><path fill="none" d="'+path+'" stroke="'+(wc && !mono ? wcColor : color)+'" stroke-width="3" '+(!outsideOnly(scope) && scope.mode==='tuong'?'stroke-dasharray="9 4"':'')+'/><text x="245" y="260" font-family="Arial,sans-serif" font-size="18" fill="#111">'+label+'</text></g>'
    ).join('')+'</svg>';
}
export function paperSize(paper) {
  return (paper === 'A4' ? [297,210] : [420,297]).map(mm => mm * 72 / 25.4);
}
export async function exportScopePdf(block, scope, info = {}, paper = 'A3') {
  const { PDFDocument, rgb, LineCapStyle } = await import('pdf-lib');
  const response = await fetch(planSource(block));
  if (!response.ok) throw new Error('Không tải được PDF');
  const src = await PDFDocument.load(await response.arrayBuffer());
  const out = await PDFDocument.create();
  const page = out.addPage(paperSize(paper));
  const scale = page.getWidth() / paperSize('A3')[0];
  const original = src.getPage(0);
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  const pdf = await pdfjs.getDocument({ data: await src.save() }).promise;
  const pdfPage = await pdf.getPage(1);
  const base = pdfPage.getViewport({scale: 1});
  const viewport = pdfPage.getViewport({scale: 4200 / base.width});
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  await pdfPage.render({canvasContext: ctx, viewport}).promise;
  const gray = document.createElement('canvas');
  gray.width = canvas.width; gray.height = canvas.height;
  const g = gray.getContext('2d');
  g.fillStyle = 'white'; g.fillRect(0,0,gray.width,gray.height);
  g.filter = 'grayscale(1)'; g.drawImage(canvas,0,0); g.filter = 'none';
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(gray.width*.15,gray.height*.30,gray.width*.64,gray.height*.65);
  const labels = [
    [0.266,0.083,0.097,info.work || ''],
    [0.405,0.083,0.045,info.floor || ''],
    [0.12,0.107,0.155,/^\d{4}-\d{2}-\d{2}$/.test(info.date || '') ? info.date.split('-').reverse().join(' / ') : (info.date || '')],
    [0.50,0.15,0.14,info.tvgs || ''],
    [0.69,0.15,0.14,info.bce || '']
  ];
  for (const [x,y,width,value] of labels) {
    if (!value) continue;
    const xx=x*gray.width, yy=y*gray.height, ww=width*gray.width;
    g.fillStyle='white'; g.fillRect(xx,yy-gray.height*.018,ww,gray.height*.021);
    let size=gray.height*.015;
    g.font=size+'px Arial';
    while (g.measureText(String(value)).width > ww && size > 10) { size--; g.font=size+'px Arial'; }
    g.fillStyle='black'; g.fillText(String(value),xx,yy);
  }
  g.save();
  g.scale(gray.width/2000,gray.height/1414.286);
  g.strokeStyle='black'; g.lineWidth=3;
  g.setLineDash(!outsideOnly(scope) && scope.mode==='tuong' ? [9,4] : []);
  g.fillStyle='black'; g.font='18px Arial';
  for (const {path,label} of legendItems(scope,scopeZones(block,scope))) {
    g.stroke(new Path2D(path));
    g.fillText(label,245,260);
    g.translate(0,56);
  }
  g.restore();
  const embedded = await out.embedJpg(gray.toDataURL('image/jpeg',0.95));
  await pdf.destroy();
  const { width: sw, height: sh } = original.getSize();
  const { width: w, height: h } = page.getSize();
  const k = Math.min(w/sw, h/sh), iw = sw*k, ih = sh*k, ox = (w-iw)/2, oy = (h-ih)/2;
  page.drawImage(embedded, { x: ox, y: oy, width: iw, height: ih });
  const pos = ([x,y]) => ({ x: ox+x*iw, y: oy+(1-y)*ih });
  const black = rgb(0,0,0), white = rgb(1,1,1);
  const segments = [], band = [];
  for (const z of scopeZones(block, scope)) {
    if (z.id.startsWith('outside-')) {
      for(let i=1;i<z.points.length;i++) band.push([z.points[i-1],z.points[i]]);
    } else if (scope.mode === 'tran') segments.push(...outlinedCeiling(z));
    else {
      for (let i=1; i<z.points.length; i++) segments.push([z.points[i-1],z.points[i]]);
      if (z.closed) segments.push([z.points[z.points.length-1],z.points[0]]);
    }
  }
  // Nét trắng dưới đường vẽ giúp đọc trên nền PDF.
  for (const color of [white, black]) {
    for (const [a,b] of segments) {
      if (color === black && scope.mode === 'tuong') {
        const dx=(b[0]-a[0])*iw, dy=(b[1]-a[1])*ih, len=Math.hypot(dx,dy);
        for (let t=0; t<len; t+=7.7*scale) {
          const u=t/len, v=Math.min(t+5.35*scale,len)/len;
          const at = q => pos([a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q]);
          page.drawLine({ start: at(u), end: at(v), thickness: 1.9*scale, color });
        }
      } else page.drawLine({ start: pos(a), end: pos(b), lineCap: scope.mode === 'tran' ? LineCapStyle.Round : LineCapStyle.Butt, thickness: (color === white ? 3 : 1.45)*scale, color });
    }
  }
  for (const color of [white,black]) {
    for (const [a,b] of band) page.drawLine({
      start:pos(a), end:pos(b), color, lineCap:LineCapStyle.Round,
      thickness:(color===white ? 13 : 9)*iw/2000
    });
  }
  return out.save();
}
