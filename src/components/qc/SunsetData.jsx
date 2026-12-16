import React from 'react';
import defaults from './sunsetConfig.json';
import {rows} from './sunsetWorkbook.json';

export function previousDay(day){
 if(!day)return '';
 const d=new Date(day+'T00:00:00Z');
 if(Number.isNaN(d.getTime()))return '';
 d.setUTCDate(d.getUTCDate()-1);
 return d.toISOString().slice(0,10);
}
export function updateRecord(row,patch){
 const next={...row,...patch};
 if('date' in patch)next.request=previousDay(next.date);
 if(patch.items && (patch.items.length!==row.items.length || patch.items.some(([name],i)=>name!==row.items[i][0])))
   next.content=patch.items.map(([name],i)=>(i+1)+'/ '+name).join('\n');
 return next;
}
export const requestNo=(r,c)=>r.vl?String(r.no).padStart(2,'0')+c['YCNT vật liệu']:r.no+c['YCNT xây dựng'];
export const reportNo=(r,c)=>r.no+c[r.vl?'BBNT vật liệu':'BBNT xây dựng'];

const sections={
 'Dự án':'Thông tin chung dự án','Chủ đầu tư':'Chủ đầu tư và quản lý dự án',
 'Bên giao thầu':'Bên A · Giao thầu','Đơn vị thi công':'Bên B · Nhận thầu',
 'Đơn vị thí nghiệm':'Thí nghiệm','Công tác':'Công tác và tiêu chuẩn',
 'Giờ bắt đầu':'Mặc định cho bộ mới','YCNT vật liệu':'Hậu tố số phiếu và biên bản'
};
const signing=[
 ['Chủ đầu tư','Đại diện CĐT','Chức vụ CĐT','Đại diện CĐT 2','Chức vụ CĐT 2'],
 ['Giám sát CĐT','Trưởng TVGS','Chức vụ trưởng TVGS','Đại diện QLDA','Chức vụ QLDA'],
 ['Tổng thầu','Chỉ huy tổng thầu','Chức vụ chỉ huy','Đại diện giao thầu','Chức vụ giao thầu'],
 ['Thi công','Đại diện thi công','Chức vụ thi công','Kỹ thuật thi công','Chức vụ kỹ thuật'],
 ['Thí nghiệm','Đại diện thí nghiệm','Chức vụ thí nghiệm','Đại diện thí nghiệm 2','Chức vụ thí nghiệm 2']
];
const signerFields=new Set(signing.flatMap(g=>g.slice(1)));
export function loadConfig(saved={}){
 const next={...defaults,...saved};
 // Only replace the original Villa template. Keep any user-entered values.
 if(!saved['Công trình'] && /159\/2026\/HĐ\/NDC-PK/.test(saved['Hợp đồng'])){
  const legacy={'Dự án':/Sun Tropical Village/i,'Hạng mục':/^Thi công sơn hoàn thiện mặt ngoài$/i,
    'Nơi nghiệm thu':/^Công trình Khu Villa$/i,'Bên giao thầu':/^Công ty TNHH Xây dựng Nam Đảo$/i,
    'Đơn vị thi công':/^Công Ty TNHH Xây Dựng Thương Mại Trang Trí Nội Thất Phúc Khang$/i,
    'Hợp đồng':/159\/2026\/HĐ\/NDC-PK/};
  for(const [key,re] of Object.entries(legacy))if(re.test(saved[key]))next[key]=defaults[key];
 }
 return next;
}
export function Settings({config,update}){
 function download(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)],{type:'application/json'}));
  a.download='SUNSET-4.7-Cau-hinh.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 async function upload(e){
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try{
   const raw=JSON.parse(await file.text());
   if(!raw?.['Hợp đồng']||!raw?.['Dự án'])throw Error();
   const data=loadConfig(raw);
   if(!Object.keys(defaults).every(k=>typeof data?.[k]==='string'))throw Error();
   update(Object.fromEntries(Object.keys(defaults).map(k=>[k,data[k]])));
  }catch{alert('File không đúng mẫu cấu hình SUNSET 4.7.')}
 }
 function field(k){
   const props={'aria-label':k,value:config[k],onChange:e=>update({...config,[k]:e.target.value})};
   return k==='Ngày ký'?<input type="date" {...props}/>:<textarea rows={k==='Tiêu chuẩn sơn'?3:1} {...props}/>;
 }
 return <div className="sunset-settings">
 <section><strong>Cấu hình chung · SUNSET TOWN 4.7</strong>
 <button onClick={()=>update({...config,...Object.fromEntries(Object.entries(defaults).filter(([k,v])=>v&&!signerFields.has(k)&&Object.keys(defaults).indexOf(k)<23&&k!=='Ban QLDA'))})}>Điền từ HĐ 232 đã đối chiếu</button>
 <button onClick={download}>Tải file cấu hình</button><label>Nhập cấu hình <input type="file" accept=".json" onChange={upload}/></label>
 <p>Thay đổi áp dụng cho các mẫu SUNSET. Bấm Lưu hồ sơ để lưu cả Data và cấu hình.</p></section>
 <p>Hợp đồng 232/2026/HĐ/PCC-QTPK · Trang 1–3. Hạng mục theo trang 2 của bản ký.</p>
 {Object.keys(defaults).map(k=>{
 if(k==='Đại diện CĐT')return <React.Fragment key={k}>
 <h3>Thành phần ký nghiệm thu</h3>
 <p>Danh sách theo mẫu Excel. Kiểm tra lại nhân sự cho Block 4.7 trước khi in.</p>
 <div style={{overflowX:'auto'}}><table className="sunset-signers"><thead>
 <tr>{signing.map(([name])=><th key={name} colSpan={2}>{name}</th>)}</tr>
 <tr>{signing.map(([name])=><React.Fragment key={name}><th>Họ tên</th><th>Chức vụ</th></React.Fragment>)}</tr>
 </thead><tbody>{[1,3].map(i=><tr key={i}>{signing.flatMap(g=>g.slice(i,i+2).map(key=><td key={key}>{field(key)}</td>))}</tr>)}</tbody></table></div>
 </React.Fragment>;
 if(signerFields.has(k))return null;
 return <React.Fragment key={k}>
 {sections[k]&&<h3>{sections[k]}</h3>}
 <label>{k}{field(k)}</label>
 </React.Fragment>})}
 </div>
}

