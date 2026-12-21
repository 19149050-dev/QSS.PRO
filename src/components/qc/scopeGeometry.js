import {hPlan,g9Plan,g8Stairs,g8WC} from './dinhHoaPlans';
import baseZones from './g8Zones.json';
import loggiaGeometry from './loggiaZones.json';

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
// G9 uses the shared template; corrections checked on G8 stay local to G8.
const { roomOverrides, ...sharedG8 } = baseZones;
const sharedZones = {...sharedG8, wc:g8WC, hall:hallAreas, ctb:g8Stairs, outside, pkt:[
  [601,511,648,511,648,545,601,545],
  [656,511,701,511,701,545,656,545]
]};
const g9 = g9Plan(sharedZones);
export const zones = { ...sharedZones, rooms: sharedZones.rooms.map((area, i) => roomOverrides?.[i] || area) };
export const planZones = (block, mode = 'tuong') => {
  const base = block === 'G8' ? zones : block === 'G9' ? g9 : hPlan;
  const shapes = loggiaGeometry[block === 'G8' || block === 'G9' ? block : 'H9-H12'];
  const loggia = shapes?.[mode === 'tran' ? 'ceilings' : 'walls'] || [];
  return { ...base, loggia: loggia.map(a => a.map((v,i)=>v*(i%2?1414.286/842:2000/1191)-(i%2?490:380))) };
};
export const isOpenScopeZone = (group, mode) => group === 'outside' || (group === 'loggia' && mode === 'tuong');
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
  const [g,...parts]=id.split('-');
  const i=parts.at(-1);
  return g==='loggia' ? 'Lô gia/ban công '+(Number(i)+1) : g==='wc' ? 'Trần WC '+(Number(i)+1) : g==='ctb' ? ['Cầu thang bộ A','Cầu thang bộ B'][i] : g==='outside' ? axisNames[i] : g==='pkt' ? ['P. Nước','P. Điện'][i] :
    ({hall:'Hành lang',rooms:'Căn hộ · vùng',custom:'Vùng vẽ'}[g] || g)+' '+(Number(i)+1);
};
export const scopeKey = (block, floor, work) => JSON.stringify([block || '', String(floor || '').trim(), String(work || '').trim()]);
export const planSource = (block) => block === 'G8' || block === 'G9' ? '/qc-plans/' + block + '.pdf' : '/qc-plans/H9-H12.pdf';
export const emptyScope = (block = 'G8') => ({
  groups: ['rooms', 'hall'], skip: [], custom: { tuong: [], tran: [] }, mode: 'tuong', block
});
// Chọn từng bộ Light mà không làm thay đổi cách tô nét từng khu vực.
export const LIGHT_PRESETS = {
  tuong: [
    { id:'apartment', label:'Tường căn hộ', groups:['rooms'] },
    { id:'common', label:'Tường hành lang - PKT - CTB', groups:['hall','pkt','ctb'] },
    { id:'loggia', label:'Tường lô gia', groups:['loggia'] },
    { id:'outside', label:'Tường ngoài nhà', groups:['outside'] },
  ],
  tran: [
    { id:'apartment', label:'Trần BTCT căn hộ', groups:['rooms'] },
    { id:'common', label:'Trần hành lang - trần WC - trần CTB', groups:['hall','wc','ctb'] },
    { id:'loggia', label:'Trần lô gia', groups:['loggia'] },
  ],
};

