'use client';
import React,{useEffect,useState,useRef} from 'react';
import {supabase} from '@/lib/supabase';
import {SUNSET} from './sunset';
import {templates,rows as source} from './sunsetWorkbook.json';


import defaults from './sunsetConfig.json';
import {DataSheet,Settings,loadConfig,requestNo,reportNo,updateRecord} from './SunsetData';
const {SON:S,NTXD:N,VLDV:V}=templates;
const tabs=['DANHMUCHSNT','NTXD','SON','Data','Cấu hình','HSQC'];
const navIds=tabs;
const forms=tabs.slice(0,3).map(label=>({id:label,label}));
const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d');
const date=v=>v?.split('-').reverse().join('/')||'…/…/……';
const subject=r=>[r.content,r.location].filter(Boolean).join('\n');
function Index({rows,open,c}){
 return <article className="sunset-qc-index"><h2>DANH MỤC HỒ SƠ NGHIỆM THU</h2>
 <table><thead><tr>{['STT','Nội dung nghiệm thu','Ngày nghiệm thu','Số biên bản','Ghi chú'].map(t=><th key={t}>{t}</th>)}</tr></thead>
 {[false].map(vl=><React.Fragment key={String(vl)}>
 <tbody><tr><th>{vl?'A':'B'}</th><th colSpan={4}>{vl?'NGHIỆM THU VẬT LIỆU ĐẦU VÀO':'BIÊN BẢN NGHIỆM THU'}</th></tr></tbody>
 {rows.filter(r=>!r.vl&&r.listed).map(r=>{
 const target=vl?1:2;
 const entries=[['Phiếu yêu cầu nghiệm thu',r.request,r.no+(vl?c['YCNT vật liệu']:c['YCNT trong danh mục']),target],
 [vl?'Biên bản nghiệm thu vật liệu đầu vào':'Biên bản nghiệm thu công việc xây dựng',r.date,reportNo(r,c),target]];
 if(r.sample)entries.push(['Biên bản lấy mẫu',r.date,r.no+c['Lấy mẫu'],target]);
 if(r.paint)entries.push(['Biên bản kiểm tra công việc xây dựng',r.date,r.no+c['Kiểm tra trong danh mục'],3]);
 return <tbody key={r.id}><tr><th>{r.no}</th><td colSpan={4}><button onClick={()=>open(target,r)}>{subject(r)}</button></td></tr>
 {entries.map(([text,day,num,tab])=><tr key={text}><td/><td><button onClick={()=>open(tab,r)}>{text}</button></td><td>{date(day)}</td><td>{num}</td><td>{r.note}</td></tr>)}</tbody>
 })}</React.Fragment>)}</table></article>
}
const contract=c=>c['Hợp đồng'].replace(/^HĐ số:\s*/i,'')+(c['Ngày ký']?' ngày '+date(c['Ngày ký']):'');
function Project({c}){return <><p><b>Dự án</b>　{c['Dự án']}</p><p><b>Công trình</b>　{c['Công trình']}</p><p><b>Hạng mục</b>　{c['Hạng mục']}</p><p><b>Địa điểm</b>　{c['Địa điểm']}</p></>}
function Sign({c}){return <div className="sunset-qc-sign">{['A','C','F'].map((col,i)=><div key={c}><b>{S[col+38]}</b><br/><i>(Ký, ghi rõ họ tên)</i><p>{people(c)[i]}</p></div>)}</div>}
const people=c=>[c['Đại diện QLDA'],c['Đại diện giao thầu'],c['Đại diện thi công']];
function Header({day,c}){return <center><b>{N.C3}<br/>{N.C4}</b><p style={{textAlign:'right'}}><i>{c['Nơi lập']}, ngày {date(day)}</i></p></center>}
function Forms({r,c}){
 const t=r.vl?V:N;
 return <>
 <article><Header c={c} day={r.request}/><Project c={c}/><h2>{N.C11}</h2><center>Số {requestNo(r,c)}</center>
 <p><b>Kính gửi</b></p><p>- {c['Bên giao thầu']}</p><p>- {c['Ban QLDA']} - {c['Dự án']}</p>
 <table><thead><tr>{['TT','Nội dung yêu cầu','Ngày giờ','Bên nhận thầu','Bên giao thầu','Ban QLDA'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody><tr><td>1</td><td style={{width:'35%'}}>{subject(r)}</td><td>{r.start} – {r.end}<br/>{date(r.date)}</td><td>{c['Đại diện thi công']}</td><td>{c['Đại diện giao thầu']}</td><td>{c['Đại diện QLDA']}</td></tr></tbody></table>
 <p><b>{N.G24}</b></p><p>{N.E25} {N.E26}</p><p><b>{N.G27}</b></p><center style={{marginTop:65}}><b>{c['Đại diện thi công']}</b></center></article>
 <article><Header c={c} day={r.date}/><center>{c['Chủ đầu tư']} · {c['Ban QLDA']}</center><h2>BIÊN BẢN SỐ {reportNo(r,c)}<br/>{r.vl?V.C41+' '+V.C42:N.C47}</h2>
 <Project c={c}/><h3>1. Đối tượng nghiệm thu</h3><p>{subject(r)}</p>
 <h3>2. Thành phần trực tiếp tham gia nghiệm thu</h3>
 {[N.E55.split(':')[0]+': '+c['Ban QLDA']+' - '+c['Dự án'],N.E58.split(':')[0]+': '+c['Bên giao thầu'],N.E61.split(':')[0]+': '+c['Đơn vị thi công']].map((v,i)=><div key={i}><b>{v}</b><p>Ông {people(c)[i]}　·　{[c['Chức vụ QLDA'],c['Chức vụ giao thầu'],c['Chức vụ thi công']][i]}</p></div>)}
 <h3>3. Thời gian nghiệm thu</h3><p>Bắt đầu {r.start} ngày {date(r.date)}　 Kết thúc {r.end} ngày {date(r.date)}</p><p>Tại {c['Nơi nghiệm thu']}</p>
 <h3>4. Đánh giá công việc xây dựng đã thực hiện</h3><b>a. Các tài liệu làm căn cứ nghiệm thu</b>
 {Array.from({length:r.vl?9:3},(_,i)=><div key={i}>{i===0?'- Hợp đồng xây dựng số: '+contract(c):t['D'+((r.vl?65:70)+i)]}</div>)}
 {!r.vl&&<><div>- Phiếu yêu cầu nghiệm thu ngày {date(r.request)}, số {requestNo(r,c)}</div><div>- Tiêu chuẩn, quy phạm xây dựng được áp dụng: {c['Tiêu chuẩn nghiệm thu']}</div></>}
 </article>
 <article><center>{reportNo(r,c)} · {date(r.date)}</center>
 <h3>b. {r.vl?V.E74+' '+V.E75:N.E75}</h3>
 {(r.vl?[V.D76,V.D77]:[N.D76,N.D77,N.D78,N.D79]).map(v=><p key={v}>{v}</p>)}
 {r.vl&&<><h3>c. Khối lượng nghiệm thu</h3><table><thead><tr>{['STT','Đối tượng nghiệm thu','Đơn vị','Tiêu chuẩn áp dụng','Số lượng','Ghi chú'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{r.items.map((a,i)=><tr key={i}><td>{i+1}</td>{a.map((x,j)=><td key={j}>{x}</td>)}<td/></tr>)}</tbody></table></>}
 <p>Các ý kiến khác　{r.opinion||'............................................'}</p>
 <h3>5. Kết luận</h3><p>{r.result==='yes'?'☒':'☐'} Chấp nhận nghiệm thu　　　　 {r.result==='no'?'☒':'☐'} Không chấp nhận nghiệm thu</p>
 {[N.D84,N.D86,N.D88].map(x=><p key={x}>{x}</p>)}<h3>6. Các thành phần tham gia nghiệm thu</h3><Sign c={c}/></article>
 </>
}
function Paint({r,change,c}){
 const checks=r.checks||{};
 return <article className="sunset-qc-paint"><h2>{S.A1}</h2><center>MÃ HIỆU BB　{r.no}{c['Kiểm tra sơn']}</center><Project c={c}/>
 <p>Bắt đầu {r.start} ngày {date(r.date)}　 Kết thúc {r.end} ngày {date(r.date)}</p>
 <p><b>{S.A5}</b>　{c['Hạng mục']} {r.location}</p><p><b>{S.D5}</b>　{r.location} · {c['Nơi nghiệm thu']}</p>
 <b>{S.A9}</b><div>{S.A10} {c['Bản vẽ thi công']}</div><div>{S.A11} {c['Tiêu chuẩn sơn']}</div><div>{S.A12} HĐ số {contract(c)}</div><div>{S.A13}</div>
 <table><thead><tr>{['STT','Nội dung kiểm tra','Phương pháp','Sai số','Thời gian','Đạt','Không đạt','Ghi chú'].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{Array.from({length:17},(_,k)=>k+16).map(i=>[16,26,31].includes(i)?<tr key={i}><th>{S['A'+i]}</th><th colSpan={7}>{S['B'+i]}</th></tr>:
 <tr key={i}><td>{i-(i<26?16:i<31?26:31)}</td><td style={{width:'40%'}}>{S['B'+i]}</td><td>{S['C'+i]}</td><td/><td/>
 {['Đạt','Không đạt'].map(x=><td key={x}><button aria-label={S['B'+i]+' '+x} onClick={()=>change({checks:{...checks,[i]:checks[i]===x?'':x}})}>{checks[i]===x?'☒':'☐'}</button></td>)}<td/></tr>)}</tbody></table>
 <h3>Kết luận</h3><p>{r.paintResult||'.................................................................................'}</p><Sign c={c}/></article>
}
export default function SunsetRecords({Toolbar,projects,setActiveProject}){
 const [rows,setRows]=useState(null),[tab,setTab]=useState(3),[ids,setIds]=useState(['v1','x1']);
 const [status,setStatus]=useState('Đang tải…'),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false);
 const [config,setConfig]=useState(defaults),[dataGroup,setDataGroup]=useState(0);
 const grid=useRef(null),stored=useRef(null),paper=useRef(null);
 const [search,setSearch]=useState('');
 const query=()=>supabase.from('qc_sheets').select('data,updated_at').eq('project_name',SUNSET).eq('kind','quality');
 useEffect(()=>{let off=false;query().maybeSingle().then(({data,error})=>{
   if(off)return;
   if(error){setStatus(error.message);return}
   stored.current=data;
   setConfig(loadConfig(data?.data?.sunsetConfig||{}));
   setRows(data?.data?.sunsetRecords??source);
   setStatus(data?.data?.sunsetRecords?'Đã lưu':'Dữ liệu từ NGHIỆM THU NEW.xlsx');
 });return()=>{off=true}},[]);
 useEffect(()=>{if(!dirty)return;const warn=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty]);
 async function save(){
   setBusy(true);
   try{
     const prev=stored.current;
     const payload={project_name:SUNSET,kind:'quality',data:{...prev?.data,sunsetRecords:rows,sunsetConfig:config},updated_at:new Date().toISOString()};
     const table=supabase.from('qc_sheets');
     const op=prev?table.update(payload).eq('project_name',SUNSET).eq('kind','quality').eq('updated_at',prev.updated_at):table.insert(payload);
     const {data,error}=await op.select('data,updated_at').single();
     if(error)throw error;
     stored.current=data;setDirty(false);setStatus('Đã lưu');
   }catch(e){setStatus('Chưa lưu được · '+e.message);return false}
   finally{setBusy(false)}
   return true;
 }
 const group=1;
 const list=rows?.filter(x=>!x.vl)||[];
 const filtered=list.filter(x=>normalize([String(x.no).padStart(4,'0'),x.content,x.location,x.note,date(x.date),date(x.request),requestNo(x,config),reportNo(x,config),...x.items.flat()].join(' ')).includes(normalize(search.trim())));
 const r=list.find(x=>x.id===ids[group])||list[0];
 const open=(t,item)=>{if((t===4||t===6)&&tab>0&&tab<4)setDataGroup(group);setTab(t);if(item)setIds(old=>old.map((id,i)=>i===(item.vl?0:1)?item.id:id));paper.current?.scrollTo(0,0)};
 const markDirty=()=>{setDirty(true);setStatus('Chưa lưu')};
 const edit=(id,patch)=>{setIds(old=>old.map((v,i)=>i===group?id:v));setRows(old=>old.map(x=>x.id===id?updateRecord(x,patch):x));markDirty()};
 const change=patch=>edit(r.id,patch);
 const add=()=>{
   setSearch("");
   const no=Math.max(0,...list.map(x=>x.no))+1;
   const item={id:crypto.randomUUID(),vl:false,no,content:'',location:'',request:'',date:'',start:config['Giờ bắt đầu'],end:config['Giờ kết thúc'],items:[],listed:true,paint:true,note:config['Ghi chú']};
   setRows([...rows,item]);open(tab,item);markDirty();
   if(tab===3)requestAnimationFrame(()=>grid.current?.querySelector('tbody tr:last-child')?.scrollIntoView({block:'nearest'}));
 };
 const reviewVilla=tab===0?rows?.some(x=>x.listed&&/vill+a/i.test(subject(x))):r&&/vill+a/i.test(subject(r));
 const print=()=>{
   const win=window.open('','_blank');
   if(!win){alert('Cho phép mở cửa sổ in.');return}
   win.document.open();
   win.document.write('<!doctype html><html><head><style>@page{size:A4 portrait;margin:12mm}</style></head><body></body></html>');
   win.document.title=tabs[tab]+' - '+SUNSET;
   document.querySelectorAll('style,link[rel="stylesheet"]').forEach(el=>win.document.head.append(el.cloneNode(true)));
   const copy=paper.current.cloneNode(true);copy.style.cssText='height:auto;overflow:visible;padding:0';
   win.document.body.append(copy);
   win.onload=async()=>{await win.document.fonts.ready;win.print()};
   win.document.close();
 };
 return <div className="sunset-qc-root">
 <Toolbar inputLabel="Đầu vào" forms={forms} tab={navIds[tab]} setTab={id=>open(navIds.indexOf(id))}
   {...{projects,search,setSearch}} selectedProject={SUNSET} disabled={busy}
   setActiveProject={async name=>{if(!dirty||await save())setActiveProject(name)}}>
   {(!rows||dirty||busy)&&<small role="status">{status}</small>}
   {dirty&&<button className="text-sm font-semibold text-indigo-700" disabled={busy} onClick={save}>{busy?'Đang lưu…':'Lưu hồ sơ'}</button>}
   {(tab<3||tab===5)&&<button className="text-sm font-semibold text-indigo-700" disabled={!rows} onClick={print}>In / PDF A4</button>}
 </Toolbar>
 {rows&&(tab===3||tab===4)&&<fieldset ref={grid} className="sunset-editor" disabled={busy}>
 {tab===3?<DataSheet {...{list:filtered,all:rows.filter(x=>!x.vl),vl:false,select:setDataGroup,add,open,edit,config}}/>:<Settings config={config} update={v=>{setConfig(v);markDirty()}}/>}
 </fieldset>}
 {rows&&(tab<3||tab===5)&&<>
 {reviewVilla&&/4\.7/.test(config['Hạng mục'])&&<p className="bg-amber-50 text-amber-900 px-4 py-2">Nội dung còn ghi Villa. Kiểm tra vị trí và công tác trong Đầu vào trước khi in Block 4.7.</p>}{tab>0&&<fieldset disabled={busy}>
 <label>Mã dò tìm<select value={r.id} onChange={e=>open(tab,list.find(x=>x.id===e.target.value))}>{list.map(x=><option key={x.id} value={x.id}>{x.no} · {date(x.date)} · {x.location||'Đợt vật liệu '+x.no}</option>)}</select></label>
 {Object.entries({request:'Ngày gửi',date:'Ngày nghiệm thu',start:'Bắt đầu',end:'Kết thúc'}).map(([k,t])=><label key={k}>{t}<input type={['date','request'].includes(k)?'date':'text'} style={{width:k==='start'||k==='end'?80:145}} value={r[k]} onChange={e=>change({[k]:e.target.value})}/></label>)}
 <button onClick={add}>+ Thêm bộ</button>
 <details key={r.id}><summary>Chỉnh nội dung và danh mục</summary>
 <label><input type="checkbox" checked={r.listed} onChange={e=>change({listed:e.target.checked})}/> Đưa vào DANHMUCHSNT</label>
 {!r.vl&&['sample','paint'].map(k=><label key={k}><input type="checkbox" checked={!!r[k]} onChange={e=>change({[k]:e.target.checked})}/>{k==='sample'?'Biên bản lấy mẫu':'Biên bản kiểm tra sơn'}</label>)}
 {Object.entries({...(!r.vl?{content:'Nội dung',location:'Vị trí',paintResult:'Kết luận kiểm tra sơn'}:{}),note:'Ghi chú danh mục',opinion:'Ý kiến khác'}).map(([k,t])=><label key={k}>{t}<textarea rows={k==='content'?5:1} value={r[k]||''} onChange={e=>change({[k]:e.target.value})}/></label>)}
 <label>Kết luận nghiệm thu<select value={r.result||''} onChange={e=>change({result:e.target.value})}><option value="">Chưa đánh giá</option><option value="yes">Chấp nhận</option><option value="no">Không chấp nhận</option></select></label>
 {r.vl&&<><h4>Vật liệu · Đơn vị · Tiêu chuẩn · Số lượng</h4>{r.items.map((a,i)=><div key={i}>{a.map((v,j)=><input key={j} style={{width:j===0?'48%':'15%'}} value={v} onChange={e=>change({items:r.items.map((b,k)=>k===i?b.map((u,l)=>j===l?e.target.value:u):b)})}/>)}
 <button onClick={()=>change({items:r.items.filter((_,k)=>k!==i)})}>Bỏ</button></div>)}<button onClick={()=>change({items:[...r.items,['','','','']]})}>+ Vật liệu</button></>}
 </details></fieldset>}
 <div ref={paper} className="sunset-qc-paper">{tab===0?<Index c={config} rows={rows} open={open}/>:tab===2?<Paint c={config} r={r} change={busy?()=>{}:change}/>:<Forms c={config} r={r}/>}</div></>}
 </div>
}