export function DataSheet({list,vl,select,add,open,edit,config,all}){
 const materials=new Map([...rows,...all].flatMap(r=>r.items.filter(a=>a[0]&&a[1]).map(a=>[a[0],a])));
 const works=[...new Set(all.filter(r=>!r.vl&&r.content).map(r=>r.content))];
 const fields={request:'Ngày kiểm tra',date:'Ngày nghiệm thu',start:'Bắt đầu',end:'Kết thúc',note:'Ghi chú'};
 return <div className="sunset-data">
 <section><button aria-pressed={true}>Công việc xây dựng ({all.filter(r=>!r.vl).length})</button>
 <button onClick={add}>+ Thêm bộ</button>
 <small>Ngày kiểm tra tự lùi 1 ngày so với ngày nghiệm thu.</small></section>
 <datalist id="sunset-materials">{Array.from(materials.keys()).map(m=><option key={m} value={m}/>)}</datalist>
 <div className="sunset-grid"><table><thead><tr>{['STT','Nội dung nghiệm thu','Vị trí','Ngày kiểm tra','Ngày nghiệm thu','Bắt đầu','Kết thúc','Ghi chú','Danh mục','Lấy mẫu','Sơn','Xem phiếu'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{list.map(r=>{
 const change=p=>edit(r.id,p);
 return <tr key={r.id}><td>{r.no}</td>
 <td>{vl?<>{r.items.map((a,i)=><div className="sunset-item" key={i}>{a.map((val,j)=><input key={j} aria-label={['Tên vật liệu','Đơn vị','Tiêu chuẩn','Số lượng'][j]} list={j===0?'sunset-materials':undefined} value={val} title={String(val)} onChange={e=>{
 const v=e.target.value,b=[...a];b[j]=v;
 if(j===0){const m=materials.get(v);if(m){b[1]=m[1];b[2]=m[2]}else if(materials.has(a[0])){b[1]=b[2]=''}}
 change({items:r.items.map((x,k)=>k===i?b:x)});
 }}/>)}<button title="Bỏ vật liệu" onClick={()=>change({items:r.items.filter((_,k)=>k!==i)})}>×</button></div>)}
 <button onClick={()=>change({items:[...r.items,['','','','']]})}>+ Vật liệu</button></>:<>
 <select aria-label="Dùng lại nội dung" value="" onChange={e=>change({content:e.target.value})}><option value="" disabled>Chọn nội dung đã nhập</option>{works.map(x=><option key={x} value={x}>{x}</option>)}</select>
 <textarea rows={4} value={r.content} onChange={e=>change({content:e.target.value})}/></>}</td>
 {!vl&&<td><textarea rows={3} value={r.location} onChange={e=>change({location:e.target.value})}/></td>}
 {Object.keys(fields).map(k=><td key={k}><input aria-label={fields[k]} type={['date','request'].includes(k)?'date':'text'} readOnly={k==='request'} value={k==='request'?previousDay(r.date):r[k]||''} onChange={e=>change({[k]:e.target.value})}/></td>)}
 {(vl?['listed']:['listed','sample','paint']).map(k=><td key={k}><input type="checkbox" checked={!!r[k]} onChange={e=>change({[k]:e.target.checked})}/></td>)}
 <td><button onClick={()=>open(vl?1:2,r)}>{requestNo(r,config)}<br/>{reportNo(r,config)}</button>{!vl&&<button onClick={()=>open(3,r)}>{r.no+config['Kiểm tra sơn']}</button>}</td></tr>
 })}</tbody></table></div></div>
}