export function scopeGroups(scope) {
  return (scope.groups || []).filter(g => scope.mode === 'tuong' ? g !== 'wc' : g !== 'outside' && g !== 'pkt');
}
export const scopeZoneId = (group,i,mode) => group === 'loggia' ? 'loggia-'+mode+'-'+i : group+'-'+i;
export function scopeZones(block, scope) {
  const groups = scopeGroups(scope);
  const result = [];
  const zones = planZones(block, scope.mode);
  if (block) {
    for (const group of Object.keys(zones)) {
      if (!groups.includes(group)) continue;
      zones[group].forEach((a, i) => {
        const id = scopeZoneId(group,i,scope.mode);
        if ((scope.skip || []).includes(id)) return;
        const points = [];
        for (let j = 0; j < a.length; j += 2) points.push([(a[j] + 380) / 2000, (a[j + 1] + 490) / 1414.286]);
        result.push({ id, points: scope.edits?.[id] || points, closed: !isOpenScopeZone(group, scope.mode) });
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

// Dùng cùng nét, hatch và chú giải trên màn hình, in hồ sơ và PDF xuất riêng.
const STYLES = {
  roomWall: { color:'#006bd6', dash:[9,4], width:2.45, path:'M176 255H231', label:'Tường căn hộ' },
  hallWall: { color:'#d96b00', dash:[16,6], width:3.6, keepPrintColor:true, path:'M176 255H231', label:'Tường hành lang' },
  serviceWall: { color:'#9147a7', dash:[3,5], width:3.15, path:'M176 255H231', label:'Tường PKT / cầu thang bộ' },
  loggiaWall: { color:'#e11d26', dash:[14,4,3,4], width:5, keepPrintColor:true, mark:'M179 260L211 245', path:'M176 246V267H216V246', label:'Tường lô gia / ban công' },
  outsideWall: { color:'#b73726', dash:[], width:9, path:'M176 255H231', label:'Tường ngoài nhà' },
  ceiling: { color:'#006bd6', dash:[], width:2.45, path:'M176 235H216V275H176Z M176 255L196 235 M176 275L216 235 M196 275L216 255', label:'Trần trong nhà' },
  wc: { color:'#e65c00', dash:[], width:2.45, path:'M176 235H216V275H176Z M176 255L196 235 M176 275L216 235 M196 275L216 255 M176 255L196 275 M176 235L216 275 M196 235L216 255', label:'Trần WC' },
  loggiaCeiling: { color:'#097968', dash:[], width:2.45, path:'M176 235H216V275H176Z M176 235L216 275 M176 255L196 275 M196 235L216 255', label:'Trần lô gia / ban công' },
};
export function scopeStyleKey(mode, id) {
  const group = id.split('-')[0];
  if (mode === 'tran') return group === 'wc' ? 'wc' : group === 'loggia' ? 'loggiaCeiling' : 'ceiling';
  if (group === 'outside') return 'outsideWall';
  if (group === 'loggia') return 'loggiaWall';
  if (group === 'hall') return 'hallWall';
  return group === 'pkt' || group === 'ctb' ? 'serviceWall' : 'roomWall';
}
const pointsToEdges = ({points,closed}) => points.slice(closed?0:1).map((p,i) =>
  closed ? [p,points[(i+1)%points.length]] : [points[i],p]);
function scopeSegments(zone, style) {
  const edges = pointsToEdges(zone);
  if (style !== 'ceiling' && style !== 'wc' && style !== 'loggiaCeiling') return edges;
  const {points} = zone;
  if (style === 'ceiling') return [...edges, ...diagonalSegments(points)];
  const cx = points.reduce((sum,p)=>sum+p[0],0)/points.length;
  const cy = points.reduce((sum,p)=>sum+p[1],0)/points.length;
  const hatch = (sign, spacing) => diagonalSegments(points.map(([x,y])=>[(x-cx)*sign,y-cy]),spacing)
    .map(segment=>segment.map(([x,y])=>[cx+x*sign,cy+y]));
  return style === 'wc'
    ? [...edges,...hatch(1,.009),...hatch(-1,.009)]
    : [...edges,...hatch(-1,.007)];
}
// Gạch chéo chỉ là ký hiệu, không phải cạnh tường hay hatch trần.
export function loggiaWallMarks(block,scope,list=scopeZones(block,scope)) {
  if (scope.mode !== 'tuong' || !block) return [];
  const walls = list.filter(z=>z.id.startsWith('loggia-') && z.points.length===2);
  if (walls.length<2) return [];
  const near = (a,b) => Math.abs(a[0]-b[0])<1e-8 && Math.abs(a[1]-b[1])<1e-8;
  return scopeZones(block,{mode:'tran',groups:['loggia']}).flatMap(z=>{
    const edges=pointsToEdges(z);
    const included=edges.filter(([a,b])=>walls.some(({points:[c,d]})=>
      (near(a,c)&&near(b,d)) || (near(a,d)&&near(b,c))));
    if (included.length<2) return [];
    const [x,y]=z.points[0], [r,b]=z.points[2], dx=r-x, dy=b-y;
    return [[[x+.07*dx,b-.12*dy],[r-.07*dx,y+.12*dy]]];
  });
}
function legendItems(scope,list) {
  const used = new Set(list.map(z=>scopeStyleKey(scope.mode,z.id)));
  return Object.entries(STYLES).filter(([key])=>used.has(key)).map(([,s])=>s);
}
export function scopeSvg(block, scope, mono = false) {
  const W = 2000, H = 1414.286;
  const pts = p => p.map(([x,y]) => (x*W).toFixed(2) + ',' + (y*H).toFixed(2)).join(' ');
  const list = scopeZones(block, scope);
  if (!list.length) return '';
  const line = (a,b) => '<line x1="'+a[0]*W+'" y1="'+a[1]*H+'" x2="'+b[0]*W+'" y2="'+b[1]*H+'"/>';
  const paths = list.map(z=>{
    const key = scopeStyleKey(scope.mode,z.id);
    const style = STYLES[key];
    const path = scope.mode === 'tran'
      ? scopeSegments(z,key).map(([a,b])=>line(a,b)).join('')
      : '<' + (z.closed ? 'polygon' : 'polyline') + ' points="' + pts(z.points) + '"/>';
    return { key,style,path };
  });
  const markStyle=STYLES.loggiaWall;
  const marks=loggiaWallMarks(block,scope,list).map(([a,b])=>line(a,b)).join('');
  const markArt=marks?'<g stroke="white" stroke-width="8.5">'+marks+'</g><g data-qc-loggia-mark="1" stroke="'+markStyle.color+'" stroke-width="5">'+marks+'</g>':'';
  const halos = paths.filter(({key})=>mono || key==='outsideWall').map(({style,path})=>
    '<g stroke="white" stroke-width="'+(style.width+3.5)+'">'+path+'</g>');
  const lines = paths.map(({key,style,path})=>'<g stroke="'+(mono && !style.keepPrintColor?'#111':style.color)+'" stroke-width="'+
    (style.width+(mono && key!=='outsideWall' ? .55 : 0))+'"'+
    (style.dash.length?' stroke-dasharray="'+style.dash.join(' ')+'"':'')+'>'+path+'</g>');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">' +
    (mono ? '<rect x="372" y="478" width="1135" height="760" fill="white" opacity=".4"/>' : '') +
    '<g fill="none" stroke-linejoin="round" stroke-linecap="'+(scope.mode==='tran'?'round':'butt')+'">'+halos.concat(lines).join('')+markArt+'</g>' +
    legendItems(scope,list).map(({path,label,color,dash,width,mark,keepPrintColor},i)=>{
      const ink=mono&&!keepPrintColor?'#111':color;
      return '<g transform="translate(0 '+(i*(scope.mode==='tuong'?40:50))+')" fill="none" stroke="'+ink+'" stroke-width="'+width+'"><path d="'+path+'"'+
      (dash.length?' stroke-dasharray="'+dash.join(' ')+'"':'')+'/>'+
      (mark?'<path d="'+mark+'"/>':'')+'<text x="245" y="260" stroke="none" font-family="Arial,sans-serif" font-size="18" fill="#111">'+label+'</text></g>';
    }).join('')+'</svg>';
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
  const title = info.titleLayout?.cong;
  if (title && info.caption) {
    const scale = viewport.scale / base.scale;
    const x = title.x * scale, y = title.y * scale;
    const w = Math.max(title.w + 4, info.titleLayout.stopX ? info.titleLayout.stopX - title.x - 12 : 0) * scale;
    const font = title.h * scale;
    // Che toàn bộ dòng mẫu, kể cả ô Tầng, rồi thu chữ để không đè phần xác nhận.
    const prefix = 'Mặt bằng nghiệm thu công tác ';
    g.fillStyle='white'; g.fillRect(x-2*scale,y-font,w+2*scale,font*1.30);
    let size=font, prefixWidth=0;
    const measure = () => {
      g.font=size+'px Arial'; prefixWidth=g.measureText(prefix).width;
      g.font='bold '+size+'px Arial';
      return prefixWidth+g.measureText(info.caption).width;
    };
    while(measure()>w && size>8) size--;
    g.fillStyle='black'; g.font=size+'px Arial'; g.fillText(prefix,x,y);
    g.font='bold '+size+'px Arial'; g.fillText(info.caption,x+prefixWidth,y,Math.max(1,w-prefixWidth));
  }
  const labels = [
    ...(title && info.caption ? [] : [
      [0.266,0.083,0.097,info.work || ''],
      [0.405,0.083,0.045,info.floor || ''],
    ]),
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
  g.strokeStyle='black';
  g.fillStyle='black'; g.font='18px Arial';
  const list = scopeZones(block,scope);
  for (const {path,label,width,dash,mark,color,keepPrintColor} of legendItems(scope,list)) {
    g.strokeStyle=keepPrintColor?color:'black';
    g.lineWidth = width;
    g.setLineDash(dash);
    g.stroke(new Path2D(path));
    if(mark){ g.setLineDash([]); g.stroke(new Path2D(mark)); }
    g.fillText(label,245,260);
    g.translate(0,scope.mode==='tuong'?40:50);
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
  const printInk = style => style.keepPrintColor
    ? rgb(...style.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255)) : black;
  const strokeScale = iw / 2000;
  const drawable = list.map(z=>{
    const key = scopeStyleKey(scope.mode,z.id);
    return { style:STYLES[key], segments:scopeSegments(z,key) };
  });
  drawable.push({style:{...STYLES.loggiaWall,dash:[]},segments:loggiaWallMarks(block,scope,list)});
  // Nền trắng liền nét giúp phân biệt các mẫu khi in đen trắng.
  for (const color of [white, black]) for (const {style,segments} of drawable) {
    const ink = color===white ? white : printInk(style);
    for (const [a,b] of segments) page.drawLine({
      start:pos(a), end:pos(b), color:ink,
      lineCap:scope.mode==='tran'?LineCapStyle.Round:LineCapStyle.Butt,
      thickness:(style.width+(color===white?3.5:.55))*strokeScale,
      dashArray:color===black?style.dash.map(d=>d*strokeScale):undefined
    });
  }
  return out.save();
}
